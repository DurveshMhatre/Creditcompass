'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { AuthShell } from '@/components/AuthShell';
import { MfaChallengeForm } from '@/components/MfaChallengeDialog';
import { Icon } from '@/components/StitchUI';
import { getMfaStatus, needsMfaChallenge, type MfaStatus } from '@/lib/mfa';
import { getSafeInternalPath } from '@/lib/safe-route';
import { getSupabaseBrowserClient } from '@/lib/supabase/client';

export default function MfaChallengePage() {
  const router = useRouter();
  const [nextPath, setNextPath] = useState('/post-auth');
  const [status, setStatus] = useState<MfaStatus | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    const requestedNext = getSafeInternalPath(new URLSearchParams(window.location.search).get('next'));
    setNextPath(requestedNext ?? '/post-auth');

    const supabase = getSupabaseBrowserClient();
    if (!supabase) {
      setError('Supabase Auth is not configured yet.');
      setLoading(false);
      return;
    }

    let active = true;
    void supabase.auth
      .getUser()
      .then(async ({ data, error: userError }) => {
        if (!active) return;
        if (userError || !data.user) {
          router.replace(`/sign-in?next=${encodeURIComponent('/mfa')}`);
          return;
        }
        const nextStatus = await getMfaStatus(supabase);
        if (!active) return;
        setStatus(nextStatus);
        if (nextStatus.currentLevel === 'aal2') {
          router.replace(requestedNext ?? '/post-auth');
          return;
        }
      })
      .catch(() => {
        if (active) setError('Unable to check your authentication status. Please refresh and try again.');
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
    };
  }, [router]);

  const verifiedFactors = (status?.factors ?? []).filter((factor) => factor.status === 'verified');

  return (
    <AuthShell
      title="Two-factor verification"
      subtitle="Your account uses authenticator-app two-factor authentication. Enter the current code to finish signing in."
      footer={
        <Link href="/security" className="font-label text-label-lg text-secondary-text hover:underline">
          Manage security settings
        </Link>
      }
    >
      {loading ? (
        <div className="flex flex-col items-center gap-sm py-lg text-on-surface-variant" role="status">
          <span className="w-8 h-8 rounded-full border-2 border-secondary/30 border-t-secondary animate-spin" aria-hidden="true" />
          <span className="font-body text-body-sm">Checking your session…</span>
        </div>
      ) : error ? (
        <p role="alert" className="font-body text-body-sm text-on-danger-container bg-danger-container border border-danger/20 px-md py-sm rounded-xl">
          {error}
        </p>
      ) : !status || !needsMfaChallenge(status) ? (
        <div className="flex flex-col gap-md">
          <div className="flex items-start gap-sm rounded-xl border border-border glass-soft p-md">
            <Icon name="info" className="text-[20px] text-secondary-text mt-0.5 shrink-0" />
            <p className="font-body text-body-sm text-on-surface-variant">
              {status && status.currentLevel === 'aal2'
                ? 'This session is already verified. You can continue to your dashboard.'
                : 'No authenticator challenge is pending for this session. Verify a factor from Security & Privacy if you have 2FA enabled.'}
            </p>
          </div>
          <Link
            href={nextPath}
            className="w-full inline-flex items-center justify-center gap-xs min-h-[46px] rounded-full bg-primary px-lg py-sm font-label text-label-lg text-on-primary shadow-card hover:opacity-95"
          >
            Continue
            <Icon name="arrow_forward" className="text-[18px]" />
          </Link>
        </div>
      ) : (
        <div className="flex flex-col gap-md">
          <div className="flex items-start gap-sm rounded-xl border border-border glass-soft p-md">
            <span className="inline-flex items-center justify-center w-10 h-10 rounded-full bg-primary-container text-on-primary-container shrink-0">
              <Icon name="qr_code_2" className="text-[22px]" />
            </span>
            <div>
              <p className="font-label text-label-lg text-on-surface">
                {verifiedFactors[0]?.friendlyName ?? 'Authenticator app'}
              </p>
              <p className="font-body text-body-sm text-on-surface-variant">
                Open your authenticator app and enter the current 6-digit code. Codes refresh every 30
                seconds; SMS codes are not supported.
              </p>
            </div>
          </div>
          <MfaChallengeForm
            factors={verifiedFactors}
            onVerified={() => {
              router.replace(nextPath);
              router.refresh();
            }}
          />
        </div>
      )}
    </AuthShell>
  );
}
