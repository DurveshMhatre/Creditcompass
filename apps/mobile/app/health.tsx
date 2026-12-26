import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  KeyboardAvoidingView,
  Modal,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  View,
} from 'react-native';
import { Link, useRouter } from 'expo-router';
import type { CreditHealthSummaryDto, CreditScoreEntryDto } from '@creditcompass/contracts';
import {
  Button,
  Card,
  EmptyState,
  ErrorState,
  Header,
  Icon,
  InlineAlert,
  LoadingState,
  Pill,
  ProgressBar,
  ScoreGauge,
  Screen,
  StitchText,
  TextField,
  type PillTone,
} from '../src/components/stitch';
import { getApiErrorMessage, useMobileApiClient } from '../src/lib/api';
import { useAuth } from '../src/lib/auth-context';
import { SCORE_RANGE, formatIndianDate } from '@creditcompass/domain';
import { createThemedStyles, stitchColors, stitchLayout, stitchRadius } from '../src/theme/stitch';

const DATE_PATTERN = /^\d{4}-\d{2}-\d{2}$/;

function todayDateInput(): string {
  return new Date().toISOString().slice(0, 10);
}

function dateInputToIso(value: string): string | null {
  const trimmed = value.trim();
  if (!DATE_PATTERN.test(trimmed)) return null;
  const parsed = new Date(`${trimmed}T00:00:00.000Z`);
  if (Number.isNaN(parsed.getTime())) return null;
  return parsed.toISOString();
}

function scoreInputToNumber(value: string): number | null {
  const num = Number(value.trim());
  if (!Number.isInteger(num) || num < SCORE_RANGE.min || num > SCORE_RANGE.max) return null;
  return num;
}

const CARD_PAYMENT_LABELS: Record<string, string> = {
  always: 'Always in full',
  mostly: 'Mostly in full',
  minimum_only: 'Minimum only',
  not_applicable: 'Not applicable',
};

const EMI_LABELS: Record<string, string> = {
  always: 'Always on time',
  mostly: 'Mostly on time',
  sometimes: 'Sometimes late',
  missed_recently: 'Missed recently',
  not_applicable: 'Not applicable',
};

const UTILISATION_LABELS: Record<string, string> = {
  under_10: 'Under 10%',
  '10_to_30': '10–30%',
  '30_to_50': '30–50%',
  over_50: 'Over 50%',
  unknown: 'Unsure',
  not_applicable: 'Not applicable',
};

const OVERDUE_LABELS: Record<string, string> = {
  no: 'None',
  past_resolved: 'Past (resolved)',
  yes_currently: 'Currently overdue',
  unsure: 'Unsure',
};

const APPLICATIONS_LABELS: Record<string, string> = {
  none: 'None',
  one_to_two: '1–2',
  three_plus: '3+',
  unsure: 'Unsure',
};

const GOAL_LABELS: Record<string, string> = {
  lower_utilisation: 'Lower utilisation',
  stay_on_time: 'Stay on time',
  build_from_scratch: 'Build from scratch',
  prepare_for_loan: 'Prepare for a loan',
  review_errors: 'Review report errors',
  general_education: 'Learn the basics',
};

function statusLabel(status: string): string {
  switch (status) {
    case 'strong':
      return 'Strong';
    case 'moderate':
      return 'Moderate';
    case 'attention':
      return 'Attention';
    default:
      return 'Pending';
  }
}

function statusTone(status: string): PillTone {
  switch (status) {
    case 'strong':
      return 'success';
    case 'moderate':
      return 'accent';
    case 'attention':
      return 'warning';
    default:
      return 'neutral';
  }
}

function bandTone(band: string): PillTone {
  switch (band) {
    case 'strong_habits':
      return 'success';
    case 'steady_progress':
      return 'accent';
    case 'needs_attention':
      return 'warning';
    default:
      return 'neutral';
  }
}

