import { ApiClientError, createApiClient } from '@creditcompass/api-client';
import { getSupabaseBrowserClient } from './supabase/client';

export const WEB_API_BASE_URL = process.env.NEXT_PUBLIC_API_BASE_URL ?? 'http://127.0.0.1:4000';

export type WebApiClient = ReturnType<typeof createApiClient>;

export interface CreateWebApiClientOptions {
  baseUrl?: string;
  timeoutMs?: number;
  retries?: number;
  getAccessToken?: () => Promise<string | null> | string | null;
}

export async function getWebSessionAccessToken(): Promise<string | null> {
  const supabase = getSupabaseBrowserClient();
  const { data } = (await supabase?.auth.getSession()) ?? { data: { session: null } };
  return data.session?.access_token ?? null;
}

/**
 * Shared Web API client factory. Adds consistent base URL/timeouts and reads the
 * current Supabase browser session token for authenticated API requests.
 */
export function createWebApiClient(options: CreateWebApiClientOptions = {}): WebApiClient {
  return createApiClient({
    baseUrl: options.baseUrl ?? WEB_API_BASE_URL,
    timeoutMs: options.timeoutMs ?? 10_000,
    retries: options.retries,
    getAccessToken: options.getAccessToken ?? getWebSessionAccessToken,
  });
}

/** Maps API/client failures to concise, safe messages for Web UI. */
export function getWebApiErrorMessage(err: unknown, fallback: string): string {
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
