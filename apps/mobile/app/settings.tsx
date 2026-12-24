import { Alert, StyleSheet, View } from 'react-native';
import { useRouter } from 'expo-router';
import {
  Button,
  Header,
  InlineAlert,
  ListRow,
  Screen,
  StitchText,
  Card,
} from '../src/components/stitch';
import { useAuth } from '../src/lib/auth-context';
import { stitchColors, stitchLayout, stitchRadius } from '../src/theme/stitch';

/** Stitch 29 Settings. Only capabilities with existing support are enabled. */
export default function SettingsScreen() {
  const router = useRouter();
  const { signOut } = useAuth();

  async function handleSignOut() {
    await signOut();
    router.replace('/');
  }

  function confirmUnavailableDelete() {
    Alert.alert(
      'Account deletion unavailable',
      'The authenticated data endpoint exists, but the approved Supabase identity-removal and production deletion procedure is not active in this app build.',
      [{ text: 'OK' }],
    );
  }

  return (
    <Screen padded={false}>
      <Header title="Settings" />
      <View style={styles.body}>
        <StitchText variant="labelMd" color={stitchColors.lightOnSurfaceVariant}>
          ACCOUNT & SECURITY
        </StitchText>
        <Card padded={false}>
          <ListRow title="Account details" subtitle="Name, phone and locale" icon="person" showChevron onPress={() => router.push('/profile')} />
          <View style={styles.divider} />
          <ListRow title="Password" subtitle="Managed securely by Supabase Auth" icon="lock_reset" showChevron onPress={() => router.push('/forgot-password')} />
        </Card>

        <StitchText variant="labelMd" color={stitchColors.lightOnSurfaceVariant}>
          PREFERENCES & DATA
        </StitchText>
        <Card padded={false}>
          <ListRow title="Notification preferences" subtitle="Channels and device alerts" icon="notifications" showChevron onPress={() => router.push('/notification-preferences')} />
          <View style={styles.divider} />
          <ListRow title="Privacy permissions" subtitle="No connected credit/data services" icon="shield" showChevron onPress={() => router.push('/help')} />
          <View style={styles.divider} />
          <ListRow title="Region and currency" subtitle="India · INR · Asia/Kolkata" icon="tune" />
        </Card>

        <InlineAlert
          tone="info"
          message="Advanced biometric lock, connected services and data export are not enabled in this build. No unsupported preference is being presented as saved."
        />

        <View style={styles.actions}>
          <Button label="Sign out" variant="outline" onPress={() => void handleSignOut()} />
          <Button
            label="Delete account — unavailable"
            variant="danger"
            onPress={confirmUnavailableDelete}
            accessibilityLabel="Account deletion is unavailable in this build"
          />
        </View>

        <StitchText variant="bodySm" color={stitchColors.lightOnSurfaceVariant} align="center">
          CreditCompass is educational and is not a credit bureau. Account deletion is irreversible and remains founder-gated.
        </StitchText>
      </View>
    </Screen>
  );
}

const styles = StyleSheet.create({
  body: { paddingBottom: 12, paddingHorizontal: stitchLayout.pageMargin, gap: 10 },
  divider: { height: 1, marginHorizontal: 16, backgroundColor: stitchColors.lightOutlineVariant },
  actions: { gap: 10, marginTop: 8 },
});
