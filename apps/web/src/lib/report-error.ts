'use client';

export type WebErrorEventCode = 'route_boundary' | 'global_boundary';

const REPORTING_ENABLED = process.env.NEXT_PUBLIC_ERROR_REPORTING_ENABLED === 'true';
const API_BASE_URL = process.env.NEXT_PUBLIC_API_BASE_URL ?? 'http://127.0.0.1:4000';

/** Opt-in, best-effort reporting of a fixed event code only; never send Error data. */
export function reportWebError(eventCode: WebErrorEventCode): void {
  if (!REPORTING_ENABLED || typeof fetch !== 'function') return;

  void fetch(`${API_BASE_URL.replace(/\/+$/, '')}/api/v1/client-errors`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ source: 'web', eventCode }),
    keepalive: true,
  }).catch(() => undefined);
}
