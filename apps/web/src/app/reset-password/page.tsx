'use client';

import { useState, type FormEvent } from 'react';
import Link from 'next/link';
import { colors, radius, spacing } from '@creditcompass/design-tokens';
import { AuthShell } from '@/components/AuthShell';
import { getSupabaseBrowserClient } from '@/lib/supabase/client';

export default function ResetPasswordPage() {
  const [password, setPassword] = useState('');
  const [confirm, setConfirm] = useState('');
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
        <Link href="/sign-in" style={{ color: colors.teal[600], textDecoration: 'none' }}>
          Go to sign in
        </Link>
      }
    >
      <form onSubmit={(e) => void handleSubmit(e)} style={{ display: 'grid', gap: spacing.sm }}>
        <label style={{ display: 'grid', gap: 4, fontSize: 13 }}>
          New password (min 8 characters)
          <input
            type="password"
            autoComplete="new-password"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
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
        <label style={{ display: 'grid', gap: 4, fontSize: 13 }}>
          Confirm new password
          <input
            type="password"
            autoComplete="new-password"
            value={confirm}
            onChange={(e) => setConfirm(e.target.value)}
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
          {loading ? 'Updating…' : 'Update password'}
        </button>
      </form>
    </AuthShell>
  );
}
