import { useCallback, useEffect, useRef, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { useRouter } from 'expo-router';
import {
  Button,
  Card,
  ErrorState,
  Icon,
  InlineAlert,
  LoadingState,
  Pill,
  Screen,
  StitchText,
} from '../src/components/stitch';
import type { OnboardingStateDto } from '@creditcompass/contracts';
import { getApiErrorMessage, useMobileApiClient } from '../src/lib/api';
import { useAuth } from '../src/lib/auth-context';
import { markFingerprintOfferEligible } from '../src/lib/biometric';
import { getUserDisplayName } from '../src/lib/stitch-format';
import { createThemedStyles, stitchColors, stitchLayout } from '../src/theme/stitch';

const GOAL_LABELS: Record<string, string> = {
  understand_scores: 'Understand my credit score',
  improve_credit_health: 'Improve payment habits',
  track_score_changes: 'Reduce credit utilisation',
  learn_responsible_usage: 'Build credit history',
  understand_credit_reports: 'Review report inaccuracies',
  explore_education: 'Explore credit education',
};

/** Stitch 09 Onboarding Completion. */
export default function OnboardingCompleteScreen() {
  const router = useRouter();
  const { session, user } = useAuth();
  const client = useMobileApiClient();
  const [state, setState] = useState<OnboardingStateDto | null>(null);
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
      const loaded = await client.getOnboarding();
      if (seq !== loadSeq.current) return;
      setState(loaded);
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

  async function finish() {
    if (saving) return;
    setError(null);
    setSaving(true);
    try {
      await client.completeOnboarding();
      await markFingerprintOfferEligible();
      router.replace('/dashboard');
    } catch (err) {
      setError(getApiErrorMessage(err, 'Unable to complete onboarding.'));
    } finally {
      setSaving(false);
    }
  }

  const firstName = getUserDisplayName(user, 'there');

  return (
    <Screen
      background={stitchColors.lightSurface}
      footer={
        <View style={styles.footer}>
          {error ? <InlineAlert message={error} tone="danger" /> : null}
          <Button
            label={saving ? 'Finishing…' : 'Start using CreditCompass'}
            iconRight="arrow_forward"
            size="lg"
            loading={saving}
            disabled={loading}
            onPress={() => void finish()}
          />
        </View>
      }
    >
      {loading ? (
        <LoadingState label="Preparing your workspace…" />
      ) : !state && error ? (
        <ErrorState kind="generic" message={error} actionLabel="Try again" onAction={() => void load()} />
      ) : (
        <>
          <View style={styles.hero}>
            <View style={styles.successRing}>
              <View style={styles.successInner}>
                <Icon name="check" size={34} color={stitchColors.success} />
              </View>
            </View>
            <View style={styles.heading}>
              <StitchText variant="headlineLg" align="center" accessibilityRole="header">
                You’re all set, {firstName}!
              </StitchText>
              <StitchText variant="bodyMd" color={stitchColors.lightOnSurfaceVariant} align="center">
                Your CreditCompass workspace is ready with illustrative sample data to help you explore your goals.
              </StitchText>
            </View>
          </View>

          <Card style={styles.summaryCard}>
            <View style={styles.cardHeader}>
              <StitchText variant="titleMd">Selected financial goals</StitchText>
              <Pill label={`${state?.goals.length ?? 0} selected`} tone="accent" />
            </View>
            {(state?.goals ?? []).length === 0 ? (
              <StitchText variant="bodySm" color={stitchColors.lightOnSurfaceVariant}>
                Add goals anytime from your profile.
              </StitchText>
            ) : (
              <View style={styles.goalList}>
                {(state?.goals ?? []).map((goal) => (
                  <View key={goal} style={styles.goalRow}>
                    <View style={styles.goalCheck}>
                      <Icon name="check" size={14} color={stitchColors.tealText} />
                    </View>
                    <StitchText variant="bodyMd" style={{ flex: 1 }}>
                      {GOAL_LABELS[goal] ?? goal.replace(/_/g, ' ')}
                    </StitchText>
                  </View>
                ))}
              </View>
            )}
          </Card>

          <Card variant="primary" style={styles.noteCard}>
            <View style={styles.noteRow}>
              <Icon name="info" size={20} color={stitchColors.lightOnPrimary} />
              <StitchText variant="bodySm" color={stitchColors.lightOnPrimary} style={{ flex: 1 }}>
                Scores in CreditCompass are self-entered or clearly labelled illustrative samples. We never fabricate an official credit score.
              </StitchText>
            </View>
          </Card>
        </>
      )}
    </Screen>
  );
}

const styles = createThemedStyles((colors) => StyleSheet.create({
  hero: { alignItems: 'center', gap: 10, paddingVertical: 10 },
  successRing: {
    width: 104, height: 104, borderRadius: 52, backgroundColor: colors.successContainer,
    alignItems: 'center', justifyContent: 'center',
  },
  successInner: {
    width: 76, height: 76, borderRadius: 38, backgroundColor: colors.lightSurface,
    alignItems: 'center', justifyContent: 'center',
  },
  heading: { gap: 6 },
  summaryCard: { gap: 12 },
  cardHeader: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 8 },
  goalList: { gap: 10 },
  goalRow: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  goalCheck: {
    width: 24, height: 24, borderRadius: 12, backgroundColor: colors.accent,
    alignItems: 'center', justifyContent: 'center',
  },
  noteCard: { backgroundColor: colors.lightPrimary },
  noteRow: { flexDirection: 'row', alignItems: 'flex-start', gap: 10 },
  footer: { paddingHorizontal: stitchLayout.pageMargin, paddingTop: 8, paddingBottom: 12, gap: 10 },
}));
