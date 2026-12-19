import { useCallback, useEffect, useState } from 'react';
import { ActivityIndicator, Pressable, StyleSheet, Text, TextInput, View } from 'react-native';
import { ApiClientError, createApiClient } from '@creditcompass/api-client';
import type { UserProfileDto } from '@creditcompass/contracts';
import { colors, radius, spacing } from '@creditcompass/design-tokens';
import { useAuth } from '../src/lib/auth-context';

const API_BASE_URL = process.env.EXPO_PUBLIC_API_BASE_URL ?? 'http://10.0.2.2:4000';

export default function ProfileScreen() {
  const { session, user } = useAuth();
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
    getAccessToken: () => session?.access_token ?? null,
  });

  const load = useCallback(async () => {
    if (!session) {
      setLoading(false);
      return;
    }
    setLoading(true);
    setError(null);
    try {
      const fullName =
        typeof user?.user_metadata?.full_name === 'string' ? user.user_metadata.full_name : undefined;
      const loaded = await client.bootstrapProfile(fullName ? { displayName: fullName } : undefined);
      setProfile(loaded);
      setDisplayName(loaded.displayName);
      setPhone(loaded.phone ?? '');
    } catch (err) {
      setError(err instanceof ApiClientError ? err.message : 'Unable to load profile.');
    } finally {
      setLoading(false);
    }
  }, [session, user]);

  useEffect(() => {
    void load();
  }, [load]);

  async function handleSave() {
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

  return (
    <View style={styles.container}>
      <View style={styles.card}>
        <Text style={styles.title}>Your Profile</Text>
        {user?.email && <Text style={styles.meta}>Account: {user.email}</Text>}

        {!session ? (
          <Text style={styles.meta}>Please sign in to view your profile.</Text>
        ) : loading ? (
          <ActivityIndicator color={colors.teal[600]} />
        ) : (
          <>
            <TextInput
              style={styles.input}
              placeholder="Display name"
              value={displayName}
              onChangeText={setDisplayName}
            />
            <TextInput
              style={styles.input}
              placeholder="Mobile (+919876543210)"
              keyboardType="phone-pad"
              value={phone}
              onChangeText={setPhone}
            />
            {profile && (
              <Text style={styles.meta}>
                {profile.country} · {profile.currency} · {profile.timezone} · v{profile.version}
              </Text>
            )}
            {error && <Text style={styles.error}>{error}</Text>}
            {message && <Text style={styles.success}>{message}</Text>}
            <Pressable style={styles.primaryBtn} disabled={saving || !profile} onPress={() => void handleSave()}>
              <Text style={styles.primaryText}>{saving ? 'Saving…' : 'Save profile'}</Text>
            </Pressable>
          </>
        )}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: colors.surface.light, padding: spacing.lg, justifyContent: 'center' },
  card: {
    backgroundColor: colors.surface.card,
    borderWidth: 1,
    borderColor: colors.surface.border,
    borderRadius: radius.lg,
    padding: spacing.lg,
    gap: spacing.sm,
  },
  title: { color: colors.navy[900], fontSize: 22, fontWeight: '700' },
  meta: { color: colors.text.muted, fontSize: 13 },
  input: {
    borderWidth: 1,
    borderColor: colors.surface.border,
    borderRadius: radius.sm,
    padding: spacing.sm,
    fontSize: 15,
  },
  error: { color: colors.status.danger, fontSize: 13 },
  success: { color: colors.status.positive, fontSize: 13 },
  primaryBtn: {
    backgroundColor: colors.navy[900],
    borderRadius: radius.sm,
    padding: spacing.sm,
    alignItems: 'center',
  },
  primaryText: { color: colors.text.inverse, fontWeight: '600' },
});
