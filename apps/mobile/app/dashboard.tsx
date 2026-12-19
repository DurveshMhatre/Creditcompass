import { Pressable, SafeAreaView, ScrollView, StyleSheet, Text, View } from 'react-native';
import { Link, useRouter } from 'expo-router';
import { INDIA_DEFAULTS, SCORE_RANGE } from '@creditcompass/domain';
import { useAuth } from '../src/lib/auth-context';

/**
 * Matches Stitch 10._home_dashboard (NO Onboarding link — Onboarding is automatic post-auth).
 */
export default function DashboardScreen() {
  const router = useRouter();
  const { user, signOut } = useAuth();

  async function handleSignOut() {
    await signOut();
    router.replace('/');
  }

  return (
    <SafeAreaView style={styles.safe}>
      <ScrollView contentContainerStyle={styles.container}>
        <View style={styles.welcome}>
          <Text style={styles.greeting}>Good day</Text>
          <Text style={styles.email}>{user?.email ?? 'CreditCompass Member'}</Text>
        </View>

        <View style={styles.heroCard}>
          <Text style={styles.heroLabel}>Credit Score Scale</Text>
          <Text style={styles.heroValue}>{SCORE_RANGE.min}–{SCORE_RANGE.max}</Text>
          <Text style={styles.heroNote}>
            Source-aware tracking ({INDIA_DEFAULTS.country} · {INDIA_DEFAULTS.currency})
          </Text>
          <Link href="/scores" asChild>
            <Pressable style={styles.heroBtn}>
              <Text style={styles.heroBtnText}>Open Score Tracker →</Text>
            </Pressable>
          </Link>
        </View>

        <View style={styles.grid}>
          <Link href="/scores" asChild>
            <Pressable style={styles.tile}>
              <Text style={styles.tileTitle}>Credit Scores</Text>
              <Text style={styles.tileDesc}>Add & review history</Text>
            </Pressable>
          </Link>
          <Link href="/report" asChild>
            <Pressable style={styles.tile}>
              <Text style={styles.tileTitle}>Credit Report</Text>
              <Text style={styles.tileDesc}>Sample & issue log</Text>
            </Pressable>
          </Link>
          <Link href="/profile" asChild>
            <Pressable style={styles.tile}>
              <Text style={styles.tileTitle}>Profile</Text>
              <Text style={styles.tileDesc}>Name & +91 mobile</Text>
            </Pressable>
          </Link>
          <Pressable style={styles.tile} onPress={() => void handleSignOut()}>
            <Text style={[styles.tileTitle, { color: '#DC6262' }]}>Sign Out</Text>
            <Text style={styles.tileDesc}>Clear device session</Text>
          </Pressable>
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: '#F6F8FB' },
  container: { padding: 20, gap: 16 },
  welcome: { gap: 2 },
  greeting: { color: '#142B4A', fontSize: 26, fontWeight: '700' },
  email: { color: '#5E6C7F', fontSize: 14 },
  heroCard: {
    backgroundColor: '#142B4A',
    borderRadius: 16,
    padding: 20,
    gap: 8,
  },
  heroLabel: { color: '#DDF5EF', fontSize: 12, fontWeight: '600' },
  heroValue: { color: '#FFFFFF', fontSize: 32, fontWeight: '700' },
  heroNote: { color: '#CBD5E1', fontSize: 13 },
  heroBtn: {
    alignSelf: 'flex-start',
    marginTop: 6,
    backgroundColor: '#16A6A1',
    borderRadius: 8,
    paddingVertical: 10,
    paddingHorizontal: 14,
  },
  heroBtnText: { color: '#00201F', fontSize: 13, fontWeight: '700' },
  grid: { flexDirection: 'row', flexWrap: 'wrap', gap: 12 },
  tile: {
    width: '48%',
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderColor: '#E5EAF0',
    borderRadius: 14,
    padding: 16,
    gap: 4,
  },
  tileTitle: { color: '#142B4A', fontSize: 15, fontWeight: '600' },
  tileDesc: { color: '#5E6C7F', fontSize: 12 },
});
