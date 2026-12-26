import type { SupabaseClient } from '@supabase/supabase-js';

export type AssuranceLevel = 'aal1' | 'aal2';

export interface TotpFactorSummary {
  id: string;
  friendlyName: string;
  status: 'verified' | 'unverified';
}

export interface MfaStatus {
  currentLevel: AssuranceLevel;
  nextLevel: AssuranceLevel;
  hasVerifiedTotp: boolean;
  factors: TotpFactorSummary[];
}

export interface TotpEnrollment {
  factorId: string;
  friendlyName: string;
  qrCode: string;
  secret: string;
  uri: string;
}

type MfaListFactor = {
  id: string;
  friendly_name?: string | null;
  factor_type?: string;
  status?: string;
};

function extractFactors(data: { totp?: MfaListFactor[]; all?: MfaListFactor[] } | null): TotpFactorSummary[] {
  const source = Array.isArray(data?.totp) ? data.totp : Array.isArray(data?.all) ? data.all : [];
  return source
    .filter((factor) => factor.factor_type === 'totp' || !factor.factor_type)
    .map((factor) => ({
      id: factor.id,
      friendlyName: factor.friendly_name || 'Authenticator app',
      status: factor.status === 'verified' ? 'verified' : 'unverified',
    }));
}

/** Reads the current AAL plus enrolled TOTP factors for the signed-in user. */
export async function getMfaStatus(supabase: SupabaseClient): Promise<MfaStatus> {
  const [levelResult, factorResult] = await Promise.all([
    supabase.auth.mfa.getAuthenticatorAssuranceLevel(),
    supabase.auth.mfa.listFactors(),
  ]);

  if (levelResult.error) throw levelResult.error;
  if (factorResult.error) throw factorResult.error;

  const factors = extractFactors(factorResult.data);
  const currentLevel: AssuranceLevel = levelResult.data?.currentLevel === 'aal2' ? 'aal2' : 'aal1';
  const nextLevel: AssuranceLevel = levelResult.data?.nextLevel === 'aal2' ? 'aal2' : 'aal1';

  return {
    currentLevel,
    nextLevel,
    hasVerifiedTotp: factors.some((factor) => factor.status === 'verified'),
    factors,
  };
}

/**
 * Starts authenticator-app (TOTP) enrollment. Any abandoned, unverified TOTP
 * factors are removed first so Supabase can issue a clean QR/secret pair.
 */
export async function enrollTotp(
  supabase: SupabaseClient,
  friendlyName = 'CreditCompass Authenticator',
): Promise<TotpEnrollment> {
  const list = await supabase.auth.mfa.listFactors();
  if (list.error) throw list.error;
  const existing = extractFactors(list.data);

  for (const factor of existing) {
    if (factor.status === 'unverified') {
      await supabase.auth.mfa.unenroll({ factorId: factor.id }).catch(() => undefined);
    }
  }

  const { data, error } = await supabase.auth.mfa.enroll({
    factorType: 'totp',
    friendlyName,
  });
  if (error) throw error;
  if (!data?.id || !data.totp) throw new Error('Authenticator enrollment did not return a QR code.');

  return {
    factorId: data.id,
    friendlyName: data.friendly_name ?? friendlyName,
    qrCode: data.totp.qr_code,
    secret: data.totp.secret,
    uri: data.totp.uri,
  };
}

/** Verifies a 6-digit authenticator code and upgrades the session to AAL2. */
export async function verifyTotpCode(
  supabase: SupabaseClient,
  factorId: string,
  code: string,
): Promise<void> {
  const normalized = code.replace(/\s+/g, '');
  if (!/^\d{6}$/.test(normalized)) {
    throw new Error('Enter the 6-digit code from your authenticator app.');
  }
  const { error } = await supabase.auth.mfa.challengeAndVerify({
    factorId,
    code: normalized,
  });
  if (error) throw error;
}

/** Removes a TOTP factor; used when disabling 2FA. */
export async function disableTotp(supabase: SupabaseClient, factorId: string): Promise<void> {
  const { error } = await supabase.auth.mfa.unenroll({ factorId });
  if (error) throw error;
}

/** True when the signed-in user has a verified factor but the session is still AAL1. */
export function needsMfaChallenge(status: MfaStatus): boolean {
  return status.nextLevel === 'aal2' && status.currentLevel !== 'aal2' && status.hasVerifiedTotp;
}

export function mfaErrorMessage(err: unknown, fallback: string): string {
  if (err && typeof err === 'object' && 'message' in err) {
    const message = String((err as { message?: unknown }).message ?? '').trim();
    if (message) {
      if (/invalid.*code|code.*invalid|totp|challenge/i.test(message)) {
        return 'That code could not be verified. Check your authenticator app and try again.';
      }
      if (/rate|too many|friendly/i.test(message)) {
        return 'Too many attempts. Wait a moment and try again.';
      }
      if (/network|fetch/i.test(message)) {
        return 'Unable to reach the authentication service. Check your connection and try again.';
      }
    }
  }
  return fallback;
}

const SAFE_NEXT_PREFIXES = [
  '/dashboard',
  '/health',
  '/scores',
  '/score-simulator',
  '/accounts',
  '/recommendations',
  '/actions',
  '/reminders',
  '/notifications',
  '/coach',
  '/academy',
  '/profile',
  '/settings',
  '/security',
  '/help',
  '/report',
];

/** Prevents `next` navigation params from pointing outside the app's safe screens. */
export function getSafeNextPath(value: string | string[] | undefined): string {
  const candidate = Array.isArray(value) ? value[0] : value;
  if (!candidate || !candidate.startsWith('/') || candidate.startsWith('//')) return '/';
  if (candidate.includes('..') || candidate.includes('\\')) return '/';
  const pathname = candidate.split('?')[0];
  const allowed = SAFE_NEXT_PREFIXES.some(
    (prefix) => pathname === prefix || pathname.startsWith(`${prefix}/`),
  );
  return allowed ? candidate : '/';
}
