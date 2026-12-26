'use client';

import { useEffect, useState, type FormEvent } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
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

export default function SignInPage() {
  const router = useRouter();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [nextPath, setNextPath] = useState<string | null>(null);

  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    setNextPath(getSafeInternalPath(params.get('next')));
    const errorCode = params.get('error');
    if (errorCode === 'auth_not_configured') {
      setError('Supabase Auth is not configured yet.');
    } else if (errorCode) {
      setError('Sign-in could not be completed. Please try again.');
    }
  }, []);

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    setError(null);
    if (!email.trim() || !password) {
      setError('Please enter both your email and password.');
      return;
    }
    const supabase = getSupabaseBrowserClient();
    if (!supabase) {
      setError('Supabase Auth is not configured yet.');
      return;
    }
    setLoading(true);
    try {
      const { error: signInError } = await supabase.auth.signInWithPassword({
        email: email.trim(),
        password,
      });
      if (signInError) {
        setError('Invalid email or password. Please try again.');
        return;
      }
      const { data: mfaLevel } = await supabase.auth.mfa.getAuthenticatorAssuranceLevel();
      if (mfaLevel?.nextLevel === 'aal2' && mfaLevel.currentLevel !== 'aal2') {
        const destination = nextPath ? `/mfa?next=${encodeURIComponent(nextPath)}` : '/mfa';
        router.push(destination);
        router.refresh();
        return;
      }
      const destination = nextPath ? `/post-auth?next=${encodeURIComponent(nextPath)}` : '/post-auth';
      router.push(destination);
      router.refresh();
    } catch {
      setError('Network error. Please check your connection and try again.');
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
      setError('Unable to start Google sign-in. Please try again.');
      setLoading(false);
    }
  }

  return (
    <AuthShell
      title="Sign in to CreditCompass"
      subtitle="Welcome back. Review your credit health habits and action plan."
      footer={
        <>
          New to CreditCompass?{' '}
          <Link
            href={nextPath ? `/sign-up?next=${encodeURIComponent(nextPath)}` : '/sign-up'}
            className="font-label text-label-lg text-secondary-text hover:underline"
          >
            Create an account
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
        <span className="font-label text-label-md text-on-surface-variant">or sign in with email</span>
        <div className="flex-1 h-px bg-border" />
      </div>

      <form onSubmit={(e) => void handleSubmit(e)} className="flex flex-col gap-md">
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

        <div className="flex flex-col gap-xs">
          <label htmlFor="signin-password" className="font-label text-label-md text-on-surface">Password</label>
          <div className="relative flex items-center">
            <span className="material-symbols-outlined text-[18px] text-on-surface-variant absolute left-3 pointer-events-none" aria-hidden="true">lock</span>
            <input
              id="signin-password"
              type={showPassword ? 'text' : 'password'}
              required
              autoComplete="current-password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="Enter your password"
              className="w-full rounded border border-border glass-soft pl-10 pr-11 py-sm text-body-md text-on-surface placeholder:text-on-surface-variant focus:border-secondary focus:outline-none focus:ring-1 focus:ring-secondary"
            />
            <button
              type="button"
              aria-label={showPassword ? 'Hide password' : 'Show password'}
              onClick={() => setShowPassword((v) => !v)}
              className="absolute right-2 inline-flex items-center justify-center w-8 h-8 rounded text-on-surface-variant hover:text-on-surface hover:bg-background"
            >
              <span className="material-symbols-outlined text-[18px]" aria-hidden="true">
                {showPassword ? 'visibility_off' : 'visibility'}
              </span>
            </button>
          </div>
        </div>

        <div className="flex items-center justify-between gap-sm">
          <span className="font-body text-body-sm text-on-surface-variant">2FA-protected when enabled</span>
          <Link href="/forgot-password" className="font-label text-label-md text-secondary-text hover:underline">
            Forgot password?
          </Link>
        </div>

        {error && (
          <p role="alert" className="font-body text-body-sm text-on-danger-container bg-danger-container border border-danger/20 px-md py-sm rounded-xl">
            {error}
          </p>
        )}

        <button
          type="submit"
          disabled={loading}
          className="w-full inline-flex items-center justify-center gap-sm px-lg py-sm min-h-[46px] rounded-full bg-primary text-on-primary font-label text-label-lg shadow-card hover:opacity-95 hover:-translate-y-px transition-all disabled:opacity-60 disabled:pointer-events-none"
        >
          {loading ? 'Signing in…' : 'Sign in'}
        </button>
      </form>
    </AuthShell>
  );
}
