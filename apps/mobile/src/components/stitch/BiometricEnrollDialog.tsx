import { Modal, Pressable, StyleSheet, View } from 'react-native';
import { createThemedStyles, stitchRadius, stitchShadows } from '../../theme/stitch';
import { useStitchTheme } from '../../theme/ThemeProvider';
import { Button } from './Button';
import { GlassSurface } from './GlassSurface';
import { Icon } from './Icon';
import { StitchText } from './StitchText';

/**
 * Fingerprint-only enrollment offer shown once after account creation (or on
 * first authenticated launch if undecided). Both actions persist an explicit
 * choice so the prompt never returns.
 */
export function BiometricEnrollDialog({
  visible,
  busy = false,
  error,
  onEnable,
  onDecline,
}: {
  visible: boolean;
  busy?: boolean;
  error?: string | null;
  onEnable: () => void;
  onDecline: () => void;
}) {
  const { colors } = useStitchTheme();
  return (
    <Modal
      visible={visible}
      transparent
      animationType="fade"
      onRequestClose={busy ? undefined : onDecline}
    >
      <View style={styles.root}>
        <Pressable
          style={styles.backdrop}
          onPress={busy ? undefined : onDecline}
          accessibilityRole="button"
          accessibilityLabel="Not now"
        />
        <GlassSurface strong borderRadius={stitchRadius.xl} style={styles.card}>
          <View style={[styles.iconBadge, { backgroundColor: colors.lightPrimaryContainer }]}>
            <Icon name="fingerprint" size={34} color={colors.tealText} />
          </View>
          <StitchText variant="headlineSm" align="center">
            Enable fingerprint lock?
          </StitchText>
          <StitchText variant="bodyMd" color={colors.lightOnSurfaceVariant} align="center">
            Use your fingerprint to unlock CreditCompass on this device. You can change this anytime in
            Settings → Security &amp; Privacy.
          </StitchText>
          <StitchText variant="bodySm" color={colors.lightOnSurfaceVariant} align="center">
            Fingerprint only. Your fingerprint stays on this device and is never shared with CreditCompass.
          </StitchText>

          {error ? (
            <View style={styles.errorBox} accessibilityRole="alert">
              <Icon name="error" size={18} color={colors.dangerText} />
              <StitchText variant="bodySm" color={colors.dangerText} style={styles.errorText}>
                {error}
              </StitchText>
            </View>
          ) : null}

          <View style={styles.actions}>
            <Button
              label={busy ? 'Checking fingerprint…' : 'Enable fingerprint lock'}
              icon="fingerprint"
              onPress={onEnable}
              loading={busy}
              size="lg"
            />
            <Button
              label="Not now"
              variant="outline"
              onPress={onDecline}
              disabled={busy}
              size="lg"
            />
          </View>
        </GlassSurface>
      </View>
    </Modal>
  );
}

const styles = createThemedStyles((colors) => StyleSheet.create({
  root: { flex: 1, alignItems: 'center', justifyContent: 'center', padding: 22 },
  backdrop: { ...StyleSheet.absoluteFillObject, backgroundColor: 'rgba(7, 19, 31, 0.55)' },
  card: {
    width: '100%',
    maxWidth: 420,
    borderRadius: stitchRadius.xl,
    borderWidth: 1,
    padding: 22,
    gap: 12,
    alignItems: 'center',
    ...stitchShadows.floating,
  },
  iconBadge: {
    width: 72,
    height: 72,
    borderRadius: 36,
    alignItems: 'center',
    justifyContent: 'center',
  },
  errorBox: {
    width: '100%',
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    borderRadius: stitchRadius.md,
    borderWidth: 1,
    borderColor: colors.danger,
    backgroundColor: colors.dangerContainer,
    paddingHorizontal: 12,
    paddingVertical: 10,
  },
  errorText: { flex: 1 },
  actions: { width: '100%', gap: 10, marginTop: 4 },
}));
