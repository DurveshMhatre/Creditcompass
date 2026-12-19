import { Injectable } from '@nestjs/common';
import { createRemoteJWKSet, jwtVerify, type JWTVerifyGetKey } from 'jose';
import { z } from 'zod';

const UuidSchema = z.string().uuid();

export interface AuthUser {
  readonly userId: string;
  readonly role: string;
}

export interface JwtVerificationOptions {
  readonly jwksUrl?: string;
  readonly issuer?: string;
  readonly audience?: string;
  readonly keyResolver?: JWTVerifyGetKey;
}

const ALLOWED_ALGORITHMS = ['RS256', 'ES256'] as const;

@Injectable()
export class JwtService {
  private readonly keyResolver: JWTVerifyGetKey | null;
  private readonly issuer: string | undefined;
  private readonly audience: string;

  constructor(options: JwtVerificationOptions) {
    this.issuer = options.issuer;
    this.audience = options.audience ?? 'authenticated';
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
      algorithms: [...ALLOWED_ALGORITHMS],
      issuer: this.issuer,
      audience: this.audience,
      clockTolerance: 5,
    });

    const parsedSub = UuidSchema.safeParse(payload.sub);
    if (!parsedSub.success) {
      throw new Error('Invalid token subject');
    }

    const role = typeof payload.role === 'string' && payload.role.length > 0 ? payload.role : 'authenticated';
    return {
      userId: parsedSub.data,
      role,
    };
  }
}
