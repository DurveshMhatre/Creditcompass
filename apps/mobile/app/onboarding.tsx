import { useCallback, useEffect, useState } from 'react';
import { ActivityIndicator, Pressable, StyleSheet, Text, View } from 'react-native';
import { useRouter } from 'expo-router';
import { ApiClientError, createApiClient } from '@creditcompass/api-client';
import type { CreditSituation, OnboardingGoalCode } from '@creditcompass/contracts';
import { colors, radius, spacing } from '@creditcompass/design-tokens';
import { useAuth } from '../src/lib/auth-context';

const API_BASE_URL = process.env.EXPO_PUBLIC_API_BASE_URL ?? 'http://10.0.2.2:4000';

const GOALS: Array<{ code: OnboardingGoalCode; label: string }> = [
  { code: 'understand_scores', label: 'Understand credit scores (300–900)' },
  { code: 'improve_credit_health', label: 'Improve credit health' },
  { code: 'track_score_changes', label: 'Track score changes' },
  { code: 'learn_responsible_usage', label: 'Learn responsible credit usage' },
  { code: 'understand_credit_reports', label: 'Understand credit reports' },
  { code: 'explore_education', label: 'Explore credit education' },
];

const SITUATIONS: Array<{ code: CreditSituation; label: string }> = [
  { code: 'know_score', label: 'I know my current credit score' },
  { code: 'dont_know_score', label: "I don't know my current score" },
  { code: 'never_checked', label: 'I have never checked my score' },
  { code: 'add_later', label: 'I prefer to add it later' },
];

