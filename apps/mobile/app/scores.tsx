import { useCallback, useEffect, useRef, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  FlatList,
  Pressable,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import type { CreditScoreEntryDto } from '@creditcompass/contracts';
import { SCORE_RANGE, formatIndianDate } from '@creditcompass/domain';
import { colors, radius, spacing } from '@creditcompass/design-tokens';
import { getApiErrorMessage, useMobileApiClient } from '../src/lib/api';
import { useAuth } from '../src/lib/auth-context';
import { stitchLayout } from '../src/theme/stitch';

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

  const latest = items[0] ?? null;
  const pct = latest
    ? Math.max(
        0,
        Math.min(
          100,
          Math.round(
            ((latest.score - SCORE_RANGE.min) / (SCORE_RANGE.max - SCORE_RANGE.min)) * 100,
          ),
        ),
      )
    : 0;

  const header = (
    <View style={styles.header}>
      <View style={styles.card}>
        <Text style={styles.title}>Credit Score Tracker</Text>
        {latest ? (
          <>
            <View style={styles.latestRow}>
              <Text style={styles.score}>{latest.score}</Text>
              <Text style={styles.badge}>
                {latest.isOfficialBureauScore ? 'Bureau-provided' : 'User-Provided'} - {latest.provider}
              </Text>
            </View>
            <View style={styles.progressTrack}>
              <View style={[styles.progressFill, { width: `${pct}%` }]} />
            </View>
            <Text style={styles.meta}>
              Scale {SCORE_RANGE.min}-{SCORE_RANGE.max} - Recorded {formatIndianDate(latest.recordedAt)}
            </Text>
          </>
        ) : (
          <Text style={styles.meta}>No score entered yet. Add one to track history over time.</Text>
        )}
      </View>

      {session && (
        <View style={styles.card}>
          <Text style={styles.subtitle}>Add Score ({SCORE_RANGE.min}-{SCORE_RANGE.max})</Text>
          <TextInput
            style={styles.input}
            placeholder={`Score (${SCORE_RANGE.min}-${SCORE_RANGE.max})`}
            placeholderTextColor="#8E9194"
            keyboardType="number-pad"
            value={score}
            onChangeText={setScore}
            accessibilityLabel="Score value"
          />
          <TextInput
            style={styles.input}
            placeholder="Provider"
            placeholderTextColor="#8E9194"
            value={provider}
            onChangeText={setProvider}
            accessibilityLabel="Score provider or source label"
          />
          <TextInput
            style={styles.input}
            placeholder="Score date (YYYY-MM-DD)"
            placeholderTextColor="#8E9194"
            value={date}
            onChangeText={setDate}
            maxLength={10}
            accessibilityLabel="Score date"
          />
          <TextInput
            style={styles.input}
            placeholder="Note (optional)"
            placeholderTextColor="#8E9194"
            value={note}
            onChangeText={setNote}
            accessibilityLabel="Score note"
          />
          <Pressable
            style={[styles.primaryBtn, saving && styles.btnDisabled]}
            disabled={saving}
            onPress={() => void handleAdd()}
            accessibilityRole="button"
            accessibilityLabel="Save score"
            accessibilityState={{ disabled: saving, busy: saving }}
          >
            <Text style={styles.primaryText}>{saving ? 'Saving...' : 'Save Score'}</Text>
          </Pressable>
        </View>
      )}

      {error && (
        <Text style={styles.error} accessibilityRole="alert" accessibilityLiveRegion="polite">
          {error}
        </Text>
      )}

      <View style={styles.card}>
        <Text style={styles.subtitle}>History</Text>
        {loading ? <ActivityIndicator color={colors.teal[600]} /> : null}
      </View>
    </View>
  );

  return (
    <FlatList
      data={loading ? [] : items}
      keyExtractor={(item) => item.id}
      contentContainerStyle={styles.container}
      keyboardShouldPersistTaps="handled"
      ListHeaderComponent={header}
      ListEmptyComponent={
        !loading ? <Text style={styles.empty}>No entries yet.</Text> : null
      }
      renderItem={({ item }) => (
        <View style={styles.card}>
          {editingId === item.id ? (
            <View style={styles.editBox}>
              <Text style={styles.editTitle}>Edit score entry</Text>
              <TextInput
                style={styles.input}
                placeholder={`Score (${SCORE_RANGE.min}-${SCORE_RANGE.max})`}
                placeholderTextColor="#8E9194"
                keyboardType="number-pad"
                value={editScore}
                onChangeText={setEditScore}
                accessibilityLabel="Edit score value"
              />
              <TextInput
                style={styles.input}
                placeholder="Provider"
                placeholderTextColor="#8E9194"
                value={editProvider}
                onChangeText={setEditProvider}
                accessibilityLabel="Edit score provider"
              />
              <TextInput
                style={styles.input}
                placeholder="Score date (YYYY-MM-DD)"
                placeholderTextColor="#8E9194"
                value={editDate}
                onChangeText={setEditDate}
                maxLength={10}
                accessibilityLabel="Edit score date"
              />
              <TextInput
                style={styles.input}
                placeholder="Note (optional)"
                placeholderTextColor="#8E9194"
                value={editNote}
                onChangeText={setEditNote}
                accessibilityLabel="Edit score note"
              />
              {error && <Text style={styles.error}>{error}</Text>}
              <View style={styles.editActions}>
                <Pressable
                  style={[styles.secondaryBtn, busyId === item.id && styles.btnDisabled]}
                  disabled={busyId === item.id}
                  onPress={cancelEdit}
                  accessibilityRole="button"
                  accessibilityLabel="Cancel editing score"
                >
                  <Text style={styles.secondaryText}>Cancel</Text>
                </Pressable>
                <Pressable
                  style={[styles.primaryBtn, styles.flexBtn, busyId === item.id && styles.btnDisabled]}
                  disabled={busyId === item.id}
                  onPress={() => void saveEdit(item)}
                  accessibilityRole="button"
                  accessibilityLabel="Save score changes"
                  accessibilityState={{ disabled: busyId === item.id, busy: busyId === item.id }}
                >
                  <Text style={styles.primaryText}>
                    {busyId === item.id ? 'Saving...' : 'Save Changes'}
                  </Text>
                </Pressable>
              </View>
            </View>
          ) : (
            <>
              <View style={styles.row}>
                <View style={styles.itemInfo}>
                  <Text style={styles.itemScore}>{item.score}</Text>
                  <Text style={styles.meta}>
                    {item.isOfficialBureauScore ? 'Bureau-provided' : 'User-Provided'} - {item.provider}
                  </Text>
                  <Text style={styles.meta}>{formatIndianDate(item.recordedAt)}</Text>
                  {item.note ? <Text style={styles.note}>{item.note}</Text> : null}
                </View>
                <View style={styles.rowActions}>
                  <Pressable
                    onPress={() => startEdit(item)}
                    disabled={busyId === item.id}
                    style={[styles.smallBtn, busyId === item.id && styles.btnDisabled]}
                    accessibilityRole="button"
                    accessibilityLabel={`Edit score ${item.score}`}
                    accessibilityState={{ disabled: busyId === item.id }}
                  >
                    <Text style={styles.smallBtnText}>Edit</Text>
                  </Pressable>
                  <Pressable
                    onPress={() => confirmDelete(item)}
                    disabled={busyId === item.id}
                    style={[styles.smallBtn, busyId === item.id && styles.btnDisabled]}
                    accessibilityRole="button"
                    accessibilityLabel={`Delete score ${item.score}`}
                    accessibilityState={{ disabled: busyId === item.id, busy: busyId === item.id }}
                  >
                    <Text style={styles.deleteText}>{busyId === item.id ? '...' : 'Delete'}</Text>
                  </Pressable>
                </View>
              </View>
            </>
          )}
        </View>
      )}
    />
  );
}

