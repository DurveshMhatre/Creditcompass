'use client';

import { useEffect, useState, type FormEvent } from 'react';
import Link from 'next/link';
import { AuthShell } from '@/components/AuthShell';
import { getSafeInternalPath } from '@/lib/safe-route';
import { getSupabaseBrowserClient } from '@/lib/supabase/client';

function GoogleIcon() {
  return (
    <svg className="w-4 h-4 shrink-0" viewBox="0 0 24 24" aria-hidden="true">
      <path fill="#4285F4" d="M23.745 12.27c0-.7-.06-1.4-.19-2.07H12v4.51h6.6c-.29 1.52-1.14 2.82-2.4 3.68v3.05h3.88c2.27-2.09 3.665-5.17 3.665-9.17Z" />
      <path fill="#34A853" d="M12 24c3.3 0 6.08-1.09 8.1-2.96l-3.88-3.05c-1.08.73-2.48 1.16-4.22 1.16-3.24 0-5.99-2.19-6.97-5.13H1.04v3.14C3.05 21.15 7.21 24 12 24Z" />
      <path fill="#FBBC05" d="M5.03 14.02c-.25-.73-.39-1.51-.39-2.32s.14-1.59.39-2.32V6.24H1.04C.38 7.56 0 9.04 0 11.7s.38 4.14 1.04 5.46l3.99-3.14Z" />
      <path fill="#EA4335" d="M12 4.75c1.8 0 3.41.62 4.68 1.83l3.51-3.51C18.07 1.19 15.3 0 12 0 7.21 0 3.05 2.85 1.04 6.24l3.99 3.14c.98-2.94 3.73-5.13 6.97-5.13Z" />
    </svg>
  );
}

