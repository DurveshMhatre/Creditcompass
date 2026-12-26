import { useEffect, useMemo, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { useLocalSearchParams, useRouter, type Href } from 'expo-router';
import { AuthLayout, Button, StitchText } from '../src/components/stitch';
import { MfaChallengeForm } from '../src/components/stitch/MfaChallengeDialog';
import { useAuth } from '../src/lib/auth-context';
import { getSupabaseMobileClient } from '../src/lib/supabase';
import {
  getMfaStatus,
  getSafeNextPath,
  mfaErrorMessage,
  needsMfaChallenge,
  type MfaStatus,
} from '../src/lib/mfa';
import { createThemedStyles, stitchRadius } from '../src/theme/stitch';
import { useStitchTheme } from '../src/theme/ThemeProvider';

export default function MfaChallengeScreen() {
  const router = useRouter();
  const { colors } = useStitchTheme();
  const params = useLocalSearchParams<{ next?: string }>();
  const { session, loading: authLoading } = useAuth();
  const nextPath = useMemo(() => getSafeNextPath(params.next), [params.next]);
  const [status, setStatus] = useState<MfaStatus | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (authLoading) return;
    if (!session) {
      router.replace('/sign-in');
      return;
    }
    const supabase = getSupabaseMobileClient();
    if (!supabase) {
      setError('Supabase Auth is not configured yet.');
      setLoading(false);
      return;
    }
    let active = true;
    setLoading(true);
    setError(null);
    void getMfaStatus(supabase)
      .then((nextStatus) => {
        if (!active) return;
        setStatus(nextStatus);
        if (nextStatus.currentLevel === 'aal2') {
          router.replace(nextPath as Href);
        }
      })
      .catch((err) => {
        if (active) setError(mfaErrorMessage(err, 'Unable to check your authentication status. Please try again.'));
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [authLoading, session, router, nextPath]);

  const verifiedFactors = (status?.factors ?? []).filter((factor) => factor.status === 'verified');

  return (
    <AuthLayout
      title="Two-factor verification"
      subtitle="Your account uses authenticator-app two-factor authentication. Enter the current code to finish signing in."
      showBack={false}
      footer={
        <Button
          label="Manage security settings"
          variant="outline"
          onPress={() => router.push('/security' as Href)}
        />
      }
    >
      {loading ? (
        <View style={styles.loadingWrap} accessibilityRole="progressbar" accessibilityLabel="Checking your session">
          <StitchText variant="bodySm" color={colors.lightOnSurfaceVariant}>
            Checking your session…
          </StitchText>
        </View>
      ) : error ? (
        <View style={styles.errorBox} accessibilityRole="alert">
          <StitchText variant="bodySm" color={colors.dangerText}>
            {error}
          </StitchText>
        </View>
      ) : !status || !needsMfaChallenge(status) ? (
        <View style={styles.stack}>
          <View style={styles.infoBox}>
            <StitchText variant="bodySm" color={colors.lightOnSurfaceVariant}>
              {status && status.currentLevel === 'aal2'
                ? 'This session is already verified. You can continue to your dashboard.'
                : 'No authenticator challenge is pending for this session. Verify a factor from Security & Privacy if you have 2FA enabled.'}
            </StitchText>
          </View>
          <Button label="Continue" iconRight="arrow_forward" onPress={() => router.replace(nextPath as Href)} />
        </View>
      ) : (
        <View style={styles.stack}>
          <View style={styles.infoBox}>
            <View style={styles.infoRow}>
              <StitchText variant="labelLg">
                {verifiedFactors[0]?.friendlyName ?? 'Authenticator app'}
              </StitchText>
            </View>
            <StitchText variant="bodySm" color={colors.lightOnSurfaceVariant}>
              Open your authenticator app and enter the current 6-digit code. Codes refresh every 30
              seconds; SMS codes are not supported.
            </StitchText>
          </View>
          <MfaChallengeForm
            factors={verifiedFactors}
            onVerified={() => {
              router.replace(nextPath as Href);
            }}
          />
        </View>
      )}
    </AuthLayout>
  );
}

const styles = createThemedStyles((colors) => StyleSheet.create({
  loadingWrap: { alignItems: 'center', paddingVertical: 18 },
  stack: { gap: 12 },
  infoBox: {
    gap: 4,
    borderRadius: stitchRadius.md,
    borderWidth: 1,
    borderColor: colors.glassBorder,
    backgroundColor: colors.glassSurface,
    padding: 12,
  },
  infoRow: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  errorBox: {
    borderRadius: stitchRadius.md,
    borderWidth: 1,
    borderColor: colors.danger,
    backgroundColor: colors.dangerContainer,
    padding: 12,
  },
}));