const styles = StyleSheet.create({
  container: { paddingHorizontal: stitchLayout.pageMargin, paddingTop: 8, paddingBottom: 16, gap: 10, backgroundColor: '#F7F9FA' },
  header: { gap: spacing.md },
  card: {
    backgroundColor: colors.surface.card,
    borderWidth: 1,
    borderColor: colors.surface.border,
    borderRadius: radius.lg,
    padding: 12,
    gap: 8,
  },
  title: { color: colors.navy[900], fontSize: 20, fontWeight: '700' },
  subtitle: { color: colors.navy[900], fontSize: 16, fontWeight: '600' },
  score: { color: colors.navy[900], fontSize: 32, fontWeight: '700' },
  latestRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', gap: 8 },
  badge: {
    backgroundColor: colors.teal[100],
    color: colors.teal[600],
    paddingVertical: 4,
    paddingHorizontal: 10,
    borderRadius: radius.full,
    fontSize: 12,
    fontWeight: '700',
    overflow: 'hidden',
    flexShrink: 1,
  },
  progressTrack: {
    height: 10,
    borderRadius: radius.full,
    backgroundColor: colors.surface.border,
    overflow: 'hidden',
  },
  progressFill: { height: '100%', backgroundColor: colors.teal[500] },
  itemInfo: { flex: 1, gap: 2 },
  itemScore: { color: colors.navy[900], fontSize: 16, fontWeight: '700' },
  meta: { color: colors.text.muted, fontSize: 13 },
  note: { color: colors.text.secondary, fontSize: 13 },
  input: {
    borderWidth: 1,
    borderColor: colors.surface.border,
    borderRadius: radius.sm,
    padding: spacing.sm,
    fontSize: 15,
    minHeight: 44,
  },
  primaryBtn: {
    backgroundColor: colors.navy[900],
    borderRadius: radius.sm,
    padding: spacing.sm,
    minHeight: 44,
    alignItems: 'center',
    justifyContent: 'center',
  },
  primaryText: { color: colors.text.inverse, fontWeight: '600' },
  secondaryBtn: {
    borderWidth: 1,
    borderColor: colors.surface.border,
    borderRadius: radius.sm,
    padding: spacing.sm,
    minHeight: 44,
    paddingHorizontal: 12,
    alignItems: 'center',
    justifyContent: 'center',
  },
  secondaryText: { color: colors.navy[900], fontWeight: '600' },
  flexBtn: { flex: 1 },
  btnDisabled: { opacity: 0.55 },
  row: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    gap: 10,
  },
  rowActions: { flexDirection: 'row', gap: 8, alignItems: 'center' },
  smallBtn: {
    minHeight: 44,
    borderWidth: 1,
    borderColor: colors.surface.border,
    borderRadius: radius.sm,
    paddingHorizontal: 10,
    alignItems: 'center',
    justifyContent: 'center',
  },
  smallBtnText: { color: colors.navy[900], fontSize: 12, fontWeight: '600' },
  deleteText: { color: colors.status.danger, fontSize: 12, fontWeight: '600' },
  editBox: { gap: spacing.sm },
  editTitle: { color: colors.navy[900], fontSize: 15, fontWeight: '700' },
  editActions: { flexDirection: 'row', gap: spacing.sm },
  empty: { color: colors.text.muted, textAlign: 'center', marginTop: 8, fontSize: 13 },
  error: { color: colors.status.danger, backgroundColor: '#FFEDEB', padding: 10, borderRadius: 8, fontSize: 13 },
});