function impactLabel(impact: string): string {
  return impact === 'high' ? 'High impact' : impact === 'medium' ? 'Medium impact' : 'Low impact';
}

function factorProgress(factor: CreditHealthSummaryDto['factors'][number]): number {
  if (typeof factor.utilisationPercent === 'number' && Number.isFinite(factor.utilisationPercent)) {
    return Math.max(0, Math.min(1, factor.utilisationPercent / 100));
  }
  switch (factor.status) {
    case 'strong':
      return 1;
    case 'moderate':
      return 0.66;
    case 'attention':
      return 0.34;
    default:
      return 0;
  }
}

function scoreSourceCopy(source: string | null): string {
  if (!source) return 'Illustrative — not an official credit score.';
  const key = source.toLowerCase();
  if (key === 'bureau_provided') return 'Tracked entry — educational tracking only, not a credit repair claim.';
  if (key === 'user_provided') return 'Self-reported / illustrative — not an official credit score.';
  if (key === 'illustrative' || key === 'sample') return 'Illustrative — not an official credit score.';
  return `Source: ${source} · illustrative only — not an official credit score.`;
}

function DataPoint({ label, value }: { label: string; value: string }) {
  return (
    <View style={styles.dataPoint}>
      <StitchText variant="bodySm" color={stitchColors.lightOnSurfaceVariant}>
        {label}
      </StitchText>
      <StitchText variant="labelMd">{value}</StitchText>
    </View>
  );
}

