import { useMemo, useRef } from 'react';
import { useRouter } from 'expo-router';
import { ApiClientError, createApiClient } from '@creditcompass/api-client';
import { useAuth } from './auth-context';
import { getSupabaseMobileClient } from './supabase';

const configuredApiBaseUrl = process.env.EXPO_PUBLIC_API_BASE_URL?.trim();
export const MOBILE_API_BASE_URL = configuredApiBaseUrl || (__DEV__ ? 'http://10.0.2.2:4000' : '');

export type MobileApiClient = ReturnType<typeof createApiClient>;

export interface CreateMobileApiClientOptions {
  getAccessToken: () => Promise<string | null> | string | null;
  /**
   * Invoked when the API rejects the session (HTTP 401). Returning `true`
   * means the session has been refreshed and the failed call should be
   * retried once with the new token; returning `false` signs the user out.
   */
  onUnauthorized?: () => boolean | Promise<boolean>;
  baseUrl?: string;
  timeoutMs?: number;
}

/**
 * Shared mobile API client factory. Adds consistent base URL/timeouts and a single
 * 401 hook so expired sessions sign out and return to authentication instead of
 * leaving screens stuck on generic errors.
 */
export function createMobileApiClient(options: CreateMobileApiClientOptions): MobileApiClient {
  const baseUrl = options.baseUrl ?? MOBILE_API_BASE_URL;
  if (!baseUrl) {
    throw new Error('CreditCompass API URL is not configured for this build.');
  }
  if (!__DEV__ && !/^https:\/\//i.test(baseUrl)) {
    throw new Error('CreditCompass API URL must use HTTPS in production builds.');
  }
  const client = createApiClient({
    baseUrl,
    timeoutMs: options.timeoutMs ?? 10_000,
    getAccessToken: options.getAccessToken,
  });

  if (!options.onUnauthorized) return client;

  let recovering = false;
  const tryRecover = async (): Promise<boolean> => {
    if (recovering) return false;
    recovering = true;
    try {
      return Boolean(await options.onUnauthorized?.());
    } finally {
      recovering = false;
    }
  };

  const handleError = async (err: unknown, retry: () => unknown): Promise<unknown> => {
    if (err instanceof ApiClientError && err.status === 401 && (await tryRecover())) {
      try {
        return await retry();
      } catch (retryErr) {
        // A second 401 after recovery means the session is genuinely invalid.
        if (retryErr instanceof ApiClientError && retryErr.status === 401) {
          await tryRecover();
          throw retryErr;
        }
        throw retryErr;
      }
    }
    throw err;
  };

  return new Proxy(client, {
    get(target, property, receiver) {
      const value = Reflect.get(target, property, receiver);
      if (typeof value !== 'function') return value;
      return (...args: unknown[]) => {
        try {
          const result = Reflect.apply(value as (...a: unknown[]) => unknown, target, args);
          if (result && typeof (result as Promise<unknown>).then === 'function') {
            return (result as Promise<unknown>).catch((err: unknown) =>
              handleError(err, () => Reflect.apply(value as (...a: unknown[]) => unknown, target, args)),
            );
          }
          return result;
        } catch (err) {
          // Synchronous failures cannot be token issues; surface them directly.
          throw err;
        }
      };
    },
  }) as MobileApiClient;
}

/**
 * Screen-level hook for the shared mobile API client. Uses the current session
 * token. On HTTP 401 it first attempts an explicit Supabase session refresh and
 * retries the failed call once with the new token; only when the session is
 * still rejected does it sign out and return to sign-in, so an expired access
 * token with a valid refresh token never destroys the session.
 */
export function useMobileApiClient(options: { timeoutMs?: number } = {}): MobileApiClient {
  const timeoutMs = options.timeoutMs ?? 10_000;
  const router = useRouter();
  const { session, signOut } = useAuth();
  const sessionRef = useRef(session);
  sessionRef.current = session;
  const signOutRef = useRef(signOut);
  signOutRef.current = signOut;

  return useMemo(
    () =>
      createMobileApiClient({
        timeoutMs,
        getAccessToken: () => sessionRef.current?.access_token ?? null,
        onUnauthorized: async () => {
          const supabase = getSupabaseMobileClient();
          if (!supabase) return false;
          const { data, error } = await supabase.auth.refreshSession();
          const refreshed = data.session?.access_token ?? null;
          if (error || !refreshed || refreshed === sessionRef.current?.access_token) {
            await signOutRef.current();
            router.replace('/sign-in');
            return false;
          }
          // Keep the recovered session visible to in-flight screens; the
          // onAuthStateChange listener commits it to the auth context too.
          sessionRef.current = data.session;
          return true;
        },
      }),
    [router, timeoutMs],
  );
}

const NOTIFICATION_ROUTE_PREFIXES = [
  '/reminders',
  '/notifications',
  '/notification-preferences',
  '/academy',
  '/article-details',
  '/coach',
  '/coach-chat',
  '/actions',
  '/accounts',
  '/account-details',
  '/scores',
  '/report',
  '/report-issues',
  '/health',
  '/health-assessment',
  '/recommendations',
  '/recommendation-details',
  '/dashboard',
  '/profile',
  '/settings',
  '/help',
  '/add-account',
  '/create-reminder',
];

/**
 * Returns a conservative internal route for a notification link, or null when
 * the link is missing, external, malformed, or not on the mobile route allowlist.
 */
export function getSafeNotificationRoute(linkHref: string | null | undefined): string | null {
  if (typeof linkHref !== 'string') return null;
  const trimmed = linkHref.trim();
  if (!trimmed || trimmed.length > 200) return null;
  if (/[\s\u0000-\u001F\u007F\\]/.test(trimmed)) return null;
  if (!trimmed.startsWith('/') || trimmed.startsWith('//')) return null;
  const pathOnly = trimmed.split(/[?#]/)[0] ?? '';
  if (pathOnly.includes('..') || !/^\/[a-z0-9\-/]+$/i.test(pathOnly)) return null;
  const allowed = NOTIFICATION_ROUTE_PREFIXES.some(
    (prefix) => pathOnly === prefix || pathOnly.startsWith(`${prefix}/`),
  );
  return allowed ? trimmed : null;
}

/** Maps API/client failures to concise, safe messages for mobile UI. */
export function getApiErrorMessage(err: unknown, fallback: string): string {
  if (err instanceof ApiClientError) {
    if (err.status === 401) return 'Your session has expired. Please sign in again.';
    if (err.code === 'NETWORK_ERROR') {
      return 'Unable to reach CreditCompass. Check your connection and try again.';
    }
    if (err.code === 'TIMEOUT') return 'The request timed out. Please try again.';
    if (err.code === 'INVALID_RESPONSE') {
      return 'The server returned an unexpected response. Please try again.';
    }
    return err.message || fallback;
  }
  if (err instanceof Error && err.message) return err.message;
  return fallback;
}
