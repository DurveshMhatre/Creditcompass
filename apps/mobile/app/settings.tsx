import { useState } from 'react';
import { KeyboardAvoidingView, Modal, Platform, Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { useRouter, type Href } from 'expo-router';
import {
  Button,
  Card,
  GlassSurface,
  Header,
  InlineAlert,
  ListRow,
  Screen,
  StitchText,
  TextField,
} from '../src/components/stitch';
import { getApiErrorMessage, useMobileApiClient } from '../src/lib/api';
import { useAuth } from '../src/lib/auth-context';
import {
  createThemedStyles,
  stitchColors,
  stitchLayout,
  stitchRadius,
} from '../src/theme/stitch';
import { useStitchTheme, type ThemePreference } from '../src/theme/ThemeProvider';
import { Icon } from '../src/components/stitch/Icon';

const THEME_OPTIONS: Array<{
  value: ThemePreference;
  label: string;
  subtitle: string;
  icon: string;
}> = [
  { value: 'system', label: 'System', subtitle: 'Follow this device’s light or dark setting', icon: 'brightness_auto' },
  { value: 'light', label: 'Light', subtitle: 'Bright ocean-glass surfaces', icon: 'light_mode' },
  { value: 'dark', label: 'Dark', subtitle: 'Deep-water low-light palette', icon: 'dark_mode' },
];

/** Stitch 29 Settings: appearance, security, account and honest app capabilities. */
export default function SettingsScreen() {
  const router = useRouter();
  const { signOut } = useAuth();
  const client = useMobileApiClient();
  const { preference, setPreference, colors } = useStitchTheme();
  const [deleteOpen, setDeleteOpen] = useState(false);
  const [confirmText, setConfirmText] = useState('');
  const [deleting, setDeleting] = useState(false);
  const [deleteError, setDeleteError] = useState<string | null>(null);

  async function handleSignOut() {
    await signOut();
    router.replace('/');
  }

  function openDeleteModal() {
    setConfirmText('');
    setDeleteError(null);
    setDeleteOpen(true);
  }

  async function handleConfirmDelete() {
    if (confirmText.trim() !== 'DELETE' || deleting) return;
    setDeleting(true);
    setDeleteError(null);
    try {
      await client.deleteMyAccount();
      setDeleteOpen(false);
      await signOut();
      router.replace('/welcome');
    } catch (err) {
      setDeleteError(getApiErrorMessage(err, 'Unable to delete account right now. Please try again.'));
    } finally {
      setDeleting(false);
    }
  }

  return (
    <Screen padded={false}>
      <Header title="Settings" />
      <View style={styles.body}>
        <StitchText variant="labelMd" color={stitchColors.lightOnSurfaceVariant}>
          ACCOUNT & SECURITY
        </StitchText>
        <Card padded={false}>
          <ListRow
            title="Account details"
            subtitle="Name, phone and locale"
            icon="person"
            showChevron
            onPress={() => router.push('/profile')}
          />
          <View style={styles.divider} />
          <ListRow
            title="Security & Privacy"
            subtitle="Authenticator 2FA and fingerprint lock"
            icon="shield"
            showChevron
            onPress={() => router.push('/security' as Href)}
          />
          <View style={styles.divider} />
          <ListRow
            title="Password"
            subtitle="Managed securely by Supabase Auth"
            icon="lock_reset"
            showChevron
            onPress={() => router.push('/forgot-password')}
          />
        </Card>

        <StitchText variant="labelMd" color={stitchColors.lightOnSurfaceVariant}>
          APPEARANCE
        </StitchText>
        <Card padded={false}>
          {THEME_OPTIONS.map((option, index) => {
            const selected = preference === option.value;
            return (
              <View key={option.value}>
                {index > 0 ? <View style={styles.divider} /> : null}
                <Pressable
                  onPress={() => void setPreference(option.value)}
                  accessibilityRole="radio"
                  accessibilityState={{ selected }}
                  accessibilityLabel={`${option.label} theme`}
                  style={({ pressed }) => [
                    styles.themeRow,
                    selected && styles.themeRowSelected,
                    pressed && { opacity: 0.8 },
                  ]}
                >
                  <View style={[styles.themeIcon, selected && styles.themeIconSelected]}>
                    <Icon
                      name={option.icon}
                      size={20}
                      color={selected ? stitchColors.lightOnPrimary : stitchColors.tealText}
                    />
                  </View>
                  <View style={styles.themeCopy}>
                    <StitchText variant="titleMd">{option.label}</StitchText>
                    <StitchText variant="bodySm" color={stitchColors.lightOnSurfaceVariant}>
                      {option.subtitle}
                    </StitchText>
                  </View>
                  {selected ? (
                    <Icon name="check_circle" size={22} color={stitchColors.tealText} />
                  ) : (
                    <View style={styles.radioEmpty} />
                  )}
                </Pressable>
              </View>
            );
          })}
        </Card>

        <StitchText variant="labelMd" color={stitchColors.lightOnSurfaceVariant}>
          TOOLS & PREFERENCES
        </StitchText>
        <Card padded={false}>
          <ListRow
            title="Score Simulator"
            subtitle="Illustrative what-if credit habits"
            icon="insights"
            showChevron
            onPress={() => router.push('/score-simulator' as Href)}
          />
          <View style={styles.divider} />
          <ListRow
            title="Notification preferences"
            subtitle="Channels and device alerts"
            icon="notifications"
            showChevron
            onPress={() => router.push('/notification-preferences')}
          />
          <View style={styles.divider} />
          <ListRow
            title="Region and currency"
            subtitle="India · INR · Asia/Kolkata"
            icon="tune"
          />
        </Card>

        <View style={styles.actions}>
          <Button label="Sign out" variant="outline" onPress={() => void handleSignOut()} />
          <Button
            label="Delete account"
            variant="danger"
            onPress={openDeleteModal}
            accessibilityLabel="Delete your CreditCompass account"
          />
        </View>

        <StitchText variant="bodySm" color={stitchColors.lightOnSurfaceVariant} align="center">
          CreditCompass is educational and is not a credit bureau. Account deletion permanently
          removes your app data and sign-in identity.
        </StitchText>
      </View>

      <Modal visible={deleteOpen} transparent animationType="fade" onRequestClose={() => !deleting && setDeleteOpen(false)}>
        <KeyboardAvoidingView
          style={styles.modalRoot}
          behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
        >
          <Pressable
            style={styles.backdrop}
            onPress={() => !deleting && setDeleteOpen(false)}
            accessibilityRole="button"
            accessibilityLabel="Close delete account dialog"
          />
          <GlassSurface
            strong
            borderRadius={stitchRadius.xl}
            style={styles.modalCard}
            contentStyle={styles.modalInner}
          >
            <ScrollView
              contentContainerStyle={styles.modalScroll}
              keyboardShouldPersistTaps="handled"
            >
              <StitchText variant="headlineSm" color={colors.dangerText}>
                Delete your account?
              </StitchText>
              <StitchText variant="bodySm" color={colors.lightOnSurfaceVariant}>
                This permanently deletes your CreditCompass profile, scores, accounts, reminders,
                action plans, AI conversations, and your Supabase Auth sign-in identity. This
                cannot be undone.
              </StitchText>
              {deleteError ? <InlineAlert tone="danger" message={deleteError} /> : null}
              <TextField
                label="Type DELETE to confirm"
                placeholder="DELETE"
                autoCapitalize="characters"
                autoCorrect={false}
                value={confirmText}
                onChangeText={setConfirmText}
                editable={!deleting}
              />
              <View style={styles.modalActions}>
                <Button
                  label="Cancel"
                  variant="secondary"
                  disabled={deleting}
                  onPress={() => setDeleteOpen(false)}
                  style={styles.modalBtn}
                />
                <Button
                  label={deleting ? 'Deleting…' : 'Delete forever'}
                  variant="danger"
                  loading={deleting}
                  disabled={confirmText.trim() !== 'DELETE' || deleting}
                  onPress={() => void handleConfirmDelete()}
                  style={styles.modalBtn}
                />
              </View>
            </ScrollView>
          </GlassSurface>
        </KeyboardAvoidingView>
      </Modal>
    </Screen>
  );
}

const styles = createThemedStyles((colors) => StyleSheet.create({
  body: { paddingBottom: 16, paddingHorizontal: stitchLayout.pageMargin, gap: 10 },
  divider: { height: 1, marginHorizontal: 16, backgroundColor: colors.lightOutlineVariant },
  themeRow: {
    minHeight: 62,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    paddingVertical: 10,
    paddingHorizontal: 16,
  },
  themeRowSelected: { backgroundColor: colors.lightPrimaryContainer },
  themeIcon: {
    width: 40,
    height: 40,
    borderRadius: stitchRadius.sm,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: colors.lightSurfaceVariant,
  },
  themeIconSelected: { backgroundColor: colors.lightPrimary },
  themeCopy: { flex: 1, gap: 2, minWidth: 0 },
  radioEmpty: {
    width: 20,
    height: 20,
    borderRadius: 10,
    borderWidth: 1.5,
    borderColor: colors.lightOutline,
  },
  actions: { gap: 10, marginTop: 8 },
  modalRoot: { flex: 1, alignItems: 'center', justifyContent: 'center', padding: 18 },
  backdrop: { ...StyleSheet.absoluteFillObject, backgroundColor: 'rgba(7, 19, 31, 0.55)' },
  modalCard: { width: '100%', maxWidth: 420, maxHeight: '88%' },
  modalInner: { flexShrink: 1, padding: 18 },
  modalScroll: { gap: 12, paddingBottom: 8 },
  modalActions: { flexDirection: 'row', gap: 10, marginTop: 4 },
  modalBtn: { flex: 1 },
}));
