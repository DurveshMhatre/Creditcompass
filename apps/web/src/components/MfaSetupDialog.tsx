'use client';

import { useEffect, useRef, useState, type FormEvent } from 'react';
import { Icon } from '@/components/StitchUI';
import { QrCode } from '@/components/QrCode';
import { enrollTotp, mfaErrorMessage, verifyTotpCode, type TotpEnrollment } from '@/lib/mfa';
import { getSupabaseBrowserClient } from '@/lib/supabase/client';

/**
 * Authenticator-app (TOTP) enrollment dialog. Opens from Security & Privacy,
 * displays the QR code + manual setup key, and upgrades the session to AAL2
 * once the first 6-digit code is verified. Closing an unfinished enrollment
 * removes the unverified factor so no stale factor is left behind.
 */
export function MfaSetupDialog({
  open,
  onClose,
  onCompleted,
}: {
  open: boolean;
  onClose: () => void;
  onCompleted: () => void | Promise<void>;
}) {
  const [enrollment, setEnrollment] = useState<TotpEnrollment | null>(null);
  const [loading, setLoading] = useState(false);
  const [verifying, setVerifying] = useState(false);
  const [code, setCode] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);
  const verifiedRef = useRef(false);
  const factorRef = useRef<string | null>(null);

  useEffect(() => {
    if (!open) return;
    let active = true;
    verifiedRef.current = false;
    factorRef.current = null;
    setEnrollment(null);
    setCode('');
    setError(null);
    setCopied(false);

    const supabase = getSupabaseBrowserClient();
    if (!supabase) {
      setError('Two-factor authentication is unavailable until Supabase Auth is configured.');
      return;
    }

    setLoading(true);
    void enrollTotp(supabase)
      .then((result) => {
        if (!active) {
          // Dialog closed while enrollment was in flight: remove orphan factor.
          void supabase.auth.mfa.unenroll({ factorId: result.factorId }).catch(() => undefined);
          return;
        }
        factorRef.current = result.factorId;
        setEnrollment(result);
      })
      .catch((err) => {
        if (active) setError(mfaErrorMessage(err, 'Unable to start authenticator setup. Please try again.'));
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
      const pendingFactor = factorRef.current;
      if (pendingFactor && !verifiedRef.current && supabase) {
        void supabase.auth.mfa.unenroll({ factorId: pendingFactor }).catch(() => undefined);
      }
    };
  }, [open]);

  useEffect(() => {
    if (!open) return;
    function onKeyDown(event: KeyboardEvent) {
      if (event.key === 'Escape') onClose();
    }
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [open, onClose]);

  if (!open) return null;

  async function handleVerify(event: FormEvent) {
    event.preventDefault();
    if (!enrollment) return;
    const supabase = getSupabaseBrowserClient();
    if (!supabase) return;
    setError(null);
    setVerifying(true);
    try {
      await verifyTotpCode(supabase, enrollment.factorId, code);
      verifiedRef.current = true;
      factorRef.current = null;
      await onCompleted();
      onClose();
    } catch (err) {
      setError(mfaErrorMessage(err, 'Unable to verify that code. Please try again.'));
    } finally {
      setVerifying(false);
    }
  }

  async function copySecret() {
    if (!enrollment) return;
    try {
      await navigator.clipboard.writeText(enrollment.secret);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1800);
    } catch {
      setError('Clipboard access is unavailable. Select and copy the setup key manually.');
    }
  }

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-md" role="presentation">
      <button
        type="button"
        aria-label="Close two-factor setup"
        className="absolute inset-0 bg-primary/45 backdrop-blur-sm"
        onClick={onClose}
      />
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="mfa-setup-title"
        className="glass-strong relative z-10 w-full max-w-lg max-h-[92vh] overflow-y-auto rounded-2xl p-lg sm:p-xl flex flex-col gap-md"
      >
        <div className="flex items-start justify-between gap-sm">
          <div className="flex items-start gap-sm">
            <span className="inline-flex items-center justify-center w-11 h-11 rounded-full bg-primary text-on-primary shrink-0">
              <Icon name="qr_code_2" className="text-[24px]" />
            </span>
            <div>
              <h2 id="mfa-setup-title" className="font-headline text-headline-md text-on-surface">
                Set up two-factor authentication
              </h2>
              <p className="font-body text-body-sm text-on-surface-variant">
                Use an authenticator app such as Google Authenticator, Authy, 1Password or Microsoft
                Authenticator. SMS codes are not supported.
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

        {loading && (
          <div className="flex flex-col items-center gap-sm py-xl text-on-surface-variant" role="status">
            <span className="w-8 h-8 rounded-full border-2 border-secondary/30 border-t-secondary animate-spin" aria-hidden="true" />
            <span className="font-body text-body-sm">Preparing your secure QR code…</span>
          </div>
        )}

        {error && (
          <p role="alert" className="font-body text-body-sm text-on-danger-container bg-danger-container border border-danger/20 px-md py-sm rounded-xl">
            {error}
          </p>
        )}

        {!loading && enrollment && (
          <>
            <ol className="grid grid-cols-1 sm:grid-cols-3 gap-sm font-body text-body-sm text-on-surface-variant">
              <li className="rounded-xl border border-border glass-soft p-sm">
                <span className="font-label text-label-md text-primary">1 · Scan</span>
                <p className="mt-1">Open your authenticator app and scan this QR code.</p>
              </li>
              <li className="rounded-xl border border-border glass-soft p-sm">
                <span className="font-label text-label-md text-primary">2 · Or enter key</span>
                <p className="mt-1">Type the setup key manually if the camera is unavailable.</p>
              </li>
              <li className="rounded-xl border border-border glass-soft p-sm">
                <span className="font-label text-label-md text-primary">3 · Verify</span>
                <p className="mt-1">Enter the current 6-digit code to finish enabling 2FA.</p>
              </li>
            </ol>

            <div className="flex flex-col sm:flex-row items-center gap-lg rounded-2xl border border-border glass-soft p-md">
              <QrCode value={enrollment.uri} size={212} label="Authenticator setup QR code" />
              <div className="flex-1 min-w-0 flex flex-col gap-sm w-full">
                <div className="rounded-xl border border-border bg-background/60 p-sm">
                  <p className="font-label text-label-md text-on-surface-variant">Manual setup key</p>
                  <p className="mt-1 font-mono text-body-md text-on-surface break-all select-all" data-numeric>
                    {enrollment.secret}
                  </p>
                  <button
                    type="button"
                    onClick={() => void copySecret()}
                    className="mt-sm inline-flex items-center gap-xs rounded-full border border-border glass-soft px-sm py-xs font-label text-label-md text-on-surface hover:bg-surface-container-low"
                  >
                    <Icon name={copied ? 'check' : 'content_copy'} className="text-[16px]" />
                    {copied ? 'Copied' : 'Copy setup key'}
                  </button>
                </div>
                <p className="font-body text-body-sm text-on-surface-variant">
                  Time-based codes refresh every 30 seconds. Keep this key private — anyone with it can
                  generate your codes.
                </p>
              </div>
            </div>

            <form onSubmit={(e) => void handleVerify(e)} className="flex flex-col gap-sm">
              <label className="flex flex-col gap-xs" htmlFor="mfa-setup-code">
                <span className="font-label text-label-md text-on-surface">6-digit verification code</span>
                <input
                  id="mfa-setup-code"
                  inputMode="numeric"
                  pattern="[0-9]*"
                  maxLength={6}
                  autoComplete="one-time-code"
                  required
                  value={code}
                  onChange={(e) => setCode(e.target.value.replace(/\D/g, '').slice(0, 6))}
                  placeholder="000000"
                  className="w-full rounded-xl border border-border glass-soft px-md py-sm min-h-[46px] text-center font-mono text-[20px] tracking-[0.4em] text-on-surface placeholder:text-on-surface-variant/50 focus:border-secondary focus:outline-none focus:ring-2 focus:ring-secondary/25"
                />
              </label>
              <div className="flex flex-col sm:flex-row gap-sm sm:justify-end pt-xs">
                <button
                  type="button"
                  onClick={onClose}
                  className="inline-flex items-center justify-center min-h-[44px] rounded-full border border-border glass-soft px-lg py-sm font-label text-label-lg text-on-surface hover:bg-surface-container-low"
                >
                  Cancel setup
                </button>
                <button
                  type="submit"
                  disabled={verifying || code.length !== 6}
                  className="inline-flex items-center justify-center gap-xs min-h-[44px] rounded-full bg-primary px-lg py-sm font-label text-label-lg text-on-primary shadow-card hover:opacity-95 disabled:opacity-60"
                >
                  <Icon name="verified_user" className="text-[18px]" />
                  {verifying ? 'Verifying…' : 'Turn on 2FA'}
                </button>
              </div>
            </form>
          </>
        )}
      </div>
    </div>
  );
}
