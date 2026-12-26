import { Injectable } from '@nestjs/common';
import { createRemoteJWKSet, jwtVerify, type JWTVerifyGetKey } from 'jose';
import { z } from 'zod';

const UuidSchema = z.string().uuid();

export interface AuthUser {
  readonly userId: string;
  readonly role: string;
  /** Supabase Authenticator Assurance Level, when the token carries a valid value. */
  readonly aal?: 'aal1' | 'aal2';
}

/** Resolves whether a user has at least one verified authenticator-app (TOTP) factor. */
export type MfaStatusResolver = (userId: string) => Promise<boolean>;

/** Cache verified TOTP status per user for 2 minutes to avoid repeated Admin API round trips. */
const DEFAULT_MFA_STATUS_CACHE_TTL_MS = 120_000;
const DEFAULT_MFA_STATUS_CACHE_MAX_ENTRIES = 5_000;

interface MfaStatusCacheEntry {
  readonly value: boolean;
  readonly expiresAt: number;
}

/**
 * Builds a server-only Supabase Admin API check for verified TOTP factors.
 * The service-role key must never be exposed to browsers or the mobile app.
 *
 * Successful lookups are cached per user for a short TTL and concurrent
 * lookups for the same user share one in-flight request, so a screen that
 * fans out several API calls does not trigger an admin round trip per call.
 * Failures are never cached, keeping the guard fail-closed on the next call.
 */
export function createSupabaseMfaStatusResolver(options: {
  readonly supabaseUrl: string;
  readonly serviceRoleKey: string;
  readonly fetchImpl?: typeof fetch;
  readonly timeoutMs?: number;
  readonly cacheTtlMs?: number;
  readonly maxCacheEntries?: number;
  readonly now?: () => number;
}): MfaStatusResolver {
  const baseUrl = options.supabaseUrl.replace(/\/+$/, '');
  const fetchImpl = options.fetchImpl ?? fetch;
  const timeoutMs = options.timeoutMs ?? 5000;
  const cacheTtlMs = options.cacheTtlMs ?? DEFAULT_MFA_STATUS_CACHE_TTL_MS;
  const maxCacheEntries = Math.max(1, options.maxCacheEntries ?? DEFAULT_MFA_STATUS_CACHE_MAX_ENTRIES);
  const now = options.now ?? Date.now;
  const cache = new Map<string, MfaStatusCacheEntry>();
  const inFlight = new Map<string, Promise<boolean>>();

  const lookup = async (userId: string): Promise<boolean> => {
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), timeoutMs);
    try {
      const response = await fetchImpl(
        `${baseUrl}/auth/v1/admin/users/${encodeURIComponent(userId)}/factors`,
        {
          method: 'GET',
          headers: {
            apikey: options.serviceRoleKey,
            authorization: `Bearer ${options.serviceRoleKey}`,
            accept: 'application/json',
          },
          signal: controller.signal,
        },
      );
      if (!response.ok) {
        throw new Error(`Supabase MFA lookup failed with status ${response.status}`);
      }
      const body = (await response.json()) as unknown;
      if (!Array.isArray(body)) {
        throw new Error('Supabase MFA lookup returned an unexpected payload');
      }
      return body.some((factor) => {
        if (!factor || typeof factor !== 'object') return false;
        const value = factor as { factor_type?: unknown; status?: unknown };
        return value.factor_type === 'totp' && value.status === 'verified';
      });
    } finally {
      clearTimeout(timeout);
    }
  };

  const pruneCache = (currentTime: number): void => {
    for (const [key, entry] of cache) {
      if (entry.expiresAt <= currentTime) cache.delete(key);
    }
    while (cache.size >= maxCacheEntries) {
      const oldestKey = cache.keys().next().value;
      if (oldestKey === undefined) break;
      cache.delete(oldestKey);
    }
  };

  return (userId: string): Promise<boolean> => {
    if (cacheTtlMs > 0) {
      const cached = cache.get(userId);
      if (cached) {
        if (cached.expiresAt > now()) return Promise.resolve(cached.value);
        cache.delete(userId);
      }
    }

    const pending = inFlight.get(userId);
    if (pending) return pending;

    const task = lookup(userId)
      .then((value) => {
        if (cacheTtlMs > 0) {
          pruneCache(now());
          cache.set(userId, { value, expiresAt: now() + cacheTtlMs });
        }
        return value;
      })
      .finally(() => {
        inFlight.delete(userId);
      });

    inFlight.set(userId, task);
    return task;
  };
}

export interface JwtVerificationOptions {
  readonly jwksUrl?: string;
  readonly issuer?: string;
  readonly audience?: string;
  readonly keyResolver?: JWTVerifyGetKey;
  readonly mfaStatusResolver?: MfaStatusResolver;
}

@Injectable()
export class JwtService {
  private readonly keyResolver: JWTVerifyGetKey | null;
  private readonly issuer: string | undefined;
  private readonly audience: string;
  private readonly mfaStatusResolver: MfaStatusResolver | undefined;

  constructor(options: JwtVerificationOptions) {
    this.issuer = options.issuer;
    this.audience = options.audience ?? 'authenticated';
    this.mfaStatusResolver = options.mfaStatusResolver;
    if (options.keyResolver) {
      this.keyResolver = options.keyResolver;
    } else if (options.jwksUrl) {
      this.keyResolver = createRemoteJWKSet(new URL(options.jwksUrl));
    } else {
      this.keyResolver = null;
    }
  }

  /**
   * Cryptographically verifies a Bearer JWT and returns the verified user identity.
   * Always fails closed: never accepts decoded-only tokens, wrong alg/iss/aud, expired tokens,
   * or missing/non-UUID sub claims.
   */
  async verifyAccessToken(token: string): Promise<AuthUser> {
    if (!this.keyResolver || !this.issuer) {
      throw new Error('JWT verification is not configured');
    }

    const { payload } = await jwtVerify(token, this.keyResolver, {
      algorithms: ['RS256', 'ES256'] as const,
      issuer: this.issuer,
      audience: this.audience,
      clockTolerance: 5,
    });

    const parsedSub = UuidSchema.safeParse(payload.sub);
    if (!parsedSub.success) {
      throw new Error('Invalid token subject');
    }

    const role = typeof payload.role === 'string' && payload.role.length > 0 ? payload.role : 'authenticated';
    const aal = payload.aal === 'aal1' || payload.aal === 'aal2' ? payload.aal : undefined;

    return {
      userId: parsedSub.data,
      role,
      ...(aal ? { aal } : {}),
    };
  }

  /**
   * Returns whether the user has a verified TOTP factor:
   * - `null` when MFA enforcement is not configured (no admin credential);
   * - `true` when at least one verified TOTP factor exists;
   * - `false` when the user has no verified TOTP factor.
   * Lookup errors propagate so callers can fail closed.
   */
  async hasVerifiedTotpFactor(userId: string): Promise<boolean | null> {
    if (!this.mfaStatusResolver) return null;
    return this.mfaStatusResolver(userId);
  }
}