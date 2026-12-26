import { useCallback, useEffect, useState } from 'react';
import { Alert, Platform, StyleSheet, Switch, View } from 'react-native';
import { useRouter, type Href } from 'expo-router';
import * as SecureStore from 'expo-secure-store';
import type { ActiveSessionDto } from '@creditcompass/contracts';
import {
  Button,
  Card,
  Header,
  InlineAlert,
  LoadingState,
  Pill,
  Screen,
  StitchText,
} from '../src/components/stitch';
import { MfaChallengeDialog } from '../src/components/stitch/MfaChallengeDialog';
import { MfaSetupDialog } from '../src/components/stitch/MfaSetupDialog';
import { useMobileApiClient } from '../src/lib/api';
import { useAuth } from '../src/lib/auth-context';
import { getSupabaseMobileClient } from '../src/lib/supabase';
import {
  disableTotp,
  getMfaStatus,
  mfaErrorMessage,
  needsMfaChallenge,
  type MfaStatus,
} from '../src/lib/mfa';
import {
  authenticateWithFingerprint,
  getFingerprintState,
  setFingerprintChoice,
} from '../src/lib/biometric';
import { createThemedStyles, stitchRadius, stitchShadows } from '../src/theme/stitch';
import { useStitchTheme } from '../src/theme/ThemeProvider';

interface FingerprintUiState {
  enabled: boolean;
  available: boolean;
  hasHardware: boolean;
  fingerprintSupported: boolean;
  isEnrolled: boolean;
}

const DEVICE_KEY_STORAGE = 'cc_device_session_key_v1';

async function getOrCreateMobileDeviceKey(): Promise<string> {
  try {
    const existing = await SecureStore.getItemAsync(DEVICE_KEY_STORAGE);
    if (existing && existing.length >= 8) return existing;
    const generated = `mob-${Date.now()}-${Math.random().toString(36).slice(2, 12)}`;
    await SecureStore.setItemAsync(DEVICE_KEY_STORAGE, generated);
    return generated;
  } catch {
    return `mob-fallback-${Platform.OS}`;
  }
}

