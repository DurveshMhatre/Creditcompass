const MAX_INTERNAL_PATH_LENGTH = 500;
const DISALLOWED_AUTH_PATHS = ['/sign-in', '/sign-up', '/post-auth'];

export const NOTIFICATION_ROUTE_PREFIXES = [
  '/reminders',
  '/notifications',
  '/academy',
  '/coach',
  '/actions',
  '/accounts',
  '/scores',
  '/report',
  '/health',
  '/recommendations',
  '/dashboard',
  '/profile',
  '/onboarding',
] as const;

/**
 * Returns a conservative same-origin internal path (optionally with query/hash),
 * or null when the value is missing, external, malformed, or attempts traversal.
 * Used for post-auth redirects and notification link validation.
 */
export function getSafeInternalPath(value: string | null | undefined): string | null {
  if (typeof value !== 'string') return null;
  const trimmed = value.trim();
  if (!trimmed || trimmed.length > MAX_INTERNAL_PATH_LENGTH) return null;
  if (/[\s\u0000-\u001F\u007F\\]/.test(trimmed)) return null;
  if (!trimmed.startsWith('/') || trimmed.startsWith('//')) return null;
  const pathOnly = trimmed.split(/[?#]/)[0] ?? '';
  if (!pathOnly || pathOnly.includes('..') || !/^\/[a-z0-9\-_/]*$/i.test(pathOnly)) return null;
  if (DISALLOWED_AUTH_PATHS.includes(pathOnly) || pathOnly.startsWith('/auth/')) return null;
  return trimmed;
}

export function getSafeNotificationRoute(linkHref: string | null | undefined): string | null {
  const safe = getSafeInternalPath(linkHref);
  if (!safe) return null;
  const pathOnly = safe.split(/[?#]/)[0] ?? '';
  const allowed = NOTIFICATION_ROUTE_PREFIXES.some(
    (prefix) => pathOnly === prefix || pathOnly.startsWith(`${prefix}/`),
  );
  return allowed ? safe : null;
}