export default function CreditHealthScreen() {
  const router = useRouter();
  const { session } = useAuth();
  const client = useMobileApiClient();
  const [summary, setSummary] = useState<CreditHealthSummaryDto | null>(null);
  const [scoreEntries, setScoreEntries] = useState<CreditScoreEntryDto[] | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [openKeys, setOpenKeys] = useState<Record<string, boolean>>({});
  const [scoreDialogOpen, setScoreDialogOpen] = useState(false);
  const [dialogScore, setDialogScore] = useState('');
  const [dialogProvider, setDialogProvider] = useState('Self-reported');
  const [dialogDate, setDialogDate] = useState(todayDateInput);
  const [dialogNote, setDialogNote] = useState('');
  const [dialogError, setDialogError] = useState<string | null>(null);
  const [dialogSaving, setDialogSaving] = useState(false);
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
      const [healthResult, scoresResult] = await Promise.allSettled([
        client.getCreditHealth(),
        client.listCreditScores(),
      ]);
      if (seq !== loadSeq.current) return;
      if (healthResult.status === 'fulfilled') {
        setSummary(healthResult.value);
      } else {
        setError(
          getApiErrorMessage(healthResult.reason, 'Unable to load credit health.'),
        );
      }
      if (scoresResult.status === 'fulfilled') {
        setScoreEntries(scoresResult.value);
      }
    } finally {
      if (seq === loadSeq.current) setLoading(false);
    }
  }, [client, session]);

  useEffect(() => {
    void load();
  }, [load]);

  const latestEntry = useMemo(() => {
    if (!scoreEntries || scoreEntries.length === 0) return null;
    return [...scoreEntries].sort(
      (a, b) => new Date(b.recordedAt).getTime() - new Date(a.recordedAt).getTime(),
    )[0];
  }, [scoreEntries]);

  const openScoreDialog = () => {
    setDialogError(null);
    setDialogScore(latestEntry ? String(latestEntry.score) : '');
    setDialogProvider(latestEntry?.provider ?? 'Self-reported');
    setDialogDate(latestEntry ? latestEntry.recordedAt.slice(0, 10) : todayDateInput());
    setDialogNote(latestEntry?.note ?? '');
    setScoreDialogOpen(true);
  };

  const closeScoreDialog = () => {
    if (dialogSaving) return;
    setScoreDialogOpen(false);
    setDialogError(null);
  };

  async function handleSaveScore() {
    setDialogError(null);
    const num = scoreInputToNumber(dialogScore);
    if (num === null) {
      setDialogError(`Score must be an integer between ${SCORE_RANGE.min} and ${SCORE_RANGE.max}.`);
      return;
    }
    const recordedAt = dateInputToIso(dialogDate);
    if (!recordedAt) {
      setDialogError('Enter a valid score date as YYYY-MM-DD.');
      return;
    }
    const provider = dialogProvider.trim();
    if (!provider) {
      setDialogError('Enter a provider or source label.');
      return;
    }
    setDialogSaving(true);
    try {
      if (latestEntry) {
        await client.updateCreditScore(latestEntry.id, {
          score: num,
          provider,
          recordedAt,
          note: dialogNote.trim() ? dialogNote.trim() : null,
          expectedVersion: latestEntry.version,
        });
      } else {
        await client.createCreditScore({
          score: num,
          provider,
          recordedAt,
          note: dialogNote.trim() || undefined,
        });
      }
      setScoreDialogOpen(false);
      await load();
    } catch (err) {
      setDialogError(
        getApiErrorMessage(
          err,
          latestEntry ? 'Unable to update score.' : 'Unable to save score.',
        ),
      );
    } finally {
      setDialogSaving(false);
    }
  }

  const toggleFactor = (key: string, defaultOpen: boolean) => {
    setOpenKeys((prev) => ({ ...prev, [key]: !(prev[key] ?? defaultOpen) }));
  };

  return (
    <Screen
      padded={false}
      bottomTab="health"
      contentStyle={styles.screenContent}
      refreshing={loading && summary !== null}
      onRefresh={() => void load()}
    >
      <Header
        title="Credit Health"
        showBack={false}
        right={
          <Link href="/score-simulator" asChild>
            <Pressable
              style={styles.headerChip}
              accessibilityRole="link"
              accessibilityLabel="Open Score Simulator"
              hitSlop={6}
            >
              <StitchText variant="labelSm" color={stitchColors.tealText}>
                Simulator
              </StitchText>
            </Pressable>
          </Link>
        }
      />

      <View style={styles.body}>
        {error && summary ? (
          <InlineAlert message={error} tone="danger" actionLabel="Retry" onAction={() => void load()} />
        ) : null}

        {loading && !summary ? <LoadingState label="Loading credit health…" rows={3} /> : null}

        {!loading && !summary && error ? (
          <ErrorState
            kind="generic"
            title="Unable to load credit health"
            message={error}
            actionLabel="Try again"
            onAction={() => void load()}
          />
        ) : null}

        {!loading && !summary && !error ? (
          <EmptyState
            icon="person"
            title="Sign in to view Credit Health"
            description="Sign in to view your Credit Health breakdown."
          />
        ) : null}

        {summary ? (
          <>
            <Card style={styles.heroCard}>
              <Pill label="Illustrative score" tone="neutral" />
              <View style={styles.gaugeWrap}>
                <ScoreGauge
                  score={summary.latestScore}
                  height={124}
                  color={stitchColors.secondary}
                />
                <View style={styles.gaugeOverlay} pointerEvents="none">
                  {summary.latestScore !== null ? (
                    <StitchText variant="displayLgMobile" tabular color={stitchColors.lightPrimary}>
                      {summary.latestScore}
                    </StitchText>
                  ) : (
                    <StitchText variant="headlineSm" color={stitchColors.lightPrimary}>
                      No score yet
                    </StitchText>
                  )}
                  <StitchText variant="bodySm" color={stitchColors.lightOnSurfaceVariant}>
                    Scale 300–900
                  </StitchText>
                </View>
              </View>

              <View style={styles.heroBandRow}>
                <Pill label={summary.overallLabel} tone={bandTone(summary.overallBand)} />
                <StitchText variant="bodySm" color={stitchColors.tealText} numberOfLines={1}>
                  {summary.dataSourceSummary}
                </StitchText>
              </View>

              <StitchText variant="bodyMd" color={stitchColors.lightOnSurfaceVariant} align="center">
                {summary.overallSummary}
              </StitchText>

              {summary.latestScore !== null ? (
                <StitchText variant="bodySm" color={stitchColors.lightOnSurfaceVariant} align="center">
                  {scoreSourceCopy(summary.latestScoreSource)}
                </StitchText>
              ) : (
                <StitchText variant="bodySm" color={stitchColors.lightOnSurfaceVariant} align="center">
                  Add a self-reported score to see an illustrative gauge. Not an official credit score.
                </StitchText>
              )}

              <StitchText variant="bodySm" color={stitchColors.lightOnSurfaceVariant} align="center">
                Rules {summary.rulesVersion}
              </StitchText>

              <Button
                label={summary.latestScore !== null ? 'Update credit score' : 'Add credit score'}
                accessibilityLabel={
                  summary.latestScore !== null
                    ? 'Update credit score in a dialog'
                    : 'Add credit score in a dialog'
                }
                icon={summary.latestScore !== null ? 'edit' : 'add'}
                onPress={openScoreDialog}
              />

              <View style={styles.actionRow}>
                <Button
                  label={summary.assessment ? 'Retake Check' : 'Start Check'}
                  accessibilityLabel={
                    summary.assessment ? 'Retake self-assessment' : 'Start self-assessment'
                  }
                  icon="fact_check"
                  onPress={() => router.push('/health-assessment')}
                  style={styles.halfBtn}
                  fullWidth={false}
                />
                <Button
                  label={`Tips (${summary.recommendationsCount})`}
                  accessibilityLabel={`View recommendations, ${summary.recommendationsCount} available`}
                  variant="secondary"
                  icon="insights"
                  onPress={() => router.push('/recommendations')}
                  style={styles.halfBtn}
                  fullWidth={false}
                />
              </View>
              <View style={styles.actionRow}>
                <Button
                  label="View score history"
                  accessibilityLabel="View score history"
                  variant="secondary"
                  icon="show_chart"
                  onPress={() => router.push('/scores')}
                  style={styles.halfBtn}
                  fullWidth={false}
                />
                <Button
                  label="Score simulator"
                  accessibilityLabel="Open Score Simulator"
                  variant="secondary"
                  icon="tune"
                  onPress={() => router.push('/score-simulator')}
                  style={styles.halfBtn}
                  fullWidth={false}
                />
              </View>
            </Card>

            {summary.assessment ? (
              <Card style={styles.sectionCard}>
                <View style={styles.sectionHeading}>
                  <StitchText variant="headlineSm" accessibilityRole="header">
                    Self-assessment summary
                  </StitchText>
                  <StitchText variant="bodySm" color={stitchColors.lightOnSurfaceVariant}>
                    Last saved {formatIndianDate(summary.assessment.updatedAt)}
                  </StitchText>
                </View>
                <View style={styles.dataGrid}>
                  <DataPoint
                    label="Credit cards"
                    value={summary.assessment.usesCreditCards ? 'Yes' : 'No'}
                  />
                  <DataPoint
                    label="Active loans"
                    value={summary.assessment.hasActiveLoans ? 'Yes' : 'No'}
                  />
                  <DataPoint
                    label="Card payment habit"
                    value={
                      summary.assessment.usesCreditCards
                        ? CARD_PAYMENT_LABELS[summary.assessment.paysCardInFull] ?? summary.assessment.paysCardInFull
                        : 'Not applicable'
                    }
                  />
                  <DataPoint
                    label="Approx. utilisation"
                    value={
                      UTILISATION_LABELS[summary.assessment.approxUtilisationBand] ??
                      summary.assessment.approxUtilisationBand
                    }
                  />
                  <DataPoint
                    label="EMI timing"
                    value={
                      summary.assessment.hasActiveLoans
                        ? EMI_LABELS[summary.assessment.paysEmisOnTime] ?? summary.assessment.paysEmisOnTime
                        : 'Not applicable'
                    }
                  />
                  <DataPoint
                    label="Overdue payments"
                    value={
                      OVERDUE_LABELS[summary.assessment.hasOverduePayments] ??
                      summary.assessment.hasOverduePayments
                    }
                  />
                  <DataPoint
                    label="Recent applications"
                    value={
                      APPLICATIONS_LABELS[summary.assessment.recentCreditApplications] ??
                      summary.assessment.recentCreditApplications
                    }
                  />
                  <DataPoint
                    label="Primary goal"
                    value={GOAL_LABELS[summary.assessment.primaryGoal] ?? summary.assessment.primaryGoal}
                  />
                </View>
                <StitchText variant="bodySm" color={stitchColors.lightOnSurfaceVariant}>
                  Self-reported check — illustrative guidance only, not an official credit score.
                </StitchText>
              </Card>
            ) : (
              <Card style={styles.sectionCard}>
                <StitchText variant="headlineSm" accessibilityRole="header">
                  No self-assessment yet
                </StitchText>
                <StitchText variant="bodyMd" color={stitchColors.lightOnSurfaceVariant}>
                  Answer a short habit check — no card numbers, CVVs, or bank logins required — to
                  unlock factor-by-factor educational guidance.
                </StitchText>
                <Button
                  label="Start self-assessment"
                  accessibilityLabel="Start self-assessment"
                  icon="fact_check"
                  onPress={() => router.push('/health-assessment')}
                />
              </Card>
            )}

            {summary.attentionItems.length > 0 ? (
              <Card style={styles.sectionCard}>
                <StitchText variant="headlineSm" accessibilityRole="header">
                  Attention items
                </StitchText>
                <View style={styles.attentionList}>
                  {summary.attentionItems.map((item, index) => (
                    <View key={`${index}-${item}`} style={styles.attentionRow}>
                      <View style={styles.attentionIcon}>
                        <Icon name="priority_high" size={16} color={stitchColors.onWarningContainer} />
                      </View>
                      <StitchText
                        variant="bodySm"
                        color={stitchColors.lightOnSurfaceVariant}
                        style={styles.flexText}
                      >
                        {item}
                      </StitchText>
                    </View>
                  ))}
                </View>
              </Card>
            ) : null}

            <View style={styles.factorsSection}>
              <StitchText variant="headlineSm" accessibilityRole="header">
                Score factors
              </StitchText>
              {summary.factors.map((factor, index) => {
                const defaultOpen = index === 0;
                const isOpen = openKeys[factor.key] ?? defaultOpen;
                const tone = statusTone(factor.status);
                const barColor =
                  factor.status === 'attention'
                    ? stitchColors.warning
                    : factor.status === 'strong'
                      ? stitchColors.success
                      : stitchColors.secondary;
                return (
                  <Card key={factor.key} style={styles.factorCard}>
                    <Pressable
                      onPress={() => toggleFactor(factor.key, defaultOpen)}
                      style={styles.factorHeader}
                      accessibilityRole="button"
                      accessibilityLabel={`${factor.title}, ${factor.headlineValue}. ${isOpen ? 'Collapse' : 'Expand'} details`}
                      accessibilityState={{ expanded: isOpen }}
                    >
                      <View style={styles.factorTitleWrap}>
                        <StitchText variant="titleMd">{factor.title}</StitchText>
                        <StitchText variant="bodySm" color={stitchColors.lightOnSurfaceVariant}>
                          {impactLabel(factor.impact)} · {factor.headlineValue}
                        </StitchText>
                      </View>
                      <View style={styles.factorRight}>
                        <Pill label={statusLabel(factor.status)} tone={tone} />
                        <Icon
                          name="expand_more"
                          size={20}
                          color={stitchColors.lightOnSurfaceVariant}
                          style={isOpen ? styles.chevronOpen : undefined}
                        />
                      </View>
                    </Pressable>
                    <ProgressBar
                      progress={factorProgress(factor)}
                      color={barColor}
                      height={8}
                      accessibilityLabel={`${factor.title} status: ${statusLabel(factor.status)}`}
                    />
                    {isOpen ? (
                      <View style={styles.factorBody}>
                        {typeof factor.utilisationPercent === 'number' ? (
                          <StitchText variant="bodySm" color={stitchColors.tealText} tabular>
                            Tracked utilisation: {factor.utilisationPercent.toFixed(1)}%
                          </StitchText>
                        ) : null}
                        <StitchText variant="bodyMd" color={stitchColors.lightOnSurfaceVariant}>
                          {factor.summary}
                        </StitchText>
                      </View>
                    ) : null}
                  </Card>
                );
              })}
            </View>

            <StitchText
              variant="bodySm"
              color={stitchColors.lightOnSurfaceVariant}
              style={styles.disclaimer}
            >
              {summary.disclaimer}
            </StitchText>
            <StitchText
              variant="bodySm"
              color={stitchColors.lightOnSurfaceVariant}
              style={styles.disclaimer}
            >
              CreditCompass is an educational tool and does not access credit reports. Scores and bands shown here
              are illustrative or self-reported unless explicitly labelled as a tracked entry.
            </StitchText>
          </>
        ) : null}
      </View>

      <Modal
        visible={scoreDialogOpen}
        transparent
        animationType="fade"
        statusBarTranslucent
        onRequestClose={closeScoreDialog}
      >
        <KeyboardAvoidingView
          style={styles.modalBackdrop}
          behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
        >
          <Pressable
            style={StyleSheet.absoluteFill}
            onPress={closeScoreDialog}
            accessibilityLabel="Close score dialog"
          />
          <View style={styles.modalCard} accessibilityViewIsModal>
            <View style={styles.modalHeader}>
              <StitchText variant="headlineSm" accessibilityRole="header">
                {latestEntry ? 'Update credit score' : 'Add credit score'}
              </StitchText>
              <Pressable
                onPress={closeScoreDialog}
                style={styles.modalCloseBtn}
                accessibilityRole="button"
                accessibilityLabel="Close score dialog"
                disabled={dialogSaving}
                hitSlop={6}
              >
                <Icon name="close" size={20} color={stitchColors.lightOnSurfaceVariant} />
              </Pressable>
            </View>
            <ScrollView
              keyboardShouldPersistTaps="handled"
              contentContainerStyle={styles.modalContent}
            >
              <StitchText variant="bodySm" color={stitchColors.lightOnSurfaceVariant}>
                {latestEntry
                  ? 'Update your latest score entry. Scores are self-reported unless clearly labelled as a tracked entry and are not an official credit score.'
                  : 'Log a self-reported score you checked elsewhere. CreditCompass does not access credit reports.'}
              </StitchText>
              <TextField
                label={`Score (${SCORE_RANGE.min}–${SCORE_RANGE.max})`}
                placeholder={`${SCORE_RANGE.min}–${SCORE_RANGE.max}`}
                keyboardType="number-pad"
                value={dialogScore}
                onChangeText={setDialogScore}
                accessibilityLabel="Credit score value"
              />
              <TextField
                label="Provider or source"
                placeholder="Self-reported"
                value={dialogProvider}
                onChangeText={setDialogProvider}
                accessibilityLabel="Score provider or source label"
              />
              <TextField
                label="Score date"
                placeholder="YYYY-MM-DD"
                value={dialogDate}
                onChangeText={setDialogDate}
                maxLength={10}
                accessibilityLabel="Score date"
              />
              <TextField
                label="Note (optional)"
                placeholder="e.g. Monthly score check"
                value={dialogNote}
                onChangeText={setDialogNote}
                accessibilityLabel="Score note"
              />
              {dialogError ? <InlineAlert message={dialogError} tone="danger" /> : null}
              <View style={styles.modalActions}>
                <Button
                  label="Cancel"
                  variant="secondary"
                  disabled={dialogSaving}
                  onPress={closeScoreDialog}
                  style={styles.halfBtn}
                  fullWidth={false}
                />
                <Button
                  label={
                    dialogSaving
                      ? 'Saving…'
                      : latestEntry
                        ? 'Update credit score'
                        : 'Add credit score'
                  }
                  loading={dialogSaving}
                  disabled={dialogSaving}
                  onPress={() => void handleSaveScore()}
                  style={styles.halfBtn}
                  fullWidth={false}
                />
              </View>
            </ScrollView>
          </View>
        </KeyboardAvoidingView>
      </Modal>
    </Screen>
  );
}

