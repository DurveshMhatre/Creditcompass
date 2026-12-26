import { useEffect, useRef, useState } from 'react';
import { KeyboardAvoidingView, Modal, Platform, Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { createThemedStyles, stitchRadius, stitchShadows } from '../../theme/stitch';
import { useStitchTheme } from '../../theme/ThemeProvider';
import { getSupabaseMobileClient } from '../../lib/supabase';
import {
  enrollTotp,
  mfaErrorMessage,
  verifyTotpCode,
  type TotpEnrollment,
} from '../../lib/mfa';
import { Button } from './Button';
import { GlassSurface } from './GlassSurface';
import { Icon } from './Icon';
import { QrCode } from './QrCode';
import { StitchText } from './StitchText';
import { TextField } from './TextField';

/**
 * Authenticator-app (TOTP) enrollment dialog. Displays the QR code and manual
 * setup key, and upgrades the session to AAL2 once the first 6-digit code is
 * verified. Closing an unfinished enrollment removes the unverified factor.
 */
export function MfaSetupDialog({
  visible,
  onClose,
  onCompleted,
}: {
  visible: boolean;
  onClose: () => void;
  onCompleted: () => void | Promise<void>;
}) {
  const { colors } = useStitchTheme();
  const [enrollment, setEnrollment] = useState<TotpEnrollment | null>(null);
  const [loading, setLoading] = useState(false);
  const [verifying, setVerifying] = useState(false);
  const [code, setCode] = useState('');
  const [error, setError] = useState<string | null>(null);
  const verifiedRef = useRef(false);
  const factorRef = useRef<string | null>(null);

  useEffect(() => {
    if (!visible) return;
    let active = true;
    verifiedRef.current = false;
    factorRef.current = null;
    setEnrollment(null);
    setCode('');
    setError(null);

    const supabase = getSupabaseMobileClient();
    if (!supabase) {
      setError('Two-factor authentication is unavailable until Supabase Auth is configured.');
      return;
    }

    setLoading(true);
    void enrollTotp(supabase)
      .then((result) => {
        if (!active) {
          void supabase.auth.mfa.unenroll({ factorId: result.factorId }).catch(() => undefined);
          return;
        }
        factorRef.current = result.factorId;
        setEnrollment(result);
      })
      .catch((err) => {
        if (active) setError(mfaErrorMessage(err, 'Unable to start authenticator setup. Please try again.'));
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
      const pendingFactor = factorRef.current;
      if (pendingFactor && !verifiedRef.current && supabase) {
        void supabase.auth.mfa.unenroll({ factorId: pendingFactor }).catch(() => undefined);
      }
    };
  }, [visible]);

  async function handleVerify() {
    if (!enrollment) return;
    const supabase = getSupabaseMobileClient();
    if (!supabase) return;
    setError(null);
    setVerifying(true);
    try {
      await verifyTotpCode(supabase, enrollment.factorId, code);
      verifiedRef.current = true;
      factorRef.current = null;
      await onCompleted();
      onClose();
    } catch (err) {
      setError(mfaErrorMessage(err, 'Unable to verify that code. Please try again.'));
    } finally {
      setVerifying(false);
    }
  }

  return (
    <Modal visible={visible} transparent animationType="fade" onRequestClose={onClose}>
      <KeyboardAvoidingView
        style={styles.modalRoot}
        behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
      >
        <Pressable
          style={styles.backdrop}
          onPress={onClose}
          accessibilityRole="button"
          accessibilityLabel="Close two-factor setup"
        />
        <GlassSurface
          strong
          borderRadius={stitchRadius.xl}
          style={styles.card}
          contentStyle={styles.cardInner}
        >
          <View style={styles.header}>
            <View style={styles.headerText}>
              <View style={[styles.iconBadge, { backgroundColor: colors.lightPrimary }]}>
                <Icon name="qr_code_2" size={22} color={colors.lightOnPrimary} />
              </View>
              <View style={styles.headerCopy}>
                <StitchText variant="headlineSm">Set up two-factor authentication</StitchText>
                <StitchText variant="bodySm" color={colors.lightOnSurfaceVariant}>
                  Use an authenticator app such as Google Authenticator, Authy, 1Password or Microsoft
                  Authenticator. SMS codes are not supported.
                </StitchText>
              </View>
            </View>
            <Pressable onPress={onClose} accessibilityRole="button" accessibilityLabel="Close" hitSlop={8} style={styles.closeBtn}>
              <Icon name="close" size={22} color={colors.lightOnSurfaceVariant} />
            </Pressable>
          </View>

          <ScrollView
            style={styles.scroll}
            contentContainerStyle={styles.scrollContent}
            keyboardShouldPersistTaps="handled"
            nestedScrollEnabled
            showsVerticalScrollIndicator
          >
            {loading ? (
              <View style={styles.loadingRow} accessibilityRole="progressbar" accessibilityLabel="Preparing QR code">
                <StitchText variant="bodySm" color={colors.lightOnSurfaceVariant}>
                  Preparing your secure QR code…
                </StitchText>
              </View>
            ) : null}

            {error ? (
              <View style={styles.errorBox} accessibilityRole="alert">
                <Icon name="error" size={18} color={colors.dangerText} />
                <StitchText variant="bodySm" color={colors.dangerText} style={styles.errorText}>
                  {error}
                </StitchText>
              </View>
            ) : null}

            {!loading && enrollment ? (
              <>
                <View style={styles.stepList}>
                  <View style={styles.step}>
                    <StitchText variant="labelMd" color={colors.tealText}>1 · Scan</StitchText>
                    <StitchText variant="bodySm" color={colors.lightOnSurfaceVariant}>
                      Open your authenticator app and scan this QR code.
                    </StitchText>
                  </View>
                  <View style={styles.step}>
                    <StitchText variant="labelMd" color={colors.tealText}>2 · Or enter key</StitchText>
                    <StitchText variant="bodySm" color={colors.lightOnSurfaceVariant}>
                      Type the setup key manually if the camera is unavailable.
                    </StitchText>
                  </View>
                  <View style={styles.step}>
                    <StitchText variant="labelMd" color={colors.tealText}>3 · Verify</StitchText>
                    <StitchText variant="bodySm" color={colors.lightOnSurfaceVariant}>
                      Enter the current 6-digit code to finish enabling 2FA.
                    </StitchText>
                  </View>
                </View>

                <View style={styles.qrArea}>
                  <QrCode value={enrollment.uri} size={208} label="Authenticator setup QR code" />
                </View>

                <View style={styles.secretBox}>
                  <StitchText variant="labelMd" color={colors.lightOnSurfaceVariant}>
                    Manual setup key
                  </StitchText>
                  <StitchText variant="bodyMd" selectable style={styles.secret}>
                    {enrollment.secret}
                  </StitchText>
                  <StitchText variant="bodySm" color={colors.lightOnSurfaceVariant}>
                    Time-based codes refresh every 30 seconds. Keep this key private — anyone with it can
                    generate your codes.
                  </StitchText>
                </View>

                <TextField
                  label="6-digit verification code"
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

                <View style={styles.actions}>
                  <Button
                    label="Cancel setup"
                    variant="secondary"
                    onPress={onClose}
                    disabled={verifying}
                    style={styles.action}
                  />
                  <Button
                    label={verifying ? 'Verifying…' : 'Turn on 2FA'}
                    icon="verified_user"
                    onPress={() => void handleVerify()}
                    loading={verifying}
                    disabled={code.length !== 6}
                    style={styles.action}
                  />
                </View>
              </>
            ) : null}
          </ScrollView>
        </GlassSurface>
      </KeyboardAvoidingView>
    </Modal>
  );
}

const styles = createThemedStyles((colors) => StyleSheet.create({
  modalRoot: { flex: 1, alignItems: 'center', justifyContent: 'center', padding: 18 },
  backdrop: { ...StyleSheet.absoluteFillObject, backgroundColor: 'rgba(7, 19, 31, 0.55)' },
  card: {
    width: '100%',
    maxWidth: 430,
    maxHeight: '90%',
    borderRadius: stitchRadius.xl,
    borderWidth: 1,
    ...stitchShadows.floating,
  },
  cardInner: {
    flexShrink: 1,
    padding: 18,
    gap: 10,
  },
  header: { flexDirection: 'row', alignItems: 'flex-start', justifyContent: 'space-between', gap: 10 },
  headerText: { flex: 1, flexDirection: 'row', alignItems: 'flex-start', gap: 10 },
  iconBadge: { width: 44, height: 44, borderRadius: 22, alignItems: 'center', justifyContent: 'center' },
  headerCopy: { flex: 1, gap: 3 },
  closeBtn: { width: 36, height: 36, borderRadius: 18, alignItems: 'center', justifyContent: 'center' },
  scroll: { flexShrink: 1 },
  scrollContent: { gap: 12, paddingBottom: 24 },
  loadingRow: { alignItems: 'center', paddingVertical: 24 },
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
  stepList: { gap: 8 },
  step: {
    borderRadius: stitchRadius.md,
    borderWidth: 1,
    borderColor: colors.glassBorder,
    backgroundColor: colors.glassSurface,
    paddingHorizontal: 12,
    paddingVertical: 9,
    gap: 2,
  },
  qrArea: { alignItems: 'center', paddingVertical: 4 },
  secretBox: {
    borderRadius: stitchRadius.md,
    borderWidth: 1,
    borderColor: colors.glassBorder,
    backgroundColor: colors.glassSurface,
    padding: 12,
    gap: 6,
  },
  secret: {
    fontFamily: 'Inter_600SemiBold',
    letterSpacing: 1.2,
    color: colors.lightOnSurface,
  },
  codeInput: {
    textAlign: 'center',
    fontSize: 22,
    letterSpacing: 8,
    fontFamily: 'Inter_600SemiBold',
  },
  actions: { flexDirection: 'row', gap: 10 },
  action: { flex: 1 },
}));