export default function OnboardingScreen() {
  const router = useRouter();
  const { session } = useAuth();
  const [step, setStep] = useState(1);
  const [goals, setGoals] = useState<OnboardingGoalCode[]>([]);
  const [situation, setSituation] = useState<CreditSituation | null>(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const client = createApiClient({
    baseUrl: API_BASE_URL,
    timeoutMs: 10_000,
    getAccessToken: () => session?.access_token ?? null,
  });

  const load = useCallback(async () => {
    if (!session) {
      setLoading(false);
      return;
    }
    setLoading(true);
    try {
      const state = await client.getOnboarding();
      setGoals(state.goals);
      setSituation(state.creditSituation);
    } catch (err) {
      setError(err instanceof ApiClientError ? err.message : 'Unable to load onboarding.');
    } finally {
      setLoading(false);
    }
  }, [session]);

  useEffect(() => {
    void load();
  }, [load]);

  function toggleGoal(code: OnboardingGoalCode) {
    setGoals((prev) => (prev.includes(code) ? prev.filter((g) => g !== code) : [...prev, code]));
  }

  async function saveGoals() {
    if (goals.length === 0) {
      setError('Select at least one goal.');
      return;
    }
    setError(null);
    setSaving(true);
    try {
      await client.saveOnboardingGoals(goals);
      setStep(3);
    } catch (err) {
      setError(err instanceof ApiClientError ? err.message : 'Unable to save goals.');
    } finally {
      setSaving(false);
    }
  }

  async function saveSituation(next?: CreditSituation) {
    const val = next ?? situation ?? 'add_later';
    setError(null);
    setSaving(true);
    try {
      await client.saveOnboardingSituation(val);
      setSituation(val);
      setStep(4);
    } catch (err) {
      setError(err instanceof ApiClientError ? err.message : 'Unable to save selection.');
    } finally {
      setSaving(false);
    }
  }

  async function finish() {
    setError(null);
    setSaving(true);
    try {
      await client.completeOnboarding();
      router.replace('/dashboard');
    } catch (err) {
      setError(err instanceof ApiClientError ? err.message : 'Unable to complete onboarding.');
    } finally {
      setSaving(false);
    }
  }

  if (!session) {
    return (
      <View style={styles.container}>
        <Text style={styles.meta}>Please sign in to complete onboarding.</Text>
      </View>
    );
  }

  return (
    <View style={styles.container}>
      <View style={styles.card}>
        <Text style={styles.step}>Step {step} of 4</Text>
        {loading ? (
          <ActivityIndicator color={colors.teal[600]} />
        ) : step === 1 ? (
          <>
            <Text style={styles.title}>Welcome to CreditCompass</Text>
            <Text style={styles.meta}>
              CreditCompass is not a credit bureau. No official report is pulled without authorised consent.
            </Text>
            <Pressable style={styles.primaryBtn} onPress={() => setStep(2)}>
              <Text style={styles.primaryText}>Continue</Text>
            </Pressable>
          </>
        ) : step === 2 ? (
          <>
            <Text style={styles.title}>Choose your credit goals</Text>
            {GOALS.map((g) => {
              const selected = goals.includes(g.code);
              return (
                <Pressable
                  key={g.code}
                  style={[styles.option, selected && styles.optionSelected]}
                  onPress={() => toggleGoal(g.code)}
                >
                  <Text style={styles.optionText}>
                    {selected ? '✓ ' : ''}{g.label}
                  </Text>
                </Pressable>
              );
            })}
            <Pressable style={styles.primaryBtn} disabled={saving} onPress={() => void saveGoals()}>
              <Text style={styles.primaryText}>{saving ? 'Saving…' : 'Continue'}</Text>
            </Pressable>
          </>
        ) : step === 3 ? (
          <>
            <Text style={styles.title}>Current credit situation</Text>
            {SITUATIONS.map((s) => {
              const selected = situation === s.code;
              return (
                <Pressable
                  key={s.code}
                  style={[styles.option, selected && styles.optionSelected]}
                  onPress={() => setSituation(s.code)}
                >
                  <Text style={styles.optionText}>
                    {selected ? '✓ ' : ''}{s.label}
                  </Text>
                </Pressable>
              );
            })}
            <View style={styles.row}>
              <Pressable style={styles.secondaryBtn} onPress={() => void saveSituation('add_later')}>
                <Text style={styles.secondaryText}>Skip</Text>
              </Pressable>
              <Pressable style={styles.primaryBtn} disabled={saving} onPress={() => void saveSituation()}>
                <Text style={styles.primaryText}>{saving ? 'Saving…' : 'Continue'}</Text>
              </Pressable>
            </View>
          </>
        ) : (
          <>
            <Text style={styles.title}>You're all set</Text>
            <Text style={styles.meta}>
              Goals selected: {goals.length} · Situation: {situation ?? 'add_later'}
            </Text>
            <Pressable style={styles.primaryBtn} disabled={saving} onPress={() => void finish()}>
              <Text style={styles.primaryText}>{saving ? 'Finishing…' : 'Go to Home'}</Text>
            </Pressable>
          </>
        )}
        {error && <Text style={styles.error}>{error}</Text>}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: colors.surface.light, padding: spacing.lg, justifyContent: 'center' },
  card: {
    backgroundColor: colors.surface.card,
    borderWidth: 1,
    borderColor: colors.surface.border,
    borderRadius: radius.lg,
    padding: spacing.lg,
    gap: spacing.sm,
  },
  step: { color: colors.teal[600], fontSize: 13, fontWeight: '700' },
  title: { color: colors.navy[900], fontSize: 20, fontWeight: '700' },
  meta: { color: colors.text.secondary, fontSize: 14 },
  option: {
    borderWidth: 1,
    borderColor: colors.surface.border,
    borderRadius: radius.sm,
    padding: spacing.sm,
  },
  optionSelected: {
    borderColor: colors.teal[600],
    backgroundColor: colors.teal[100],
  },
  optionText: { color: colors.navy[900], fontSize: 14 },
  row: { flexDirection: 'row', gap: spacing.sm },
  primaryBtn: {
    backgroundColor: colors.navy[900],
    borderRadius: radius.sm,
    paddingVertical: spacing.sm,
    paddingHorizontal: spacing.md,
    alignItems: 'center',
  },
  primaryText: { color: colors.text.inverse, fontWeight: '600' },
  secondaryBtn: {
    borderWidth: 1,
    borderColor: colors.surface.border,
    borderRadius: radius.sm,
    paddingVertical: spacing.sm,
    paddingHorizontal: spacing.md,
    alignItems: 'center',
  },
  secondaryText: { color: colors.navy[900], fontWeight: '600' },
  error: { color: colors.status.danger, fontSize: 13 },
});