const styles = createThemedStyles((colors) => StyleSheet.create({
  screenContent: { gap: 0 },
  headerChip: {
    minHeight: 44,
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: stitchRadius.full,
    borderWidth: 1,
    borderColor: colors.lightOutlineVariant,
    backgroundColor: colors.lightSurface,
    alignItems: 'center',
    justifyContent: 'center',
  },
  body: {
    paddingTop: 8,
    paddingBottom: 16,
    paddingHorizontal: stitchLayout.pageMargin,
    gap: 16,
  },
  heroCard: { alignItems: 'center', gap: 8, paddingVertical: 14 },
  gaugeWrap: {
    width: '100%',
    maxWidth: 220,
    height: 112,
    alignSelf: 'center',
    position: 'relative',
  },
  gaugeOverlay: {
    position: 'absolute',
    left: 0,
    right: 0,
    bottom: 6,
    alignItems: 'center',
  },
  heroBandRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
  },
  actionRow: { flexDirection: 'row', gap: 10, width: '100%' },
  halfBtn: { flex: 1 },
  sectionCard: { gap: 12 },
  sectionHeading: { gap: 2 },
  dataGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: 10 },
  dataPoint: {
    width: '47%',
    flexGrow: 1,
    borderRadius: stitchRadius.md,
    backgroundColor: colors.lightSurfaceVariant,
    padding: 10,
    gap: 2,
  },
  attentionList: { gap: 8 },
  attentionRow: { flexDirection: 'row', alignItems: 'flex-start', gap: 8 },
  attentionIcon: {
    width: 26,
    height: 26,
    borderRadius: 13,
    backgroundColor: colors.warningContainer,
    alignItems: 'center',
    justifyContent: 'center',
  },
  flexText: { flex: 1, paddingTop: 2 },
  factorsSection: { gap: 12 },
  factorCard: { gap: 10 },
  factorHeader: {
    minHeight: 44,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 12,
  },
  factorTitleWrap: { flex: 1, gap: 2 },
  factorRight: { flexDirection: 'row', alignItems: 'center', gap: 6, flexShrink: 0 },
  chevronOpen: { transform: [{ rotate: '180deg' }] },
  factorBody: { gap: 6, paddingTop: 4, borderTopWidth: 1, borderTopColor: colors.lightOutlineVariant },
  disclaimer: { lineHeight: 17 },
  modalBackdrop: {
    flex: 1,
    backgroundColor: 'rgba(2, 28, 58, 0.55)',
    justifyContent: 'center',
    alignItems: 'center',
    padding: stitchLayout.pageMargin,
  },
  modalCard: {
    width: '100%',
    maxWidth: 430,
    maxHeight: '88%',
    borderRadius: stitchRadius.lg,
    borderWidth: 1,
    borderColor: colors.lightOutlineVariant,
    backgroundColor: colors.lightSurface,
    overflow: 'hidden',
  },
  modalHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 12,
    paddingHorizontal: 16,
    paddingTop: 16,
    paddingBottom: 10,
    borderBottomWidth: 1,
    borderBottomColor: colors.lightOutlineVariant,
  },
  modalCloseBtn: {
    width: 44,
    height: 44,
    borderRadius: stitchRadius.full,
    alignItems: 'center',
    justifyContent: 'center',
  },
  modalContent: { padding: 16, gap: 12 },
  modalActions: { flexDirection: 'row', gap: 10, marginTop: 4 },
}));
