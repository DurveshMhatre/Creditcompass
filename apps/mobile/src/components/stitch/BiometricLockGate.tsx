import { useCallback, useEffect, useRef, useState, type ReactNode } from 'react';
import { ActivityIndicator, AppState, Pressable, StyleSheet, View, type AppStateStatus } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useRouter, type Href } from 'expo-router';
import { createThemedStyles, stitchRadius } from '../../theme/stitch';
import { useStitchTheme } from '../../theme/ThemeProvider';
import { useAuth } from '../../lib/auth-context';
import {
  authenticateWithFingerprint,
  getFingerprintState,
  setFingerprintChoice,
  subscribeFingerprintPreference,
} from '../../lib/biometric';
import { BiometricEnrollDialog } from './BiometricEnrollDialog';
import { BrandMark } from './BrandMark';
import { Button } from './Button';
import { Icon } from './Icon';
import { StitchText } from './StitchText';

type Phase = 'idle' | 'checking' | 'ready' | 'locked';

/**
 * Fingerprint-only app lock and one-time enrollment offer.
 *
 * - Signed-out users always see the normal navigator.
 * - When fingerprint lock is enabled, the navigator stays hidden until a
 *   fingerprint unlocks the app (on launch and after returning from background).
 * - The enrollment offer appears once only after first-time account creation or
 *   onboarding completion (marked explicitly), never on ordinary launches.
 *   "Not now" is an explicit choice and is never asked again.
 */
