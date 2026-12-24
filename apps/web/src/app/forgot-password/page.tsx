'use client';

import { useState, type FormEvent } from 'react';
import Link from 'next/link';
import { AuthShell } from '@/components/AuthShell';
import { stitchAlertError, stitchAlertSuccess, stitchBtnPrimary, stitchInput, stitchLabel } from '@/components/StitchUI';
import { getSupabaseBrowserClient } from '@/lib/supabase/client';

export default function ForgotPasswordPage() {
  const [email, setEmail] = useState('');
  const [loading, setLoading] = useState(false);
  const [message, setMessage] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    setError(null);
    setMessage(null);

    const supabase = getSupabaseBrowserClient();
    if (!supabase) {
      setError('Supabase Auth is not configured yet.');
      return;
    }

    setLoading(true);
    try {
      await supabase.auth.resetPasswordForEmail(email.trim(), {
        redirectTo: `${window.location.origin}/auth/callback?next=/reset-password`,
      });
      // Always show a generic confirmation message to prevent email enumeration.
      setMessage('If an account exists for that email, a password reset link has been sent.');
    } catch {
      setError('Network error. Please try again.');
    } finally {
      setLoading(false);
    }
  }

  return (
    <AuthShell
      title="Forgot password"
      subtitle="Enter your email and we will send a secure reset link if an account matches."
      footer={
        <Link href="/sign-in" className="font-label text-label-lg text-secondary-text hover:underline">
          Back to sign in
        </Link>
      }
    >
      <form onSubmit={(e) => void handleSubmit(e)} className="flex flex-col gap-md">
        <div className="flex flex-col gap-xs">
          <label htmlFor="forgot-email" className={stitchLabel}>
            Email address
          </label>
          <div className="relative flex items-center">
            <span className="material-symbols-outlined text-[18px] text-on-surface-variant absolute left-3 pointer-events-none" aria-hidden="true">
              mail
            </span>
            <input
              id="forgot-email"
              type="email"
              autoComplete="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="you@example.com"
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
          {loading ? 'Sending…' : 'Send reset link'}
        </button>
      </form>
    </AuthShell>
  );
}
