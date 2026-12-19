'use client';

import { useState, type FormEvent } from 'react';
import Link from 'next/link';
import { colors, radius, spacing } from '@creditcompass/design-tokens';
import { AuthShell } from '@/components/AuthShell';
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
      subtitle="Enter your email to receive a password reset link."
      footer={
        <Link href="/sign-in" style={{ color: colors.teal[600], textDecoration: 'none' }}>
          Back to sign in
        </Link>
      }
    >
      <form onSubmit={(e) => void handleSubmit(e)} style={{ display: 'grid', gap: spacing.sm }}>
        <label style={{ display: 'grid', gap: 4, fontSize: 13 }}>
          Email
          <input
            type="email"
            autoComplete="email"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            required
            style={{
              width: '100%',
              boxSizing: 'border-box',
              padding: `${spacing.sm}px 12px`,
              borderRadius: radius.sm,
              border: `1px solid ${colors.surface.border}`,
              fontSize: 14,
            }}
          />
        </label>

        {error && (
          <p role="alert" style={{ color: colors.status.danger, fontSize: 13, margin: 0 }}>
            {error}
          </p>
        )}
        {message && (
          <p role="status" style={{ color: colors.status.positive, fontSize: 13, margin: 0 }}>
            {message}
          </p>
        )}

        <button
          type="submit"
          disabled={loading}
          style={{
            padding: `${spacing.sm}px 12px`,
            borderRadius: radius.sm,
            border: 'none',
            backgroundColor: colors.navy[900],
            color: colors.text.inverse,
            fontWeight: 600,
            cursor: loading ? 'not-allowed' : 'pointer',
          }}
        >
          {loading ? 'Sending…' : 'Send reset link'}
        </button>
      </form>
    </AuthShell>
  );
}
