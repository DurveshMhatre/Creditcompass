'use client';

import { useState, type FormEvent } from 'react';
import Link from 'next/link';
import { AuthShell } from '@/components/AuthShell';
import { stitchAlertError, stitchAlertSuccess, stitchBtnPrimary, stitchInput, stitchLabel } from '@/components/StitchUI';
import { getSupabaseBrowserClient } from '@/lib/supabase/client';

export default function ResetPasswordPage() {
  const [password, setPassword] = useState('');
  const [confirm, setConfirm] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [loading, setLoading] = useState(false);
  const [message, setMessage] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    setError(null);
    setMessage(null);

    if (password.length < 8) {
      setError('Password must be at least 8 characters long.');
      return;
    }
    if (password !== confirm) {
      setError('Passwords do not match.');
      return;
    }

    const supabase = getSupabaseBrowserClient();
    if (!supabase) {
      setError('Supabase Auth is not configured yet.');
      return;
    }

    setLoading(true);
    try {
      const { error: updateError } = await supabase.auth.updateUser({ password });
      if (updateError) {
        setError('Unable to update password. Your reset link may have expired.');
        return;
      }
      setMessage('Password updated successfully. You can now sign in with your new password.');
    } catch {
      setError('Network error. Please try again.');
    } finally {
      setLoading(false);
    }
  }

  return (
    <AuthShell
      title="Reset password"
      subtitle="Choose a new password for your CreditCompass account."
      footer={
        <Link href="/sign-in" className="font-label text-label-lg text-secondary-text hover:underline">
          Go to sign in
        </Link>
      }
    >
      <form onSubmit={(e) => void handleSubmit(e)} className="flex flex-col gap-md">
        <div className="flex flex-col gap-xs">
          <label htmlFor="reset-password" className={stitchLabel}>
            New password (min 8 characters)
          </label>
          <div className="relative flex items-center">
            <span className="material-symbols-outlined text-[18px] text-on-surface-variant absolute left-3 pointer-events-none" aria-hidden="true">
              lock
            </span>
            <input
              id="reset-password"
              type={showPassword ? 'text' : 'password'}
              autoComplete="new-password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              required
              className={`${stitchInput} pl-10 pr-11`}
            />
            <button
              type="button"
              aria-label={showPassword ? 'Hide password' : 'Show password'}
              onClick={() => setShowPassword((v) => !v)}
              className="absolute right-2 inline-flex items-center justify-center w-9 h-9 rounded text-on-surface-variant hover:text-on-surface hover:bg-background"
            >
              <span className="material-symbols-outlined text-[18px]" aria-hidden="true">
                {showPassword ? 'visibility_off' : 'visibility'}
              </span>
            </button>
          </div>
        </div>
        <div className="flex flex-col gap-xs">
          <label htmlFor="reset-confirm" className={stitchLabel}>
            Confirm new password
          </label>
          <div className="relative flex items-center">
            <span className="material-symbols-outlined text-[18px] text-on-surface-variant absolute left-3 pointer-events-none" aria-hidden="true">
              lock
            </span>
            <input
              id="reset-confirm"
              type={showPassword ? 'text' : 'password'}
              autoComplete="new-password"
              value={confirm}
              onChange={(e) => setConfirm(e.target.value)}
              required
              className={`${stitchInput} pl-10`}
            />
          </div>
        </div>

        {error && (
          <p role="alert" className={stitchAlertError}>
            {error}
          </p>
        )}
        {message && (
          <p role="status" className={stitchAlertSuccess}>
            {message}
          </p>
        )}

        <button type="submit" disabled={loading} className={`${stitchBtnPrimary} w-full`}>
          {loading ? 'Updating…' : 'Update password'}
        </button>
      </form>
    </AuthShell>
  );
}
