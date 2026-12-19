'use client';

import { useCallback, useEffect, useState, type FormEvent } from 'react';
import { ApiClientError, createApiClient } from '@creditcompass/api-client';
import type { UserProfileDto } from '@creditcompass/contracts';
import { colors, radius, spacing } from '@creditcompass/design-tokens';
import { getSupabaseBrowserClient } from '@/lib/supabase/client';

const API_BASE_URL = process.env.NEXT_PUBLIC_API_BASE_URL ?? 'http://127.0.0.1:4000';

const inputStyle = {
  width: '100%',
  boxSizing: 'border-box' as const,
  padding: `${spacing.sm}px 12px`,
  borderRadius: radius.sm,
  border: `1px solid ${colors.surface.border}`,
  fontSize: 14,
};

export function ProfileForm({ fallbackName }: { fallbackName?: string }) {
  const [profile, setProfile] = useState<UserProfileDto | null>(null);
  const [displayName, setDisplayName] = useState('');
  const [phone, setPhone] = useState('');
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [message, setMessage] = useState<string | null>(null);

  const client = createApiClient({
    baseUrl: API_BASE_URL,
    timeoutMs: 10_000,
    getAccessToken: async () => {
      const supabase = getSupabaseBrowserClient();
      const { data } = (await supabase?.auth.getSession()) ?? { data: { session: null } };
      return data.session?.access_token ?? null;
    },
  });

  const loadProfile = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const loaded = await client.bootstrapProfile(fallbackName ? { displayName: fallbackName } : undefined);
      setProfile(loaded);
      setDisplayName(loaded.displayName);
      setPhone(loaded.phone ?? '');
    } catch (err) {
      setError(err instanceof ApiClientError ? err.message : 'Unable to load profile.');
    } finally {
      setLoading(false);
    }
  }, [fallbackName]);

  useEffect(() => {
    void loadProfile();
  }, [loadProfile]);

  async function handleSave(e: FormEvent) {
    e.preventDefault();
    if (!profile) return;
    setError(null);
    setMessage(null);
    setSaving(true);
    try {
      const updated = await client.updateProfile({
        displayName: displayName.trim(),
        phone: phone.trim() === '' ? null : phone.trim(),
        expectedVersion: profile.version,
      });
      setProfile(updated);
      setDisplayName(updated.displayName);
      setPhone(updated.phone ?? '');
      setMessage('Profile saved.');
    } catch (err) {
      setError(err instanceof ApiClientError ? err.message : 'Unable to save profile.');
    } finally {
      setSaving(false);
    }
  }

  if (loading) return <p style={{ color: colors.text.muted, fontSize: 14 }}>Loading profile…</p>;

  return (
    <form onSubmit={(e) => void handleSave(e)} style={{ display: 'grid', gap: spacing.sm, marginTop: spacing.md }}>
      <label style={{ display: 'grid', gap: 4, fontSize: 13 }}>
        Display name
        <input value={displayName} onChange={(e) => setDisplayName(e.target.value)} style={inputStyle} required />
      </label>

      <label style={{ display: 'grid', gap: 4, fontSize: 13 }}>
        Indian mobile number (optional, e.g. +919876543210)
        <input value={phone} onChange={(e) => setPhone(e.target.value)} placeholder="+919876543210" style={inputStyle} />
      </label>

      {profile && (
        <p style={{ color: colors.text.muted, fontSize: 13, margin: 0 }}>
          Region: {profile.country} · Currency: {profile.currency} · Timezone: {profile.timezone} · Version:{' '}
          {profile.version}
        </p>
      )}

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

      <div style={{ display: 'flex', gap: spacing.sm }}>
        <button
          type="submit"
          disabled={saving || !profile}
          style={{
            padding: `${spacing.sm}px ${spacing.md}px`,
            borderRadius: radius.sm,
            border: 'none',
            backgroundColor: colors.navy[900],
            color: colors.text.inverse,
            fontWeight: 600,
            cursor: saving ? 'not-allowed' : 'pointer',
          }}
        >
          {saving ? 'Saving…' : 'Save profile'}
        </button>
        <button
          type="button"
          onClick={() => void loadProfile()}
          style={{
            padding: `${spacing.sm}px ${spacing.md}px`,
            borderRadius: radius.sm,
            border: `1px solid ${colors.surface.border}`,
            backgroundColor: colors.surface.card,
            color: colors.navy[900],
            fontWeight: 600,
            cursor: 'pointer',
          }}
        >
          Reload
        </button>
      </div>
    </form>
  );
}
