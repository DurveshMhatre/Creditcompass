'use client';

import { useCallback, useEffect, useState, type FormEvent } from 'react';
import type { UserProfileDto } from '@creditcompass/contracts';
import {
  Icon,
  SkeletonBlock,
  stitchAlertError,
  stitchAlertSuccess,
  stitchBtnPrimary,
  stitchBtnSecondary,
  stitchInput,
  stitchLabel,
} from '@/components/StitchUI';
import { createWebApiClient, getWebApiErrorMessage } from '@/lib/api';

export function ProfileForm({ fallbackName }: { fallbackName?: string }) {
  const [profile, setProfile] = useState<UserProfileDto | null>(null);
  const [displayName, setDisplayName] = useState('');
  const [phone, setPhone] = useState('');
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [message, setMessage] = useState<string | null>(null);

  const client = createWebApiClient();

  const loadProfile = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const loaded = await client.bootstrapProfile(fallbackName ? { displayName: fallbackName } : undefined);
      setProfile(loaded);
      setDisplayName(loaded.displayName);
      setPhone(loaded.phone ?? '');
    } catch (err) {
      setError(getWebApiErrorMessage(err, 'Unable to load profile.'));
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
      setError(getWebApiErrorMessage(err, 'Unable to save profile.'));
    } finally {
      setSaving(false);
    }
  }

  if (loading) {
    return (
      <div className="flex flex-col gap-sm" aria-busy="true" aria-label="Loading profile">
        <SkeletonBlock className="h-10 w-full" />
        <SkeletonBlock className="h-10 w-full" />
        <SkeletonBlock className="h-10 w-40" />
      </div>
    );
  }

  return (
    <form onSubmit={(e) => void handleSave(e)} className="flex flex-col gap-md">
      <div className="grid grid-cols-1 md:grid-cols-2 gap-md">
        <div className="flex flex-col gap-xs">
          <label htmlFor="profile-name" className={stitchLabel}>
            Display name
          </label>
          <div className="relative flex items-center">
            <Icon name="person" className="text-[18px] text-on-surface-variant absolute left-3 pointer-events-none" />
            <input
              id="profile-name"
              value={displayName}
              onChange={(e) => setDisplayName(e.target.value)}
              required
              className={`${stitchInput} pl-10`}
            />
          </div>
        </div>

        <div className="flex flex-col gap-xs">
          <label htmlFor="profile-phone" className={stitchLabel}>
            Indian mobile number (optional)
          </label>
          <div className="relative flex items-center">
            <Icon name="call" className="text-[18px] text-on-surface-variant absolute left-3 pointer-events-none" />
            <input
              id="profile-phone"
              value={phone}
              onChange={(e) => setPhone(e.target.value)}
              placeholder="+919876543210"
              className={`${stitchInput} pl-10`}
            />
          </div>
        </div>
      </div>

      {profile && (
        <div className="flex flex-wrap items-center gap-xs font-body text-body-sm text-on-surface-variant">
          <span className="inline-flex items-center gap-xs rounded-full bg-surface-container px-sm py-xs">
            Region: {profile.country}
          </span>
          <span className="inline-flex items-center gap-xs rounded-full bg-surface-container px-sm py-xs">
            Currency: {profile.currency}
          </span>
          <span className="inline-flex items-center gap-xs rounded-full bg-surface-container px-sm py-xs">
            Timezone: {profile.timezone}
          </span>
          <span className="inline-flex items-center gap-xs rounded-full bg-surface-container px-sm py-xs tabular-nums">
            Version: {profile.version}
          </span>
        </div>
      )}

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

      <div className="flex flex-wrap gap-sm">
        <button type="submit" disabled={saving || !profile} className={stitchBtnPrimary}>
          <Icon name="save" className="text-[18px]" />
          {saving ? 'Saving…' : 'Save profile'}
        </button>
        <button type="button" onClick={() => void loadProfile()} className={stitchBtnSecondary}>
          <Icon name="refresh" className="text-[18px]" />
          Reload
        </button>
      </div>
    </form>
  );
}
