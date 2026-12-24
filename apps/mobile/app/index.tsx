import { useEffect, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { useRouter } from 'expo-router';
import { SafeAreaView } from 'react-native-safe-area-context';
import { BrandMark, StitchText } from '../src/components/stitch';
import { useMobileApiClient } from '../src/lib/api';
import { useAuth } from '../src/lib/auth-context';
import { stitchColors, stitchLayout } from '../src/theme/stitch';

/**
 * Stitch 01 Splash. Gate for session restore/bootstrap; signed-out users move
 * to Stitch 02 Welcome, signed-in users keep existing onboarding/dashboard routing.
 */
export default function SplashScreen() {
  const router = useRouter();
  const { session, user, loading } = useAuth();
  const client = useMobileApiClient();
  const [minElapsed, setMinElapsed] = useState(false);

  useEffect(() => {
    const timer = setTimeout(() => setMinElapsed(true), 650);
    return () => clearTimeout(timer);
  }, []);

  useEffect(() => {
    if (loading || !minElapsed) return;
    if (!session) {
      router.replace('/welcome');
      return;
    }
    let active = true;
    const fullName =
      typeof user?.user_metadata?.full_name === 'string' ? user.user_metadata.full_name : undefined;

    void client
      .bootstrapProfile(fullName ? { displayName: fullName } : undefined)
      .then((profile) => {
        if (!active) return;
        router.replace(profile.onboardingCompletedAt ? '/dashboard' : '/onboarding');
      })
      .catch(() => {
        if (!active) return;
        router.replace('/dashboard');
      });

    return () => {
      active = false;
    };
  }, [client, loading, minElapsed, session, user, router]);

  return (
    <SafeAreaView style={styles.safe}>
      <View style={styles.center}>
        <View style={styles.glow} />
        <View style={styles.brandRow}>
          <BrandMark size={64} accessibilityLabel="CreditCompass logo" />
          <StitchText variant="displayLgMobile" color={stitchColors.lightPrimary} align="center">
            CreditCompass
          </StitchText>
        </View>
        <View style={styles.titleWrap}>
          <StitchText variant="bodyMd" color={stitchColors.lightOnSurfaceVariant} align="center">
            Clarity for your credit journey
          </StitchText>
        </View>
      </View>
      <View style={styles.footer}>
        <StitchText variant="bodySm" color={stitchColors.lightOnSurfaceVariant} align="center">
          Educational credit guidance · India · INR
        </StitchText>
      </View>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: stitchColors.lightSurface },
  center: { flex: 1, alignItems: 'center', justifyContent: 'center', gap: 18, paddingHorizontal: stitchLayout.pageMargin },
  glow: {
    position: 'absolute',
    width: 220,
    height: 220,
    borderRadius: 110,
    backgroundColor: stitchColors.accent,
    opacity: 0.65,
  },
  brandRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 10,
    paddingHorizontal: 8,
  },
  titleWrap: { alignItems: 'center', gap: 6 },
  footer: { paddingHorizontal: stitchLayout.pageMargin, paddingBottom: 16 },
});
