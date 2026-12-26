import { useEffect, useState } from 'react';
import { Modal, Pressable, StyleSheet, View } from 'react-native';
import { createThemedStyles, stitchRadius, stitchShadows } from '../../theme/stitch';
import { useStitchTheme } from '../../theme/ThemeProvider';
import { getSupabaseMobileClient } from '../../lib/supabase';
import {
  mfaErrorMessage,
  verifyTotpCode,
  type TotpFactorSummary,
} from '../../lib/mfa';
import { Button } from './Button';
import { GlassSurface } from './GlassSurface';
import { Icon } from './Icon';
import { StitchText } from './StitchText';
import { TextField } from './TextField';

/**
 * Shared 6-digit authenticator form. Used on /mfa and inside the modal
 * challenge shown by Security & Privacy.
 */
export function MfaChallengeForm({
  factors,
  onVerified,
  submitLabel = 'Verify and continue',
}: {
  factors: TotpFactorSummary[];
  onVerified: () => void | Promise<void>;
  submitLabel?: string;
}) {
  const [factorId, setFactorId] = useState(factors[0]?.id ?? '');
  const [code, setCode] = useState('');
  const [verifying, setVerifying] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const { colors } = useStitchTheme();

  useEffect(() => {
    if (!factors.some((factor) => factor.id === factorId)) {
      setFactorId(factors[0]?.id ?? '');
    }
  }, [factors, factorId]);

  async function handleVerify() {
    setError(null);
    if (!factorId) {
      setError('No authenticator factor is available. Set up 2FA from Security & Privacy.');
      return;
    }
    const supabase = getSupabaseMobileClient();
    if (!supabase) {
      setError('Two-factor authentication is unavailable until Supabase Auth is configured.');
      return;
    }
    setVerifying(true);
    try {
      await verifyTotpCode(supabase, factorId, code);
      await onVerified();
    } catch (err) {
      setError(mfaErrorMessage(err, 'Unable to verify that code. Please try again.'));
    } finally {
      setVerifying(false);
    }
  }

  return (
    <View style={styles.form}>
      {factors.length > 1 ? (
        <View style={styles.factorGroup}>
          <StitchText variant="labelMd">Authenticator</StitchText>
          <View style={styles.factorList}>
            {factors.map((factor) => {
              const selected = factor.id === factorId;
              return (
                <Pressable
                  key={factor.id}
                  onPress={() => setFactorId(factor.id)}
                  accessibilityRole="radio"
                  accessibilityState={{ selected }}
                  style={[styles.factorChip, selected && styles.factorChipActive]}
                >
                  <StitchText variant="labelSm" color={selected ? colors.tealText : colors.lightOnSurfaceVariant}>
                    {factor.friendlyName}
                  </StitchText>
                </Pressable>
              );
            })}
          </View>
        </View>
      ) : null}

      <TextField
        label="6-digit authenticator code"
        placeholder="000000"
        keyboardType="number-pad"
        textContentType="oneTimeCode"
        autoComplete="one-time-code"
        maxLength={6}
        value={code}
        onChangeText={(text) => setCode(text.replace(/\D/g, '').slice(0, 6))}
        editable={!verifying}
        inputStyle={styles.codeInput}
      />

      {error ? (
        <View style={styles.errorBox} accessibilityRole="alert">
          <Icon name="error" size={18} color={colors.dangerText} />
          <StitchText variant="bodySm" color={colors.dangerText} style={styles.errorText}>
            {error}
          </StitchText>
        </View>
      ) : null}

      <Button
        label={verifying ? 'Verifying…' : submitLabel}
        icon="verified_user"
        onPress={() => void handleVerify()}
        loading={verifying}
        disabled={code.length !== 6}
        size="lg"
      />
    </View>
  );
}

/** Modal challenge shown when a signed-in session still needs AAL2. */
export function MfaChallengeDialog({
  visible,
  factors,
  onClose,
  onVerified,
}: {
  visible: boolean;
  factors: TotpFactorSummary[];
  onClose: () => void;
  onVerified: () => void | Promise<void>;
}) {
  const { colors } = useStitchTheme();
  return (
    <Modal visible={visible} transparent animationType="fade" onRequestClose={onClose}>
      <View style={styles.modalRoot}>
        <Pressable
          style={styles.backdrop}
          onPress={onClose}
          accessibilityRole="button"
          accessibilityLabel="Close verification dialog"
        />
        <GlassSurface strong borderRadius={stitchRadius.xl} style={styles.card}>
          <View style={styles.header}>
            <View style={styles.headerText}>
              <View style={[styles.iconBadge, { backgroundColor: colors.lightPrimary }]}>
                <Icon name="lock" size={22} color={colors.lightOnPrimary} />
              </View>
              <View style={styles.headerCopy}>
                <StitchText variant="headlineSm">Verify it&apos;s you</StitchText>
                <StitchText variant="bodySm" color={colors.lightOnSurfaceVariant}>
                  Enter the current 6-digit code from your authenticator app to unlock this session.
                </StitchText>
              </View>
            </View>
            <Pressable onPress={onClose} accessibilityRole="button" accessibilityLabel="Close" hitSlop={8} style={styles.closeBtn}>
              <Icon name="close" size={22} color={colors.lightOnSurfaceVariant} />
            </Pressable>
          </View>
          <MfaChallengeForm
            factors={factors}
            onVerified={async () => {
              await onVerified();
              onClose();
            }}
          />
        </GlassSurface>
      </View>
    </Modal>
  );
}

const styles = createThemedStyles((colors) => StyleSheet.create({
  form: { gap: 12 },
  factorGroup: { gap: 6 },
  factorList: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  factorChip: {
    borderRadius: stitchRadius.full,
    borderWidth: 1,
    borderColor: colors.glassBorder,
    backgroundColor: colors.glassSurface,
    paddingHorizontal: 12,
    paddingVertical: 7,
  },
  factorChipActive: { borderColor: colors.secondary, backgroundColor: colors.lightPrimaryContainer },
  codeInput: {
    textAlign: 'center',
    fontSize: 22,
    letterSpacing: 8,
    fontFamily: 'Inter_600SemiBold',
  },
  errorBox: {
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
  modalRoot: { flex: 1, alignItems: 'center', justifyContent: 'center', padding: 18 },
  backdrop: { ...StyleSheet.absoluteFillObject, backgroundColor: 'rgba(7, 19, 31, 0.55)' },
  card: {
    width: '100%',
    maxWidth: 420,
    borderRadius: stitchRadius.xl,
    borderWidth: 1,
    padding: 18,
    gap: 14,
    ...stitchShadows.floating,
  },
  header: { flexDirection: 'row', alignItems: 'flex-start', justifyContent: 'space-between', gap: 10 },
  headerText: { flex: 1, flexDirection: 'row', alignItems: 'flex-start', gap: 10 },
  iconBadge: { width: 44, height: 44, borderRadius: 22, alignItems: 'center', justifyContent: 'center' },
  headerCopy: { flex: 1, gap: 3 },
  closeBtn: { width: 36, height: 36, borderRadius: 18, alignItems: 'center', justifyContent: 'center' },
}));
