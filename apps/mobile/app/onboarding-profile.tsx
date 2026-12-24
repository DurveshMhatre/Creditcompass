import { useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { useRouter } from 'expo-router';
import type { CreditSituation } from '@creditcompass/contracts';
import {
  Button,
  Icon,
  InlineAlert,
  Screen,
  StitchText,
} from '../src/components/stitch';
import { getApiErrorMessage, useMobileApiClient } from '../src/lib/api';
import { stitchColors, stitchLayout, stitchRadius } from '../src/theme/stitch';

type YesNo = 'yes' | 'no' | null;
type ScoreAccess = 'yes' | 'no' | 'not_sure' | null;

const SITUATION_BY_ACCESS: Record<Exclude<ScoreAccess, null>, CreditSituation> = {
  yes: 'know_score',
  no: 'never_checked',
  not_sure: 'add_later',
};

/** Stitch 08 Onboarding Credit Profile (no sensitive account numbers or SSN). */
export default function OnboardingProfileScreen() {
  const router = useRouter();
  const client = useMobileApiClient();
  const [hasCard, setHasCard] = useState<YesNo>(null);
  const [hasLoans, setHasLoans] = useState<YesNo>(null);
  const [scoreAccess, setScoreAccess] = useState<ScoreAccess>(null);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function saveSituation(next?: CreditSituation) {
    if (saving) return;
    const value = next ?? (scoreAccess ? SITUATION_BY_ACCESS[scoreAccess] : null);
    if (!value) {
      setError('Answer the last question so we can personalise your starting point.');
      return;
    }
    setError(null);
    setSaving(true);
    try {
      await client.saveOnboardingSituation(value);
      router.push('/onboarding-complete');
    } catch (err) {
      setError(getApiErrorMessage(err, 'Unable to save selection.'));
    } finally {
      setSaving(false);
    }
  }

  return (
    <Screen
      background={stitchColors.lightSurface}
      padded={false}
      footer={
        <View style={styles.footer}>
          {error ? <InlineAlert message={error} tone="danger" /> : null}
          <Button
            label={saving ? 'Saving…' : 'Continue'}
            iconRight="arrow_forward"
            size="lg"
            loading={saving}
            onPress={() => void saveSituation()}
          />
        </View>
      }
    >
      <View style={styles.top}>
        <Pressable onPress={() => router.back()} accessibilityRole="button" accessibilityLabel="Go back" style={styles.backBtn}>
          <Icon name="arrow_back" size={20} />
        </Pressable>
        <View style={styles.progressRow}>
          <View style={[styles.dot, styles.dotActive]} />
          <View style={[styles.dot, styles.dotActive]} />
          <View style={[styles.dotWide, styles.dotActive]} />
          <View style={styles.dot} />
        </View>
        <View style={styles.backPlaceholder} />
      </View>

      <View style={styles.content}>
        <View style={styles.heading}>
          <StitchText variant="headlineLg" accessibilityRole="header">
            Tell us a bit about your credit
          </StitchText>
          <StitchText variant="bodyMd" color={stitchColors.lightOnSurfaceVariant}>
            Just three quick questions — no account numbers or SSN required.
          </StitchText>
        </View>

        <QuestionCard title="Do you have a credit card?">
          <View style={styles.twoCol}>
            <ChoiceButton label="Yes" selected={hasCard === 'yes'} onPress={() => setHasCard('yes')} />
            <ChoiceButton label="No" selected={hasCard === 'no'} onPress={() => setHasCard('no')} />
          </View>
        </QuestionCard>

        <QuestionCard title="Do you have existing loans?">
          <View style={styles.twoCol}>
            <ChoiceButton label="Yes" selected={hasLoans === 'yes'} onPress={() => setHasLoans('yes')} />
            <ChoiceButton label="No" selected={hasLoans === 'no'} onPress={() => setHasLoans('no')} />
          </View>
        </QuestionCard>

        <QuestionCard title="Do you have access to your credit report?">
          <View style={styles.threeCol}>
            <ChoiceButton label="Yes" selected={scoreAccess === 'yes'} onPress={() => setScoreAccess('yes')} />
            <ChoiceButton label="No" selected={scoreAccess === 'no'} onPress={() => setScoreAccess('no')} />
            <ChoiceButton label="Not sure" selected={scoreAccess === 'not_sure'} onPress={() => setScoreAccess('not_sure')} />
          </View>
        </QuestionCard>

        <StitchText variant="bodySm" color={stitchColors.lightOnSurfaceVariant}>
          Your first two answers stay on this screen only and are not sent to our servers. CreditCompass never pulls an official score here.
        </StitchText>
      </View>
    </Screen>
  );
}

function QuestionCard({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <View style={styles.questionCard}>
      <StitchText variant="titleMd">{title}</StitchText>
      {children}
    </View>
  );
}

function ChoiceButton({ label, selected, onPress }: { label: string; selected: boolean; onPress: () => void }) {
  return (
    <Pressable
      onPress={onPress}
      style={[styles.choice, selected && styles.choiceSelected]}
      accessibilityRole="radio"
      accessibilityLabel={label}
      accessibilityState={{ checked: selected }}
    >
      <StitchText variant="labelMd" color={selected ? stitchColors.onAccent : stitchColors.lightOnSurface}>
        {label}
      </StitchText>
    </Pressable>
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
  content: { paddingHorizontal: stitchLayout.pageMargin, paddingVertical: 10, gap: 8 },
  heading: { gap: 6 },
  questionCard: {
    borderRadius: stitchRadius.lg, borderWidth: 1, borderColor: stitchColors.lightOutlineVariant,
    backgroundColor: stitchColors.lightSurfaceVariant, padding: 12, gap: 8,
  },
  twoCol: { flexDirection: 'row', gap: 8 },
  threeCol: { flexDirection: 'row', gap: 8 },
  choice: {
    flex: 1, minHeight: 44, paddingHorizontal: 10, borderRadius: stitchRadius.sm,
    borderWidth: 1, borderColor: stitchColors.lightOutlineVariant, backgroundColor: stitchColors.lightSurface,
    alignItems: 'center', justifyContent: 'center',
  },
  choiceSelected: { borderWidth: 2, borderColor: stitchColors.secondary, backgroundColor: stitchColors.accent },
  footer: { paddingHorizontal: stitchLayout.pageMargin, paddingTop: 8, paddingBottom: 10, gap: 8, backgroundColor: stitchColors.lightSurface },
});