export default function SecurityScreen() {
  const router = useRouter();
  const { colors } = useStitchTheme();
  const { session, user } = useAuth();
  const client = useMobileApiClient();
  const email = user?.email ?? null;

  const [status, setStatus] = useState<MfaStatus | null>(null);
  const [activeSessions, setActiveSessions] = useState<ActiveSessionDto[]>([]);
  const [thisDeviceKey, setThisDeviceKey] = useState<string | null>(null);
  const [removingSessionId, setRemovingSessionId] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [message, setMessage] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [setupOpen, setSetupOpen] = useState(false);
  const [challengeOpen, setChallengeOpen] = useState(false);

  const [fingerprint, setFingerprint] = useState<FingerprintUiState>({
    enabled: false,
    available: false,
    hasHardware: false,
    fingerprintSupported: false,
    isEnrolled: false,
  });
  const [fingerprintBusy, setFingerprintBusy] = useState(false);

  const loadMfa = useCallback(async () => {
    if (!session) {
      setLoading(false);
      return;
    }
    const supabase = getSupabaseMobileClient();
    if (!supabase) {
      setError('Authentication is unavailable until Supabase Auth is configured.');
      setLoading(false);
      return;
    }
    setError(null);
    try {
      const next = await getMfaStatus(supabase);
      setStatus(next);
    } catch (err) {
      setError(mfaErrorMessage(err, 'Unable to load your security settings. Please try again.'));
    } finally {
      setLoading(false);
    }
  }, [session]);

  const loadSessions = useCallback(async () => {
    if (!session) return;
    try {
      const deviceKey = await getOrCreateMobileDeviceKey();
      setThisDeviceKey(deviceKey);
      const platform = Platform.OS === 'ios' ? 'ios' : 'android';
      const label = Platform.OS === 'ios' ? 'CreditCompass iOS App' : 'CreditCompass Android App';
      const list = await client.heartbeatSession({ deviceKey, platform, deviceLabel: label });
      setActiveSessions(list);
    } catch (err) {
      setError(
        err instanceof Error
          ? `Unable to sync active devices: ${err.message}`
          : 'Unable to sync active devices right now.',
      );
    }
  }, [client, session]);

  useEffect(() => {
    void loadMfa();
    void loadSessions();
  }, [loadMfa, loadSessions]);

  async function handleRemoveSession(id: string) {
    setRemovingSessionId(id);
    try {
      await client.removeActiveSession(id);
      setActiveSessions((prev) => prev.filter((item) => item.id !== id));
    } catch {
      setError('Unable to remove that session right now.');
    } finally {
      setRemovingSessionId(null);
    }
  }

  const loadFingerprint = useCallback(async () => {
    try {
      const next = await getFingerprintState();
      setFingerprint({
        enabled: next.enabled,
        available: next.available,
        hasHardware: next.hasHardware,
        fingerprintSupported: next.fingerprintSupported,
        isEnrolled: next.isEnrolled,
      });
    } catch {
      // Leave the safe default (disabled/unavailable) when detection fails.
    }
  }, []);

  useEffect(() => {
    void loadFingerprint();
  }, [loadFingerprint]);

  const verifiedFactors = (status?.factors ?? []).filter((factor) => factor.status === 'verified');
  const mfaEnabled = verifiedFactors.length > 0;
  const aal2 = status?.currentLevel === 'aal2';
  const hasUnverifiedFactor = (status?.factors ?? []).some((factor) => factor.status === 'unverified');

  async function handleToggleMfa() {
    setError(null);
    setMessage(null);
    if (!status) return;

    if (!mfaEnabled) {
      setSetupOpen(true);
      return;
    }
    if (!aal2) {
      setChallengeOpen(true);
      setMessage('Verify with your authenticator app first, then you can turn off two-factor authentication.');
      return;
    }

    Alert.alert(
      'Turn off two-factor authentication?',
      'Your account will be protected by your password only until you set up an authenticator again.',
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Turn off',
          style: 'destructive',
          onPress: () => {
            void (async () => {
              const supabase = getSupabaseMobileClient();
              if (!supabase || !status) return;
              setBusy(true);
              try {
                for (const factor of status.factors) {
                  await disableTotp(supabase, factor.id);
                }
                setMessage('Two-factor authentication is now off.');
                await loadMfa();
              } catch (err) {
                setError(mfaErrorMessage(err, 'Unable to turn off two-factor authentication. Please try again.'));
              } finally {
                setBusy(false);
              }
            })();
          },
        },
      ],
    );
  }

  async function handleToggleFingerprint(nextEnabled: boolean) {
    setError(null);
    setMessage(null);
    if (nextEnabled && !fingerprint.available) {
      setError(
        fingerprint.hasHardware && fingerprint.fingerprintSupported
          ? 'Set up a fingerprint in Android settings before enabling fingerprint lock.'
          : 'Fingerprint authentication is not available on this device.',
      );
      return;
    }

    setFingerprintBusy(true);
    try {
      const authResult = await authenticateWithFingerprint(
        nextEnabled ? 'Confirm fingerprint to enable app lock' : 'Confirm fingerprint to turn off app lock',
      );
      if (!authResult.ok) {
        if (!authResult.cancelled) {
          setError(authResult.message ?? 'Fingerprint could not be verified. Try again.');
        }
        return;
      }
      await setFingerprintChoice(nextEnabled);
      setFingerprint((prev) => ({ ...prev, enabled: nextEnabled }));
      setMessage(
        nextEnabled
          ? 'Fingerprint lock is on. You will use your fingerprint to unlock CreditCompass on this device.'
          : 'Fingerprint lock is off for this device.',
      );
    } catch {
      setError('Unable to save your fingerprint preference. Please try again.');
    } finally {
      setFingerprintBusy(false);
    }
  }

  const statusTitle = loading
    ? 'Checking your security…'
    : mfaEnabled && aal2
      ? 'Account protected'
      : mfaEnabled
        ? 'Two-factor authentication is on'
        : 'Add a second layer of security';
  const statusDescription = loading
    ? 'Reviewing authenticator and session status.'
    : mfaEnabled && aal2
      ? 'Authenticator-app two-factor authentication is active for this session.'
      : mfaEnabled
        ? 'This session has not been verified with your authenticator app yet.'
        : 'Protect your account with a time-based code from an authenticator app. No SMS fallback.';

  const signedInLabel = user?.last_sign_in_at
    ? new Intl.DateTimeFormat('en-IN', { dateStyle: 'medium', timeStyle: 'short' }).format(
        new Date(user.last_sign_in_at),
      )
    : 'Active now';

  if (!session) {
    return (
      <Screen padded={false}>
        <Header title="Security & Privacy" />
        <View style={styles.body}>
          <InlineAlert tone="info" message="Sign in to review your security and privacy settings." />
          <Button label="Go to sign in" onPress={() => router.replace('/sign-in')} />
        </View>
      </Screen>
    );
  }

  return (
    <Screen padded={false} refreshing={loading} onRefresh={() => { void loadMfa(); void loadFingerprint(); }}>
      <Header title="Security & Privacy" subtitle="Authentication and device protection" />
      <View style={styles.body}>
        <Card variant="primary" style={styles.heroCard}>
          <View style={styles.heroTop}>
            <StitchText variant="labelMd" color={colors.primary90}>
              ACCOUNT SECURITY
            </StitchText>
            <Pill
              label={mfaEnabled ? (aal2 ? '2FA verified · AAL2' : '2FA on · verify session') : '2FA off'}
              tone="accent"
            />
          </View>
          <StitchText variant="headlineMd" color={colors.lightOnPrimary}>
            {statusTitle}
          </StitchText>
          <StitchText variant="bodySm" color={colors.primary90}>
            {statusDescription}
          </StitchText>
        </Card>

        {error ? <InlineAlert tone="danger" message={error} /> : null}
        {message ? <InlineAlert tone="info" message={message} /> : null}

        {loading ? (
          <LoadingState label="Loading your security settings…" rows={2} />
        ) : (
          <>
            <Card style={styles.sectionCard}>
              <View style={styles.sectionHead}>
                <View style={styles.sectionTitle}>
                  <StitchText variant="headlineSm">Two-factor authentication</StitchText>
                  <StitchText variant="bodySm" color={colors.lightOnSurfaceVariant}>
                    Authenticator app (TOTP) only · no SMS fallback
                  </StitchText>
                </View>
                <Pill label={mfaEnabled ? 'On' : 'Off'} tone={mfaEnabled ? 'success' : 'neutral'} />
              </View>

              <StitchText variant="bodySm" color={colors.lightOnSurfaceVariant}>
                {mfaEnabled
                  ? `${verifiedFactors[0]?.friendlyName ?? 'Authenticator app'} · codes refresh every 30 seconds`
                  : 'Add a 6-digit time-based code from an authenticator app to protect your account.'}
              </StitchText>

              {hasUnverifiedFactor ? (
                <InlineAlert
                  tone="warning"
                  message="An unfinished enrollment was found. Turn 2FA off and on again to replace it with a fresh QR code."
                />
              ) : null}

              {mfaEnabled && !aal2 ? (
                <Button
                  label="Verify this session"
                  icon="lock"
                  variant="secondary"
                  onPress={() => setChallengeOpen(true)}
                />
              ) : null}

              <Button
                label={
                  busy
                    ? 'Updating…'
                    : mfaEnabled
                      ? aal2
                        ? 'Turn off 2FA'
                        : 'Verify before turning off'
                      : 'Set up 2FA'
                }
                icon={mfaEnabled ? 'lock_open' : 'qr_code_2'}
                variant={mfaEnabled ? 'outline' : 'primary'}
                onPress={() => void handleToggleMfa()}
                loading={busy}
              />
            </Card>

            <Card style={styles.sectionCard}>
              <View style={styles.sectionHead}>
                <View style={styles.sectionTitle}>
                  <StitchText variant="headlineSm">Fingerprint app lock</StitchText>
                  <StitchText variant="bodySm" color={colors.lightOnSurfaceVariant}>
                    Android fingerprint only · stays on this device
                  </StitchText>
                </View>
                <Switch
                  value={fingerprint.enabled}
                  onValueChange={(value) => void handleToggleFingerprint(value)}
                  disabled={fingerprintBusy || (!fingerprint.available && !fingerprint.enabled)}
                  accessibilityRole="switch"
                  accessibilityLabel="Fingerprint app lock"
                  accessibilityState={{ checked: fingerprint.enabled, disabled: fingerprintBusy }}
                  trackColor={{ false: colors.border, true: colors.lightPrimary }}
                  thumbColor={fingerprint.enabled ? colors.lightOnPrimary : colors.white}
                />
              </View>

              <StitchText variant="bodySm" color={colors.lightOnSurfaceVariant}>
                {fingerprint.enabled
                  ? 'CreditCompass asks for your fingerprint when the app launches or returns from the background.'
                  : fingerprint.available
                    ? 'Lock the app behind your fingerprint each time you open or resume it.'
                    : fingerprint.hasHardware && fingerprint.fingerprintSupported
                      ? 'Set up a fingerprint in Android settings to enable app lock.'
                      : 'Fingerprint authentication is not available on this device.'}
              </StitchText>

              {fingerprint.enabled && !fingerprint.available ? (
                <InlineAlert
                  tone="warning"
                  message="Fingerprint hardware or enrollment is unavailable right now. App lock will resume when a fingerprint is available again."
                />
              ) : null}

              {fingerprintBusy ? (
                <StitchText variant="bodySm" color={colors.lightOnSurfaceVariant}>
                  Waiting for fingerprint confirmation…
                </StitchText>
              ) : null}
            </Card>

            <Card style={styles.sectionCard}>
              <View style={styles.sectionHead}>
                <View style={styles.sectionTitle}>
                  <StitchText variant="headlineSm">Active sessions</StitchText>
                  <StitchText variant="bodySm" color={colors.lightOnSurfaceVariant}>
                    Synced across your signed-in Web and mobile devices
                  </StitchText>
                </View>
                <Pill
                  label={`${activeSessions.length > 0 ? activeSessions.length : 1} active`}
                  tone="primary"
                />
              </View>
              {activeSessions.length === 0 ? (
                <>
                  <StitchText variant="titleMd">{email ?? 'Signed-in account'}</StitchText>
                  <StitchText variant="bodySm" color={colors.lightOnSurfaceVariant}>
                    Signed in {signedInLabel} · CreditCompass Android App.
                  </StitchText>
                </>
              ) : (
                activeSessions.map((item, idx) => {
                  const isCurrent = thisDeviceKey !== null && item.deviceKey === thisDeviceKey;
                  const lastActive = new Intl.DateTimeFormat('en-IN', {
                    dateStyle: 'medium',
                    timeStyle: 'short',
                  }).format(new Date(item.lastActiveAt));
                  return (
                    <View key={item.id} style={[styles.sessionRow, idx > 0 && styles.sessionDivider]}>
                      <View style={styles.sectionTitle}>
                        <StitchText variant="titleMd">{item.deviceLabel}</StitchText>
                        <StitchText variant="bodySm" color={colors.lightOnSurfaceVariant}>
                          {item.platform.toUpperCase()} · Last active {lastActive}
                        </StitchText>
                      </View>
                      {isCurrent ? (
                        <Pill label="This device" tone="primary" />
                      ) : (
                        <Button
                          label="Remove"
                          variant="outline"
                          size="sm"
                          fullWidth={false}
                          loading={removingSessionId === item.id}
                          onPress={() => void handleRemoveSession(item.id)}
                        />
                      )}
                    </View>
                  );
                })
              )}
            </Card>

            <StitchText variant="bodySm" color={colors.lightOnSurfaceVariant} align="center">
              CreditCompass uses authenticator-app codes only. We never send one-time codes by SMS.
            </StitchText>
          </>
        )}
      </View>

      <MfaSetupDialog
        visible={setupOpen}
        onClose={() => setSetupOpen(false)}
        onCompleted={async () => {
          setMessage('Two-factor authentication is on. This session is now verified with your authenticator.');
          await loadMfa();
        }}
      />
      <MfaChallengeDialog
        visible={challengeOpen}
        factors={verifiedFactors}
        onClose={() => setChallengeOpen(false)}
        onVerified={async () => {
          setMessage('Session verified with your authenticator app.');
          await loadMfa();
        }}
      />
    </Screen>
  );
}

const styles = createThemedStyles((colors) => StyleSheet.create({
  body: { paddingBottom: 16, paddingHorizontal: 18, gap: 12 },
  heroCard: { gap: 8 },
  heroTop: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 8 },
  sectionCard: { gap: 10 },
  sectionHead: { flexDirection: 'row', alignItems: 'flex-start', justifyContent: 'space-between', gap: 10 },
  sectionTitle: { flex: 1, gap: 2 },
  sessionRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 10, paddingTop: 6 },
  sessionDivider: { borderTopWidth: 1, borderTopColor: colors.lightOutlineVariant, paddingTop: 12 },
}));
