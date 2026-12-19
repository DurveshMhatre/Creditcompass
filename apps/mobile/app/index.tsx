import { useEffect } from 'react';
import { ActivityIndicator, Pressable, SafeAreaView, StyleSheet, Text, View } from 'react-native';
import { Link, useRouter } from 'expo-router';
import { createApiClient } from '@creditcompass/api-client';
import { SCORE_RANGE } from '@creditcompass/domain';
import { useAuth } from '../src/lib/auth-context';

const API_BASE_URL = process.env.EXPO_PUBLIC_API_BASE_URL ?? 'http://10.0.2.2:4000';

/**
 * Matches Stitch 02._welcome_screen.
 * If already authenticated, auto-routes to distraction-free Onboarding (if incomplete)
 * or Home Dashboard (10._home_dashboard).
 */
export default function WelcomeScreen() {
  const router = useRouter();
  const { session, user, loading } = useAuth();

  useEffect(() => {
    if (loading || !session) return;
    let active = true;

    const client = createApiClient({
      baseUrl: API_BASE_URL,
      timeoutMs: 8_000,
      getAccessToken: () => session.access_token,
    });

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
  }, [loading, session, user, router]);

  if (loading || session) {
    return (
      <SafeAreaView style={styles.center}>
        <ActivityIndicator color="#16A6A1" size="large" />
      </SafeAreaView>
    );
  }

  return (
    <SafeAreaView style={styles.container}>
      <View style={styles.brandRow}>
        <View style={styles.logoBox}>
          <Text style={styles.logoText}>C</Text>
        </View>
        <Text style={styles.brand}>CreditCompass</Text>
      </View>

      <View style={styles.hero}>
        <View style={styles.pill}>
          <Text style={styles.pillText}>India · INR (₹) · {SCORE_RANGE.min}–{SCORE_RANGE.max}</Text>
        </View>
        <Text style={styles.title}>Take control of your credit health.</Text>
        <Text style={styles.subtitle}>
          Understand your credit profile, track self-reported scores, and learn practical habits — with zero
          hard credit pulls.
        </Text>

        <View style={styles.previewCard}>
          <View style={styles.previewHeader}>
            <Text style={styles.previewTitle}>Illustrative Preview</Text>
            <Text style={styles.sampleBadge}>Sample only</Text>
          </View>
          <View style={styles.scoreRow}>
            <Text style={styles.scoreNumber}>742</Text>
            <Text style={styles.scoreDelta}>+14 pts*</Text>
          </View>
          <View style={styles.barTrack}>
            <View style={[styles.barFill, { width: '74%' }]} />
          </View>
          <Text style={styles.previewNote}>*Illustrative example, not a guaranteed bureau change.</Text>
        </View>
      </View>

      <View style={styles.actions}>
        <Link href="/sign-up" asChild>
          <Pressable style={styles.primaryBtn}>
            <Text style={styles.primaryText}>Get Started</Text>
          </Pressable>
        </Link>
        <Link href="/sign-in" asChild>
          <Pressable style={styles.secondaryBtn}>
            <Text style={styles.secondaryText}>Sign In</Text>
          </Pressable>
        </Link>
        <Text style={styles.footer}>Educational platform · Not a credit bureau</Text>
      </View>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  center: { flex: 1, justifyContent: 'center', alignItems: 'center', backgroundColor: '#F6F8FB' },
  container: { flex: 1, justifyContent: 'space-between', backgroundColor: '#FFFFFF', padding: 24 },
  brandRow: { flexDirection: 'row', alignItems: 'center', gap: 10, paddingTop: 12 },
  logoBox: {
    width: 34,
    height: 34,
    borderRadius: 8,
    backgroundColor: '#142B4A',
    alignItems: 'center',
    justifyContent: 'center',
  },
  logoText: { color: '#FFFFFF', fontSize: 18, fontWeight: '700' },
  brand: { color: '#142B4A', fontSize: 18, fontWeight: '700' },
  hero: { gap: 14 },
  pill: {
    alignSelf: 'flex-start',
    backgroundColor: '#DDF5EF',
    paddingVertical: 5,
    paddingHorizontal: 12,
    borderRadius: 999,
  },
  pillText: { color: '#003735', fontSize: 12, fontWeight: '600' },
  title: { color: '#142B4A', fontSize: 32, lineHeight: 38, fontWeight: '700' },
  subtitle: { color: '#5E6C7F', fontSize: 15, lineHeight: 22 },
  previewCard: {
    marginTop: 8,
    backgroundColor: '#F6F8FB',
    borderWidth: 1,
    borderColor: '#E5EAF0',
    borderRadius: 16,
    padding: 16,
    gap: 8,
  },
  previewHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  previewTitle: { color: '#182638', fontSize: 13, fontWeight: '600' },
  sampleBadge: {
    backgroundColor: '#EBF1FF',
    color: '#142B4A',
    fontSize: 11,
    fontWeight: '600',
    paddingVertical: 3,
    paddingHorizontal: 8,
    borderRadius: 999,
    overflow: 'hidden',
  },
  scoreRow: { flexDirection: 'row', alignItems: 'baseline', gap: 8 },
  scoreNumber: { color: '#142B4A', fontSize: 36, fontWeight: '700' },
  scoreDelta: { color: '#006A66', fontSize: 14, fontWeight: '600' },
  barTrack: { height: 8, borderRadius: 999, backgroundColor: '#E5EAF0', overflow: 'hidden' },
  barFill: { height: '100%', backgroundColor: '#16A6A1', borderRadius: 999 },
  previewNote: { color: '#5E6C7F', fontSize: 11 },
  actions: { gap: 10, paddingBottom: 12 },
  primaryBtn: {
    minHeight: 48,
    borderRadius: 10,
    backgroundColor: '#142B4A',
    alignItems: 'center',
    justifyContent: 'center',
  },
  primaryText: { color: '#FFFFFF', fontSize: 15, fontWeight: '600' },
  secondaryBtn: {
    minHeight: 48,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: '#E5EAF0',
    backgroundColor: '#FFFFFF',
    alignItems: 'center',
    justifyContent: 'center',
  },
  secondaryText: { color: '#142B4A', fontSize: 15, fontWeight: '600' },
  footer: { textAlign: 'center', color: '#5E6C7F', fontSize: 12, marginTop: 4 },
});
