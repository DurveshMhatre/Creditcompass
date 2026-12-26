import { useCallback, useEffect, useRef, useState } from 'react';
import { Alert, StyleSheet, View } from 'react-native';
import type { CreditScoreEntryDto } from '@creditcompass/contracts';
import { SCORE_RANGE, formatIndianDate } from '@creditcompass/domain';
import {
  Button,
  Card,
  EmptyState,
  ErrorState,
  Header,
  InlineAlert,
  LoadingState,
  Pill,
  ProgressBar,
  Screen,
  StitchText,
  TextField,
} from '../src/components/stitch';
import { getApiErrorMessage, useMobileApiClient } from '../src/lib/api';
import { useAuth } from '../src/lib/auth-context';
import { createThemedStyles, stitchColors, stitchLayout } from '../src/theme/stitch';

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

function sourceLabel(item: CreditScoreEntryDto): string {
  if (item.isOfficialBureauScore) return 'Tracked entry';
  if (item.source === 'illustrative') return 'Illustrative · not an official score';
  if (item.source === 'app_calculated') return 'App estimate · not an official score';
  return 'Self-reported · not an official score';
}

export default function ScoresScreen() {
  const { session } = useAuth();
  const client = useMobileApiClient();
  const [items, setItems] = useState<CreditScoreEntryDto[]>([]);
  const [score, setScore] = useState('');
  const [provider, setProvider] = useState('Self-reported');
  const [date, setDate] = useState(todayDateInput);
  const [note, setNote] = useState('');
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editScore, setEditScore] = useState('');
  const [editProvider, setEditProvider] = useState('');
  const [editDate, setEditDate] = useState('');
  const [editNote, setEditNote] = useState('');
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
      const loaded = await client.listCreditScores();
      if (seq !== loadSeq.current) return;
      setItems(loaded);
    } catch (err) {
      if (seq !== loadSeq.current) return;
      setError(getApiErrorMessage(err, 'Unable to load scores.'));
    } finally {
      if (seq === loadSeq.current) setLoading(false);
    }
  }, [client, session]);

  useEffect(() => {
    void load();
  }, [load]);

  async function handleAdd() {
    setError(null);
    const num = scoreInputToNumber(score);
    if (num === null) {
      setError(`Score must be an integer between ${SCORE_RANGE.min} and ${SCORE_RANGE.max}.`);
      return;
    }
    const recordedAt = dateInputToIso(date);
    if (!recordedAt) {
      setError('Enter a valid score date as YYYY-MM-DD.');
      return;
    }
    setSaving(true);
    try {
      await client.createCreditScore({
        score: num,
        provider: provider.trim() || 'Self-reported',
        recordedAt,
        note: note.trim() || undefined,
      });
      setScore('');
      setNote('');
      await load();
    } catch (err) {
      setError(getApiErrorMessage(err, 'Unable to save score.'));
    } finally {
      setSaving(false);
    }
  }

  function startEdit(item: CreditScoreEntryDto) {
    setError(null);
    setEditingId(item.id);
    setEditScore(String(item.score));
    setEditProvider(item.provider);
    setEditDate(item.recordedAt.slice(0, 10));
    setEditNote(item.note ?? '');
  }

  function cancelEdit() {
    setEditingId(null);
    setError(null);
  }

  async function saveEdit(item: CreditScoreEntryDto) {
    setError(null);
    const num = scoreInputToNumber(editScore);
    if (num === null) {
      setError(`Score must be an integer between ${SCORE_RANGE.min} and ${SCORE_RANGE.max}.`);
      return;
    }
    const recordedAt = dateInputToIso(editDate);
    if (!recordedAt) {
      setError('Enter a valid score date as YYYY-MM-DD.');
      return;
    }
    if (!editProvider.trim()) {
      setError('Enter a provider or source label.');
      return;
    }
    setBusyId(item.id);
    try {
      await client.updateCreditScore(item.id, {
        score: num,
        provider: editProvider.trim(),
        recordedAt,
        note: editNote.trim() ? editNote.trim() : null,
        expectedVersion: item.version,
      });
      setEditingId(null);
      await load();
    } catch (err) {
      setError(getApiErrorMessage(err, 'Unable to update score.'));
    } finally {
      setBusyId(null);
    }
  }

  async function deleteScore(item: CreditScoreEntryDto) {
    setBusyId(item.id);
    setError(null);
    try {
      await client.deleteCreditScore(item.id);
      if (editingId === item.id) setEditingId(null);
      await load();
    } catch (err) {
      setError(getApiErrorMessage(err, 'Unable to delete score.'));
    } finally {
      setBusyId(null);
    }
  }

  function confirmDelete(item: CreditScoreEntryDto) {
    Alert.alert('Delete score?', 'Remove this entry from your history?', [
      { text: 'Cancel', style: 'cancel' },
      {
        text: 'Delete',
        style: 'destructive',
        onPress: () => {
          void deleteScore(item);
        },
      },
    ]);
  }

  const sorted = [...items].sort(
    (a, b) => new Date(b.recordedAt).getTime() - new Date(a.recordedAt).getTime(),
  );
  const latest = sorted[0] ?? null;
  const previous = sorted[1] ?? null;
  const delta = latest && previous ? latest.score - previous.score : null;
  const pct = latest
    ? Math.max(
        0,
        Math.min(
          100,
          Math.round(((latest.score - SCORE_RANGE.min) / (SCORE_RANGE.max - SCORE_RANGE.min)) * 100),
        ),
      )
    : 0;

  return (
    <Screen
      bottomTab="health"
      padded={false}
      keyboardAvoiding
      refreshing={loading && items.length > 0}
      onRefresh={() => void load()}
      contentStyle={styles.screenContent}
    >
      <Header title="Credit Score History" showBack={false} />

      <View style={styles.body}>
        {error && items.length > 0 ? (
          <InlineAlert message={error} tone="danger" actionLabel="Retry" onAction={() => void load()} />
        ) : null}

        {!session && !loading ? (
          <EmptyState
            icon="lock"
            title="Sign in to track scores"
            description="Sign in to log and review your self-reported credit score history."
          />
        ) : null}

        {session && loading && items.length === 0 ? (
          <LoadingState label="Loading credit score history…" rows={3} />
        ) : null}

        {session && !loading && items.length === 0 && error ? (
          <ErrorState
            kind="generic"
            title="Unable to load scores"
            message={error}
            actionLabel="Try again"
            onAction={() => void load()}
          />
        ) : null}

        {session && (loading || items.length > 0 || !error) ? (
          <>
            <Card style={styles.heroCard}>
              <Pill label="Illustrative score history" tone="neutral" />
              {latest ? (
                <>
                  <View style={styles.scoreRow}>
                    <View>
                      <StitchText variant="displayLgMobile" tabular color={stitchColors.lightPrimary}>
                        {latest.score}
                      </StitchText>
                      <StitchText variant="bodySm" color={stitchColors.lightOnSurfaceVariant}>
                        Scale {SCORE_RANGE.min}–{SCORE_RANGE.max} · Recorded{' '}
                        {formatIndianDate(latest.recordedAt)}
                      </StitchText>
                    </View>
                    <Pill
                      label={latest.isOfficialBureauScore ? 'Tracked entry' : 'Self-reported'}
                      tone={latest.isOfficialBureauScore ? 'success' : 'primary'}
                    />
                  </View>
                  <ProgressBar progress={pct / 100} color={stitchColors.secondary} height={8} />
                  <StitchText variant="bodySm" color={stitchColors.lightOnSurfaceVariant}>
                    {delta !== null && previous
                      ? delta > 0
                        ? `+${delta} pts vs previous ${previous.score} on ${formatIndianDate(previous.recordedAt)}`
                        : delta < 0
                          ? `${delta} pts vs previous ${previous.score} on ${formatIndianDate(previous.recordedAt)}`
                          : `No change vs previous ${previous.score} on ${formatIndianDate(previous.recordedAt)}`
                      : 'Only one entry recorded — no trend yet.'}
                  </StitchText>
                  <StitchText variant="bodySm" color={stitchColors.lightOnSurfaceVariant}>
                    {latest.provider} · {sourceLabel(latest)}
                  </StitchText>
                </>
              ) : (
                <>
                  <StitchText variant="headlineSm">No score recorded yet</StitchText>
                  <StitchText variant="bodyMd" color={stitchColors.lightOnSurfaceVariant}>
                    Add a self-reported score between {SCORE_RANGE.min} and {SCORE_RANGE.max} to
                    start tracking changes over time. Not an official credit score.
                  </StitchText>
                </>
              )}
            </Card>

            <Card style={styles.formCard}>
              <StitchText variant="headlineSm">Add a score</StitchText>
              <StitchText variant="bodySm" color={stitchColors.lightOnSurfaceVariant}>
                Log a score you checked with a lender or score provider. Entry is labelled self-reported
                and is not verified by CreditCompass.
              </StitchText>
              <TextField
                label={`Score (${SCORE_RANGE.min}–${SCORE_RANGE.max})`}
                placeholder={`${SCORE_RANGE.min}–${SCORE_RANGE.max}`}
                keyboardType="number-pad"
                value={score}
                onChangeText={setScore}
                accessibilityLabel="Score value"
              />
              <TextField
                label="Provider or source"
                placeholder="Self-reported"
                value={provider}
                onChangeText={setProvider}
                accessibilityLabel="Score provider or source label"
              />
              <TextField
                label="Score date"
                placeholder="YYYY-MM-DD"
                value={date}
                onChangeText={setDate}
                maxLength={10}
                accessibilityLabel="Score date"
              />
              <TextField
                label="Note (optional)"
                placeholder="e.g. Monthly score check"
                value={note}
                onChangeText={setNote}
                accessibilityLabel="Score note"
              />
              <Button
                label={saving ? 'Saving…' : 'Save score'}
                icon="add"
                loading={saving}
                disabled={saving}
                onPress={() => void handleAdd()}
                accessibilityLabel="Save score"
              />
            </Card>

            {error && items.length > 0 ? (
              <InlineAlert message={error} tone="danger" />
            ) : null}

            <View style={styles.sectionHeader}>
              <StitchText variant="headlineSm" accessibilityRole="header">
                History
              </StitchText>
              <StitchText variant="bodySm" color={stitchColors.lightOnSurfaceVariant}>
                {items.length} {items.length === 1 ? 'entry' : 'entries'}
              </StitchText>
            </View>

            {items.length === 0 && !loading ? (
              <EmptyState
                icon="trending_up"
                title="No history entries yet"
                description="Your recorded scores will appear here with source labels and dates."
              />
            ) : null}

            {sorted.map((item) => (
              <Card key={item.id} style={styles.entryCard}>
                {editingId === item.id ? (
                  <View style={styles.editBox}>
                    <StitchText variant="headlineSm">Edit score entry</StitchText>
                    <TextField
                      label={`Score (${SCORE_RANGE.min}–${SCORE_RANGE.max})`}
                      keyboardType="number-pad"
                      value={editScore}
                      onChangeText={setEditScore}
                      accessibilityLabel="Edit score value"
                    />
                    <TextField
                      label="Provider or source"
                      value={editProvider}
                      onChangeText={setEditProvider}
                      accessibilityLabel="Edit score provider"
                    />
                    <TextField
                      label="Score date"
                      placeholder="YYYY-MM-DD"
                      value={editDate}
                      onChangeText={setEditDate}
                      maxLength={10}
                      accessibilityLabel="Edit score date"
                    />
                    <TextField
                      label="Note (optional)"
                      value={editNote}
                      onChangeText={setEditNote}
                      accessibilityLabel="Edit score note"
                    />
                    <View style={styles.editActions}>
                      <Button
                        label="Cancel"
                        variant="secondary"
                        size="sm"
                        disabled={busyId === item.id}
                        onPress={cancelEdit}
                        style={styles.flexBtn}
                      />
                      <Button
                        label={busyId === item.id ? 'Saving…' : 'Save changes'}
                        size="sm"
                        loading={busyId === item.id}
                        disabled={busyId === item.id}
                        onPress={() => void saveEdit(item)}
                        style={styles.flexBtn}
                      />
                    </View>
                  </View>
                ) : (
                  <>
                    <View style={styles.entryTop}>
                      <StitchText variant="headlineMd" tabular color={stitchColors.lightPrimary}>
                        {item.score}
                      </StitchText>
                      <Pill
                        label={item.isOfficialBureauScore ? 'Tracked entry' : 'Self-reported'}
                        tone={item.isOfficialBureauScore ? 'success' : 'neutral'}
                      />
                    </View>
                    <StitchText variant="bodySm" color={stitchColors.lightOnSurfaceVariant}>
                      {item.provider} · {formatIndianDate(item.recordedAt)} · {sourceLabel(item)}
                    </StitchText>
                    {item.note ? (
                      <StitchText variant="bodyMd" color={stitchColors.lightOnSurfaceVariant}>
                        {item.note}
                      </StitchText>
                    ) : null}
                    <View style={styles.entryActions}>
                      <Button
                        label="Edit"
                        icon="edit"
                        variant="secondary"
                        size="sm"
                        disabled={busyId === item.id}
                        onPress={() => startEdit(item)}
                        accessibilityLabel={`Edit score ${item.score}`}
                        style={styles.flexBtn}
                      />
                      <Button
                        label={busyId === item.id ? 'Deleting…' : 'Delete'}
                        icon="delete"
                        variant="danger"
                        size="sm"
                        disabled={busyId === item.id}
                        onPress={() => confirmDelete(item)}
                        accessibilityLabel={`Delete score ${item.score}`}
                        style={styles.flexBtn}
                      />
                    </View>
                  </>
                )}
              </Card>
            ))}

            <StitchText variant="bodySm" color={stitchColors.lightOnSurfaceVariant}>
              Scores you log are self-reported unless clearly labelled as a tracked entry. CreditCompass
              is an educational tool and does not access credit reports.
            </StitchText>
          </>
        ) : null}
      </View>
    </Screen>
  );
}

const styles = createThemedStyles((colors) => StyleSheet.create({
  screenContent: { gap: 0 },
  body: {
    paddingTop: 8,
    paddingBottom: 16,
    paddingHorizontal: stitchLayout.pageMargin,
    gap: 12,
  },
  heroCard: { gap: 10 },
  scoreRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    justifyContent: 'space-between',
    gap: 12,
  },
  formCard: { gap: 10 },
  sectionHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
  },
  entryCard: { gap: 8 },
  entryTop: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
  },
  entryActions: { flexDirection: 'row', gap: 8 },
  editBox: { gap: 10 },
  editActions: { flexDirection: 'row', gap: 8 },
  flexBtn: { flex: 1 },
}));