export function BiometricLockGate({ children }: { children: ReactNode }) {
  const { session, loading, signOut } = useAuth();
  const { colors, resolved } = useStitchTheme();
  const router = useRouter();
  const sessionKey = session?.user?.id ?? null;

  const [phase, setPhase] = useState<Phase>('idle');
  const [unlocked, setUnlocked] = useState(true);
  const [offerOpen, setOfferOpen] = useState(false);
  const [offerBusy, setOfferBusy] = useState(false);
  const [offerError, setOfferError] = useState<string | null>(null);
  const [lockBusy, setLockBusy] = useState(false);
  const [lockError, setLockError] = useState<string | null>(null);
  const [appState, setAppState] = useState<AppStateStatus>(AppState.currentState);

  const autoPromptedRef = useRef(false);
  const lastUnlockAtRef = useRef(0);

  const unlock = useCallback(async () => {
    setLockBusy(true);
    setLockError(null);
    try {
      const result = await authenticateWithFingerprint('Unlock CreditCompass');
      if (result.ok) {
        lastUnlockAtRef.current = Date.now();
        setUnlocked(true);
        setPhase('ready');
        setLockError(null);
      } else if (!result.cancelled) {
        setLockError(result.message ?? 'Fingerprint not recognised. Try again.');
      }
    } finally {
      setLockBusy(false);
    }
  }, []);

  // Load the stored preference whenever the authenticated identity changes.
  useEffect(() => {
    if (loading) return;
    if (!sessionKey) {
      setPhase('idle');
      setUnlocked(true);
      setOfferOpen(false);
      setOfferError(null);
      setLockError(null);
      autoPromptedRef.current = false;
      return;
    }

    let active = true;
    setPhase('checking');
    setOfferOpen(false);
    setOfferError(null);
    setLockError(null);
    autoPromptedRef.current = false;

    void getFingerprintState()
      .then((state) => {
        if (!active) return;
        if (state.enabled) {
          setUnlocked(false);
          setPhase('locked');
        } else {
          setUnlocked(true);
          setPhase('ready');
          if (state.eligible && !state.offered && state.available) setOfferOpen(true);
        }
      })
      .catch(() => {
        if (!active) return;
        // If preferences cannot be read, do not trap the user behind a lock
        // screen they cannot satisfy; the next launch retries the check.
        setUnlocked(true);
        setPhase('ready');
      });

    return () => {
      active = false;
    };
  }, [loading, sessionKey]);

  // React to preference changes made from Security & Privacy.
  useEffect(() => {
    if (!sessionKey) return;
    let active = true;
    const unsubscribe = subscribeFingerprintPreference(() => {
      void getFingerprintState()
        .then((state) => {
          if (!active) return;
          if (state.enabled) {
            // Enabling required a fresh fingerprint check in the security screen.
            lastUnlockAtRef.current = Date.now();
            setUnlocked(true);
            setPhase('ready');
          } else {
            setUnlocked(true);
            setPhase('ready');
          }
          if (state.offered) setOfferOpen(false);
        })
        .catch(() => undefined);
    });
    return () => {
      active = false;
      unsubscribe();
    };
  }, [sessionKey]);

  // Lock again when the app goes to background; ignore the brief transition
  // caused by the system biometric prompt itself.
  useEffect(() => {
    const subscription = AppState.addEventListener('change', (next) => {
      setAppState(next);
      if (next === 'background' && sessionKey && !offerOpen) {
        if (Date.now() - lastUnlockAtRef.current < 1800) return;
        void getFingerprintState()
          .then((state) => {
            if (!state.enabled) return;
            autoPromptedRef.current = false;
            setUnlocked(false);
            setLockError(null);
            setPhase('locked');
          })
          .catch(() => undefined);
      }
    });
    return () => subscription.remove();
  }, [sessionKey, offerOpen]);

  // Automatically show the system fingerprint prompt when locked & foreground.
  useEffect(() => {
    if (phase !== 'locked' || appState !== 'active' || autoPromptedRef.current || lockBusy) return;
    autoPromptedRef.current = true;
    void unlock();
  }, [phase, appState, lockBusy, unlock]);

  async function handleOfferEnable() {
    setOfferBusy(true);
    setOfferError(null);
    try {
      const result = await authenticateWithFingerprint('Confirm fingerprint to enable app lock');
      if (!result.ok) {
        if (!result.cancelled) {
          setOfferError(result.message ?? 'Fingerprint not recognised. Try again.');
        }
        return;
      }
      await setFingerprintChoice(true);
      lastUnlockAtRef.current = Date.now();
      setOfferOpen(false);
      setUnlocked(true);
      setPhase('ready');
    } catch {
      setOfferError('Unable to save your fingerprint preference. Please try again.');
    } finally {
      setOfferBusy(false);
    }
  }

  async function handleOfferDecline() {
    setOfferBusy(true);
    setOfferError(null);
    try {
      await setFingerprintChoice(false);
      setOfferOpen(false);
    } catch {
      setOfferError('Unable to save your preference. Please try again.');
    } finally {
      setOfferBusy(false);
    }
  }

  async function handleLockScreenSignOut() {
    setLockBusy(true);
    try {
      await signOut();
      setPhase('idle');
      setUnlocked(true);
      router.replace('/' as Href);
    } finally {
      setLockBusy(false);
    }
  }

  if (loading || phase === 'checking' || (sessionKey && phase === 'idle')) {
    return (
      <SafeAreaView style={[styles.boot, { backgroundColor: colors.lightBackground }]}>
        <View style={[styles.bootMark, { backgroundColor: colors.lightPrimary }]}>
          <ActivityIndicator color={colors.lightOnPrimary} />
        </View>
        <View style={styles.bootBrand}>
          <BrandMark size={30} />
          <StitchText variant="headlineMd" color={colors.lightPrimary}>
            CreditCompass
          </StitchText>
        </View>
      </SafeAreaView>
    );
  }

  if (sessionKey && phase === 'locked' && !unlocked) {
    return (
      <SafeAreaView style={[styles.lockRoot, { backgroundColor: colors.lightBackground }]} edges={['top', 'left', 'right', 'bottom']}>
        <View pointerEvents="none" style={[styles.ambientOne, { backgroundColor: colors.ambientOne }]} />
        <View pointerEvents="none" style={[styles.ambientTwo, { backgroundColor: colors.ambientTwo }]} />
        <View style={styles.lockCenter}>
          <View style={[styles.lockBadge, { backgroundColor: colors.lightPrimary }]}>
            <Icon name="fingerprint" size={42} color={colors.lightOnPrimary} />
          </View>
          <View style={styles.lockCopy}>
            <StitchText variant="headlineLg" align="center">
              Unlock CreditCompass
            </StitchText>
            <StitchText variant="bodyMd" color={colors.lightOnSurfaceVariant} align="center">
              Use your fingerprint to continue to your private credit workspace.
            </StitchText>
          </View>

          {lockError ? (
            <View style={styles.errorBox} accessibilityRole="alert">
              <Icon name="error" size={18} color={colors.dangerText} />
              <StitchText variant="bodySm" color={colors.dangerText} style={styles.errorText}>
                {lockError}
              </StitchText>
            </View>
          ) : null}

          <View style={styles.lockActions}>
            <Button
              label={lockBusy ? 'Waiting for fingerprint…' : 'Unlock with fingerprint'}
              icon="fingerprint"
              size="lg"
              loading={lockBusy}
              onPress={() => void unlock()}
            />
            <Button
              label="Sign out"
              variant="outline"
              onPress={() => void handleLockScreenSignOut()}
              disabled={lockBusy}
            />
          </View>
        </View>
        <StitchText variant="bodySm" color={colors.lightOnSurfaceVariant} align="center">
          Fingerprint lock is on for this device · {resolved === 'dark' ? 'Dark' : 'Light'} theme
        </StitchText>
      </SafeAreaView>
    );
  }

  return (
    <>
      {children}
      <BiometricEnrollDialog
        visible={offerOpen}
        busy={offerBusy}
        error={offerError}
        onEnable={() => void handleOfferEnable()}
        onDecline={() => void handleOfferDecline()}
      />
    </>
  );
}

const styles = createThemedStyles((colors) => StyleSheet.create({
  boot: { flex: 1, alignItems: 'center', justifyContent: 'center', gap: 12 },
  bootMark: { width: 56, height: 56, borderRadius: 18, alignItems: 'center', justifyContent: 'center' },
  bootBrand: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  lockRoot: { flex: 1, paddingHorizontal: 24, justifyContent: 'space-between', overflow: 'hidden' },
  ambientOne: {
    position: 'absolute',
    width: 320,
    height: 320,
    borderRadius: 160,
    top: -140,
    right: -120,
    opacity: 0.85,
  },
  ambientTwo: {
    position: 'absolute',
    width: 340,
    height: 340,
    borderRadius: 170,
    bottom: -180,
    left: -150,
    opacity: 0.65,
  },
  lockCenter: { flex: 1, alignItems: 'center', justifyContent: 'center', gap: 18 },
  lockBadge: {
    width: 96,
    height: 96,
    borderRadius: 48,
    alignItems: 'center',
    justifyContent: 'center',
  },
  lockCopy: { gap: 8, maxWidth: 320 },
  errorBox: {
    width: '100%',
    maxWidth: 360,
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
  lockActions: { width: '100%', maxWidth: 360, gap: 10 },
}));