export default function SignUpPage() {
  const [fullName, setFullName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showPwd, setShowPwd] = useState(false);
  const [accepted, setAccepted] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);
  const [nextPath, setNextPath] = useState<string | null>(null);

  useEffect(() => {
    setNextPath(getSafeInternalPath(new URLSearchParams(window.location.search).get('next')));
  }, []);

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    setError(null);
    setSuccess(null);

    if (fullName.trim().length < 2) {
      setError('Please enter your full name (at least 2 characters).');
      return;
    }
    if (password.length < 8) {
      setError('Password must be at least 8 characters long.');
      return;
    }
    if (password !== confirmPassword) {
      setError('Passwords do not match.');
      return;
    }
    if (!accepted) {
      setError('Please accept the terms to continue.');
      return;
    }

    const supabase = getSupabaseBrowserClient();
    if (!supabase) {
      setError('Supabase Auth is not configured yet.');
      return;
    }

    setLoading(true);
    try {
      const emailRedirect = new URL('/auth/callback', window.location.origin);
      if (nextPath) emailRedirect.searchParams.set('next', nextPath);
      const { data: signUpData, error: signUpError } = await supabase.auth.signUp({
        email: email.trim(),
        password,
        options: {
          data: { full_name: fullName.trim() },
          emailRedirectTo: emailRedirect.toString(),
        },
      });
      if (signUpError) {
        setError(signUpError.message || 'Unable to create account.');
        return;
      }
      if (signUpData?.user && Array.isArray(signUpData.user.identities) && signUpData.user.identities.length === 0) {
        setError('An account with this email already exists. Please sign in (with password or Google) or use Forgot Password.');
        return;
      }
      setSuccess('Account created! Please check your email to verify your address before signing in.');
    } catch {
      setError('Network error. Please try again.');
    } finally {
      setLoading(false);
    }
  }

  async function handleGoogle() {
    setError(null);
    const supabase = getSupabaseBrowserClient();
    if (!supabase) {
      setError('Supabase Auth is not configured yet.');
      return;
    }
    setLoading(true);
    const redirectTo = new URL('/auth/callback', window.location.origin);
    if (nextPath) redirectTo.searchParams.set('next', nextPath);
    const { error: oauthError } = await supabase.auth.signInWithOAuth({
      provider: 'google',
      options: { redirectTo: redirectTo.toString() },
    });
    if (oauthError) {
      setError('Unable to start Google sign-in.');
      setLoading(false);
    }
  }

  return (
    <AuthShell
      title="Create your CreditCompass account"
      subtitle="Start building healthier credit habits with clear, educational guidance."
      footer={
        <>
          Already have an account?{' '}
          <Link
            href={nextPath ? `/sign-in?next=${encodeURIComponent(nextPath)}` : '/sign-in'}
            className="font-label text-label-lg text-secondary-text hover:underline"
          >
            Sign in
          </Link>
        </>
      }
    >
      <button
        type="button"
        disabled={loading}
        onClick={() => void handleGoogle()}
        className="w-full inline-flex items-center justify-center gap-sm px-md py-sm min-h-[46px] rounded-full glass-soft border border-border text-on-surface font-label text-label-lg hover:bg-surface-container-low transition-colors disabled:opacity-60"
      >
        <GoogleIcon />
        <span>Continue with Google</span>
      </button>

      <div className="flex items-center gap-md">
        <div className="flex-1 h-px bg-border" />
        <span className="font-label text-label-md text-on-surface-variant">or register with email</span>
        <div className="flex-1 h-px bg-border" />
      </div>

      <form onSubmit={(e) => void handleSubmit(e)} className="flex flex-col gap-md">
        <label className="flex flex-col gap-xs">
          <span className="font-label text-label-md text-on-surface">Full name</span>
          <input
            type="text"
            required
            autoComplete="name"
            value={fullName}
            onChange={(e) => setFullName(e.target.value)}
            placeholder="Your full name"
            className="w-full rounded border border-border glass-soft px-md py-sm text-body-md text-on-surface placeholder:text-on-surface-variant focus:border-secondary focus:outline-none focus:ring-1 focus:ring-secondary"
          />
        </label>

        <label className="flex flex-col gap-xs">
          <span className="font-label text-label-md text-on-surface">Email address</span>
          <div className="relative flex items-center">
            <span className="material-symbols-outlined text-[18px] text-on-surface-variant absolute left-3 pointer-events-none" aria-hidden="true">mail</span>
            <input
              type="email"
              required
              autoComplete="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="you@example.com"
              className="w-full rounded border border-border glass-soft pl-10 pr-md py-sm text-body-md text-on-surface placeholder:text-on-surface-variant focus:border-secondary focus:outline-none focus:ring-1 focus:ring-secondary"
            />
          </div>
        </label>

        <label className="flex flex-col gap-xs">
          <span className="font-label text-label-md text-on-surface">Password</span>
          <div className="relative flex items-center">
            <span className="material-symbols-outlined text-[18px] text-on-surface-variant absolute left-3 pointer-events-none" aria-hidden="true">lock</span>
            <input
              type={showPwd ? 'text' : 'password'}
              required
              minLength={8}
              autoComplete="new-password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="At least 8 characters"
              className="w-full rounded border border-border glass-soft pl-10 pr-11 py-sm text-body-md text-on-surface placeholder:text-on-surface-variant focus:border-secondary focus:outline-none focus:ring-1 focus:ring-secondary"
            />
            <button
              type="button"
              aria-label={showPwd ? 'Hide password' : 'Show password'}
              onClick={() => setShowPwd((v) => !v)}
              className="absolute right-2 inline-flex items-center justify-center w-8 h-8 rounded text-on-surface-variant hover:text-on-surface hover:bg-background"
            >
              <span className="material-symbols-outlined text-[18px]" aria-hidden="true">
                {showPwd ? 'visibility_off' : 'visibility'}
              </span>
            </button>
          </div>
        </label>

        <label className="flex flex-col gap-xs">
          <span className="font-label text-label-md text-on-surface">Confirm password</span>
          <div className="relative flex items-center">
            <span className="material-symbols-outlined text-[18px] text-on-surface-variant absolute left-3 pointer-events-none" aria-hidden="true">lock_reset</span>
            <input
              type={showPwd ? 'text' : 'password'}
              required
              minLength={8}
              autoComplete="new-password"
              value={confirmPassword}
              onChange={(e) => setConfirmPassword(e.target.value)}
              placeholder="Re-enter your password"
              className="w-full rounded border border-border glass-soft pl-10 pr-md py-sm text-body-md text-on-surface placeholder:text-on-surface-variant focus:border-secondary focus:outline-none focus:ring-1 focus:ring-secondary"
            />
          </div>
        </label>

        <label className="flex items-start gap-sm cursor-pointer pt-xs">
          <input
            type="checkbox"
            checked={accepted}
            onChange={(e) => setAccepted(e.target.checked)}
            className="mt-0.5 w-4 h-4 rounded-sm border-border text-primary focus:ring-secondary"
          />
          <span className="font-body text-body-sm text-on-surface-variant">
            I understand CreditCompass provides educational credit guidance only.
          </span>
        </label>

        {error && (
          <p role="alert" className="font-body text-body-sm text-on-danger-container bg-danger-container border border-danger/20 px-md py-sm rounded-xl">
            {error}
          </p>
        )}
        {success && (
          <p role="status" className="font-body text-body-sm text-on-primary-container bg-primary-container border border-secondary/20 px-md py-sm rounded-xl">
            {success}
          </p>
        )}

        <button
          type="submit"
          disabled={loading}
          className="w-full inline-flex items-center justify-center gap-sm px-lg py-sm min-h-[46px] rounded-full bg-primary text-on-primary font-label text-label-lg shadow-card hover:opacity-95 hover:-translate-y-px transition-all disabled:opacity-60 disabled:pointer-events-none"
        >
          {loading ? 'Creating account…' : 'Create account'}
        </button>
      </form>
    </AuthShell>
  );
}
