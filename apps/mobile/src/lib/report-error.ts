export type MobileErrorEventCode = 'route_boundary' | 'runtime' | 'unhandled_rejection';

// @ts-expect-error This opt-in build variable is documented in Phase 5.5; env.d.ts is outside this approved file scope.
const REPORTING_ENABLED = process.env.EXPO_PUBLIC_ERROR_REPORTING_ENABLED === 'true';
const API_BASE_URL = process.env.EXPO_PUBLIC_API_BASE_URL ?? 'http://10.0.2.2:4000';

/** Opt-in, best-effort reporting of a fixed event code only; never send Error data. */
export function reportMobileError(eventCode: MobileErrorEventCode): void {
  if (!REPORTING_ENABLED || typeof fetch !== 'function') return;

  void fetch(`${API_BASE_URL.replace(/\/+$/, '')}/api/v1/client-errors`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ source: 'mobile', eventCode }),
  }).catch(() => undefined);
}
