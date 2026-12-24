import { useCallback, useEffect, useRef, useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { useRouter } from 'expo-router';
import {
  Button,
  ErrorState,
  Icon,
  InlineAlert,
  LoadingState,
  Screen,
  StitchText,
} from '../src/components/stitch';
import { getApiErrorMessage, useMobileApiClient } from '../src/lib/api';
import { useAuth } from '../src/lib/auth-context';
import { stitchColors, stitchLayout, stitchRadius } from '../src/theme/stitch';
import type { OnboardingGoalCode } from '@creditcompass/contracts';

const GOALS: Array<{ code: OnboardingGoalCode; label: string; description: string; icon: string }> = [
  { code: 'understand_scores', label: 'Understand my credit score', description: 'Learn what 300–900 means for you', icon: 'credit_score' },
  { code: 'improve_credit_health', label: 'Improve payment habits', description: 'Build steadier everyday habits', icon: 'monitoring' },
  { code: 'track_score_changes', label: 'Reduce credit utilisation', description: 'Watch balances against your limits', icon: 'pie_chart' },
  { code: 'learn_responsible_usage', label: 'Build credit history', description: 'Practice responsible credit use', icon: 'history' },
  { code: 'understand_credit_reports', label: 'Review report inaccuracies', description: 'Spot and log details to check', icon: 'fact_check' },
  { code: 'explore_education', label: 'Explore credit education', description: 'Short guides in plain language', icon: 'menu_book' },
];

/** Stitch 07 Onboarding Financial Goals. */
export default function OnboardingGoalsScreen() {
  const router = useRouter();
  const { session } = useAuth();
  const client = useMobileApiClient();
  const [goals, setGoals] = useState<OnboardingGoalCode[]>([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const loadSeq = useRef(0);

  const load = useCallback(async () => {
    if (!session) {
      setLoading(false);
      return;
    }
    const seq = ++loadSeq.current;
    setLoading(true);
    setError(null);
    try {
      const state = await client.getOnboarding();
      if (seq !== loadSeq.current) return;
      setGoals(state.goals);
    } catch (err) {
      if (seq !== loadSeq.current) return;
      setError(getApiErrorMessage(err, 'Unable to load onboarding.'));
    } finally {
      if (seq === loadSeq.current) setLoading(false);
    }
  }, [client, session]);

  useEffect(() => {
    void load();
  }, [load]);

  function toggleGoal(code: OnboardingGoalCode) {
    setError(null);
    setGoals((prev) => (prev.includes(code) ? prev.filter((g) => g !== code) : [...prev, code]));
  }

  async function saveGoals() {
    if (goals.length === 0) {
      setError('Select at least one goal.');
      return;
    }
    if (saving) return;
    setError(null);
    setSaving(true);
    try {
      await client.saveOnboardingGoals(goals);
      router.push('/onboarding-profile');
    } catch (err) {
      setError(getApiErrorMessage(err, 'Unable to save goals.'));
    } finally {
      setSaving(false);
    }
  }

  return (
    <Screen background={stitchColors.lightSurface} padded={false} footer={
      <View style={styles.footer}>
        {error ? <InlineAlert message={error} tone="danger" /> : null}
        <Button
          label={saving ? 'Saving…' : 'Continue'}
          iconRight="arrow_forward"
          size="lg"
          loading={saving}
          disabled={loading}
          onPress={() => void saveGoals()}
        />
      </View>
    }>
      <View style={styles.top}>
        <Pressable onPress={() => router.back()} accessibilityRole="button" accessibilityLabel="Go back" style={styles.backBtn}>
          <Icon name="arrow_back" size={20} />
        </Pressable>
        <View style={styles.progressRow}>
          <View style={[styles.dot, styles.dotActive]} />
          <View style={[styles.dotWide, styles.dotActive]} />
          <View style={styles.dot} />
          <View style={styles.dot} />
        </View>
        <View style={styles.backPlaceholder} />
      </View>

      <View style={styles.content}>
        <View style={styles.heading}>
          <StitchText variant="headlineLg" accessibilityRole="header">
            What are your main goals?
          </StitchText>
          <StitchText variant="bodyMd" color={stitchColors.lightOnSurfaceVariant}>
            Select all that apply so we can personalise your CreditCompass feed.
          </StitchText>
        </View>

        {loading ? (
          <LoadingState label="Loading your goals…" rows={3} />
        ) : (
          <View style={styles.list} accessibilityRole="list">
            {GOALS.map((goal) => {
              const selected = goals.includes(goal.code);
              return (
                <Pressable
                  key={goal.code}
                  style={[styles.option, selected && styles.optionSelected]}
                  onPress={() => toggleGoal(goal.code)}
                  accessibilityRole="checkbox"
                  accessibilityLabel={`${goal.label}. ${goal.description}`}
                  accessibilityState={{ checked: selected }}
                >
                  <View style={[styles.optionIcon, selected && styles.optionIconSelected]}>
                    <Icon name={goal.icon} size={20} color={selected ? stitchColors.onAccent : stitchColors.lightOnSurfaceVariant} />
                  </View>
                  <View style={styles.optionText}>
                    <StitchText variant="titleMd" color={selected ? stitchColors.onAccent : stitchColors.lightOnSurface}>
                      {goal.label}
                    </StitchText>
                    <StitchText variant="bodySm" color={selected ? stitchColors.onAccent : stitchColors.lightOnSurfaceVariant}>
                      {goal.description}
                    </StitchText>
                  </View>
                  <View style={[styles.checkbox, selected && styles.checkboxSelected]}>
                    {selected ? <Icon name="check" size={16} color={stitchColors.lightOnPrimary} /> : null}
                  </View>
                </Pressable>
              );
            })}
          </View>
        )}
        {!loading && error && goals.length === 0 ? (
          <ErrorState inline kind="generic" title="Could not load goals" message={error} actionLabel="Try again" onAction={() => void load()} />
        ) : null}
      </View>
    </Screen>
  );
}

const styles = StyleSheet.create({
  top: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: stitchLayout.pageMargin, paddingTop: 8 },
  backBtn: {
    width: 44, height: 44, borderRadius: 22, borderWidth: 1, borderColor: stitchColors.lightOutlineVariant,
    backgroundColor: stitchColors.lightSurface, alignItems: 'center', justifyContent: 'center',
  },
  backPlaceholder: { width: 44, height: 44 },
  progressRow: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  dot: { width: 8, height: 6, borderRadius: 3, backgroundColor: stitchColors.lightOutlineVariant },
  dotWide: { width: 24, height: 6, borderRadius: 3, backgroundColor: stitchColors.lightOutlineVariant },
  dotActive: { backgroundColor: stitchColors.secondary },
  content: { paddingHorizontal: stitchLayout.pageMargin, paddingVertical: 10, gap: 10 },
  heading: { gap: 6 },
  list: { gap: 10 },
  option: {
    flexDirection: 'row', alignItems: 'center', gap: 10, padding: 10, minHeight: 56,
    borderRadius: stitchRadius.md, borderWidth: 1, borderColor: stitchColors.lightOutlineVariant,
    backgroundColor: stitchColors.lightSurface,
  },
  optionSelected: { borderColor: stitchColors.secondary, backgroundColor: stitchColors.accent },
  optionIcon: {
    width: 40, height: 40, borderRadius: 12, backgroundColor: stitchColors.lightSurfaceVariant,
    alignItems: 'center', justifyContent: 'center',
  },
  optionIconSelected: { backgroundColor: 'rgba(255,255,255,0.55)' },
  optionText: { flex: 1, gap: 2 },
  checkbox: {
    width: 24, height: 24, borderRadius: 7, borderWidth: 2, borderColor: stitchColors.lightOutlineVariant,
    alignItems: 'center', justifyContent: 'center',
  },
  checkboxSelected: { backgroundColor: stitchColors.lightPrimary, borderColor: stitchColors.lightPrimary },
  footer: { paddingHorizontal: stitchLayout.pageMargin, paddingTop: 8, paddingBottom: 10, gap: 8, backgroundColor: stitchColors.lightSurface },
});
