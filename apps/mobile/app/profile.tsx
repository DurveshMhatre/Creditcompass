import { useCallback, useEffect, useRef, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { useRouter } from 'expo-router';
import type { UserProfileDto } from '@creditcompass/contracts';
import {
  Button,
  Card,
  ErrorState,
  Header,
  InlineAlert,
  ListRow,
  LoadingState,
  Screen,
  StitchText,
  SuccessState,
  TextField,
} from '../src/components/stitch';
import { getApiErrorMessage, useMobileApiClient } from '../src/lib/api';
import { useAuth } from '../src/lib/auth-context';
import { getInitials, getUserDisplayName } from '../src/lib/stitch-format';
import { createThemedStyles, stitchColors, stitchLayout, stitchRadius } from '../src/theme/stitch';

/** Stitch 28 Profile. */
export default function ProfileScreen() {
  const router = useRouter();
  const { session, user } = useAuth();
  const client = useMobileApiClient();
  const [profile, setProfile] = useState<UserProfileDto | null>(null);
  const [displayName, setDisplayName] = useState('');
  const [phone, setPhone] = useState('');
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [message, setMessage] = useState<string | null>(null);
  const loadSeq = useRef(0);

  const load = useCallback(async () => {
    if (!session) {
      setLoading(false);
      return;
    }
    const seq = ++loadSeq.current;
    setLoading(true);
    setError(null);
    try {
      const fullName = typeof user?.user_metadata?.full_name === 'string' ? user.user_metadata.full_name : undefined;
      const loaded = await client.bootstrapProfile(fullName ? { displayName: fullName } : undefined);
      if (seq !== loadSeq.current) return;
      setProfile(loaded);
      setDisplayName(loaded.displayName);
      setPhone(loaded.phone ?? '');
    } catch (err) {
      if (seq !== loadSeq.current) return;
      setError(getApiErrorMessage(err, 'Unable to load profile.'));
    } finally {
      if (seq === loadSeq.current) setLoading(false);
    }
  }, [client, session, user]);

  useEffect(() => { void load(); }, [load]);

  async function handleSave() {
    if (!profile || saving) return;
    setError(null);
    setMessage(null);
    if (!displayName.trim()) {
      setError('Display name is required.');
      return;
    }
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
      setError(getApiErrorMessage(err, 'Unable to save profile.'));
    } finally {
      setSaving(false);
    }
  }

  const name = profile?.displayName ?? getUserDisplayName(user, 'CreditCompass Member');

  return (
    <Screen bottomTab="profile" padded={false} refreshing={loading} onRefresh={() => void load()}>
      <Header title="Profile" showBack={false} />
      <View style={styles.body}>
        {!session ? (
          <ErrorState kind="session" onAction={() => router.replace('/sign-in')} />
        ) : loading && !profile ? (
          <LoadingState label="Loading profile…" />
        ) : (
          <>
            <Card style={styles.identityCard}>
              <View style={styles.avatar}><StitchText variant="headlineMd" color={stitchColors.lightPrimary}>{getInitials(name)}</StitchText></View>
              <View style={styles.identityText}>
                <StitchText variant="headlineSm" accessibilityRole="header">{name}</StitchText>
                {user?.email ? <StitchText variant="bodySm" color={stitchColors.lightOnSurfaceVariant}>{user.email}</StitchText> : null}
                {profile ? <StitchText variant="bodySm" color={stitchColors.lightOnSurfaceVariant}>{profile.country} · {profile.currency} · {profile.timezone}</StitchText> : null}
              </View>
            </Card>

            {error ? <InlineAlert message={error} tone="danger" /> : null}
            {message ? <SuccessState title="Saved successfully" message={message} inline /> : null}

            <Card style={styles.formCard}>
              <StitchText variant="headlineSm">Edit profile</StitchText>
              <TextField label="Display name" value={displayName} onChangeText={setDisplayName} required />
              <TextField label="Mobile" placeholder="+91XXXXXXXXXX" keyboardType="phone-pad" value={phone} onChangeText={setPhone} />
              <Button label={saving ? 'Saving…' : 'Save profile'} onPress={() => void handleSave()} loading={saving} disabled={!profile} />
            </Card>

            <Card padded={false}>
              <ListRow title="Credit Academy" subtitle="Plain-language credit education" icon="school" showChevron onPress={() => router.push('/academy')} />
              <View style={styles.divider} />
              <ListRow title="App settings" subtitle="Notifications, privacy and account controls" icon="settings" showChevron onPress={() => router.push('/settings')} />
              <View style={styles.divider} />
              <ListRow title="Help & Support" subtitle="FAQs and next steps" icon="help" showChevron onPress={() => router.push('/help')} />
            </Card>
          </>
        )}
      </View>
    </Screen>
  );
}

const styles = createThemedStyles((colors) => StyleSheet.create({
  body: { paddingBottom: 12, paddingHorizontal: stitchLayout.pageMargin, gap: 10 },
  identityCard: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  avatar: { width: 64, height: 64, borderRadius: 32, backgroundColor: colors.accent, borderWidth: 1, borderColor: colors.lightOutlineVariant, alignItems: 'center', justifyContent: 'center' },
  identityText: { flex: 1, gap: 2 },
  formCard: { gap: 12 },
  divider: { height: 1, marginHorizontal: 16, backgroundColor: colors.lightOutlineVariant },
}));
