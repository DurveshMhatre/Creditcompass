'use client';

import { useEffect, useState, type FormEvent } from 'react';
import { Icon } from '@/components/StitchUI';
import { mfaErrorMessage, verifyTotpCode, type TotpFactorSummary } from '@/lib/mfa';
import { getSupabaseBrowserClient } from '@/lib/supabase/client';

/**
 * Shared 6-digit authenticator form. Used inline on /mfa and inside the
 * modal challenge dialog shown by Security & Privacy.
 */
export function MfaChallengeForm({
  factors,
  onVerified,
  submitLabel = 'Verify and continue',
  autoFocus = true,
}: {
  factors: TotpFactorSummary[];
  onVerified: () => void | Promise<void>;
  submitLabel?: string;
  autoFocus?: boolean;
}) {
  const [factorId, setFactorId] = useState(factors[0]?.id ?? '');
  const [code, setCode] = useState('');
  const [verifying, setVerifying] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!factors.some((factor) => factor.id === factorId)) {
      setFactorId(factors[0]?.id ?? '');
    }
  }, [factors, factorId]);

  async function handleSubmit(event: FormEvent) {
    event.preventDefault();
    setError(null);
    if (!factorId) {
      setError('No authenticator factor is available. Set up 2FA from Security & Privacy.');
      return;
    }
    const supabase = getSupabaseBrowserClient();
    if (!supabase) {
      setError('Two-factor authentication is unavailable until Supabase Auth is configured.');
      return;
    }
    setVerifying(true);
    try {
      await verifyTotpCode(supabase, factorId, code);
      await onVerified();
    } catch (err) {
      setError(mfaErrorMessage(err, 'Unable to verify that code. Please try again.'));
    } finally {
      setVerifying(false);
    }
  }

  return (
    <form onSubmit={(e) => void handleSubmit(e)} className="flex flex-col gap-md">
      {factors.length > 1 && (
        <label className="flex flex-col gap-xs" htmlFor="mfa-factor">
          <span className="font-label text-label-md text-on-surface">Authenticator</span>
          <select
            id="mfa-factor"
            value={factorId}
            onChange={(e) => setFactorId(e.target.value)}
            className="w-full rounded-xl border border-border glass-soft px-md py-sm min-h-[44px] text-body-md text-on-surface focus:border-secondary focus:outline-none focus:ring-2 focus:ring-secondary/25"
          >
            {factors.map((factor) => (
              <option key={factor.id} value={factor.id}>
                {factor.friendlyName}
              </option>
            ))}
          </select>
        </label>
      )}

      <label className="flex flex-col gap-xs" htmlFor="mfa-challenge-code">
        <span className="font-label text-label-md text-on-surface">6-digit authenticator code</span>
        <input
          id="mfa-challenge-code"
          inputMode="numeric"
          pattern="[0-9]*"
          maxLength={6}
          autoComplete="one-time-code"
          autoFocus={autoFocus}
          required
          value={code}
          onChange={(e) => setCode(e.target.value.replace(/\D/g, '').slice(0, 6))}
          placeholder="000000"
          className="w-full rounded-xl border border-border glass-soft px-md py-sm min-h-[46px] text-center font-mono text-[20px] tracking-[0.4em] text-on-surface placeholder:text-on-surface-variant/50 focus:border-secondary focus:outline-none focus:ring-2 focus:ring-secondary/25"
        />
      </label>

      {error && (
        <p role="alert" className="font-body text-body-sm text-on-danger-container bg-danger-container border border-danger/20 px-md py-sm rounded-xl">
          {error}
        </p>
      )}

      <button
        type="submit"
        disabled={verifying || code.length !== 6}
        className="w-full inline-flex items-center justify-center gap-xs min-h-[46px] rounded-full bg-primary px-lg py-sm font-label text-label-lg text-on-primary shadow-card transition-all hover:-translate-y-px hover:shadow-floating disabled:pointer-events-none disabled:opacity-60"
      >
        <Icon name="verified_user" className="text-[18px]" />
        {verifying ? 'Verifying…' : submitLabel}
      </button>
    </form>
  );
}

/** Modal challenge shown when a signed-in session still needs AAL2. */
export function MfaChallengeDialog({
  open,
  factors,
  onClose,
  onVerified,
}: {
  open: boolean;
  factors: TotpFactorSummary[];
  onClose: () => void;
  onVerified: () => void | Promise<void>;
}) {
  useEffect(() => {
    if (!open) return;
    function onKeyDown(event: KeyboardEvent) {
      if (event.key === 'Escape') onClose();
    }
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [open, onClose]);

  if (!open) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-md" role="presentation">
      <button
        type="button"
        aria-label="Close verification dialog"
        className="absolute inset-0 bg-primary/45 backdrop-blur-sm"
        onClick={onClose}
      />
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="mfa-challenge-title"
        className="glass-strong relative z-10 w-full max-w-md rounded-2xl p-lg sm:p-xl flex flex-col gap-md"
      >
        <div className="flex items-start justify-between gap-sm">
          <div className="flex items-start gap-sm">
            <span className="inline-flex items-center justify-center w-11 h-11 rounded-full bg-primary text-on-primary shrink-0">
              <Icon name="lock" className="text-[22px]" />
            </span>
            <div>
              <h2 id="mfa-challenge-title" className="font-headline text-headline-sm text-on-surface">
                Verify it&apos;s you
              </h2>
              <p className="font-body text-body-sm text-on-surface-variant">
                Enter the current 6-digit code from your authenticator app to unlock this session.
              </p>
            </div>
          </div>
          <button
            type="button"
            aria-label="Close"
            onClick={onClose}
            className="inline-flex items-center justify-center w-9 h-9 rounded-full text-on-surface-variant hover:bg-surface-container-low hover:text-on-surface shrink-0"
          >
            <Icon name="close" />
          </button>
        </div>
        <MfaChallengeForm
          factors={factors}
          onVerified={async () => {
            await onVerified();
            onClose();
          }}
        />
      </div>
    </div>
  );
}
