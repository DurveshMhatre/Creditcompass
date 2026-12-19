import { useCallback, useEffect, useState } from 'react';
import { ActivityIndicator, Alert, Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import { ApiClientError, createApiClient } from '@creditcompass/api-client';
import type { CreditScoreEntryDto } from '@creditcompass/contracts';
import { SCORE_RANGE, formatIndianDate } from '@creditcompass/domain';
import { colors, radius, spacing } from '@creditcompass/design-tokens';
import { useAuth } from '../src/lib/auth-context';

const API_BASE_URL = process.env.EXPO_PUBLIC_API_BASE_URL ?? 'http://10.0.2.2:4000';

export default function ScoresScreen() {
  const { session } = useAuth();
  const [items, setItems] = useState<CreditScoreEntryDto[]>([]);
  const [score, setScore] = useState('');
  const [provider, setProvider] = useState('Self-reported');
  const [note, setNote] = useState('');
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
    setError(null);
    try {
      setItems(await client.listCreditScores());
    } catch (err) {
      setError(err instanceof ApiClientError ? err.message : 'Unable to load scores.');
    } finally {
      setLoading(false);
    }
  }, [session]);

  useEffect(() => {
    void load();
  }, [load]);

  async function handleAdd() {
    setError(null);
    const num = Number(score);
    if (!Number.isInteger(num) || num < SCORE_RANGE.min || num > SCORE_RANGE.max) {
      setError(`Score must be between ${SCORE_RANGE.min} and ${SCORE_RANGE.max}.`);
      return;
    }
    setSaving(true);
    try {
      await client.createCreditScore({
        score: num,
        provider: provider.trim() || 'Self-reported',
        recordedAt: new Date().toISOString(),
        note: note.trim() || undefined,
      });
      setScore('');
      setNote('');
      await load();
    } catch (err) {
      setError(err instanceof ApiClientError ? err.message : 'Unable to save score.');
    } finally {
      setSaving(false);
    }
  }

  function confirmDelete(id: string) {
    Alert.alert('Delete score?', 'Remove this entry from your history?', [
      { text: 'Cancel', style: 'cancel' },
      {
        text: 'Delete',
        style: 'destructive',
        onPress: () => {
          void client.deleteCreditScore(id).then(() => load());
        },
      },
    ]);
  }

  const latest = items[0] ?? null;
  const pct = latest
    ? Math.max(0, Math.min(100, Math.round(((latest.score - SCORE_RANGE.min) / (SCORE_RANGE.max - SCORE_RANGE.min)) * 100)))
    : 0;

  return (
    <ScrollView contentContainerStyle={styles.container}>
      <View style={styles.card}>
        <Text style={styles.title}>Credit Score Tracker</Text>
        {latest ? (
          <>
            <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
              <Text style={styles.score}>{latest.score}</Text>
              <Text style={styles.badge}>User-Provided · {latest.provider}</Text>
            </View>
            <View style={styles.progressTrack}>
              <View style={[styles.progressFill, { width: `${pct}%` }]} />
            </View>
            <Text style={styles.meta}>
              Scale {SCORE_RANGE.min}–{SCORE_RANGE.max} · Recorded {formatIndianDate(latest.recordedAt)}
            </Text>
          </>
        ) : (
          <Text style={styles.meta}>No score entered yet. Add one to track history over time.</Text>
        )}
      </View>

      {session && (
        <View style={styles.card}>
          <Text style={styles.subtitle}>Add Score ({SCORE_RANGE.min}–{SCORE_RANGE.max})</Text>
          <TextInput
            style={styles.input}
            placeholder={`Score (${SCORE_RANGE.min}-${SCORE_RANGE.max})`}
            keyboardType="number-pad"
            value={score}
            onChangeText={setScore}
          />
          <TextInput style={styles.input} placeholder="Provider" value={provider} onChangeText={setProvider} />
          <TextInput style={styles.input} placeholder="Note (optional)" value={note} onChangeText={setNote} />
          {error && <Text style={styles.error}>{error}</Text>}
          <Pressable style={styles.primaryBtn} disabled={saving} onPress={() => void handleAdd()}>
            <Text style={styles.primaryText}>{saving ? 'Saving…' : 'Save Score'}</Text>
          </Pressable>
        </View>
      )}

      <View style={styles.card}>
        <Text style={styles.subtitle}>History</Text>
        {loading ? (
          <ActivityIndicator color={colors.teal[600]} />
        ) : items.length === 0 ? (
          <Text style={styles.meta}>No entries yet.</Text>
        ) : (
          items.map((item) => (
            <View key={item.id} style={styles.row}>
              <View>
                <Text style={styles.itemScore}>{item.score}</Text>
                <Text style={styles.meta}>
                  {item.provider} · {formatIndianDate(item.recordedAt)}
                </Text>
              </View>
              <Pressable onPress={() => confirmDelete(item.id)}>
                <Text style={styles.deleteText}>Delete</Text>
              </Pressable>
            </View>
          ))
        )}
      </View>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: { padding: spacing.lg, gap: spacing.md, backgroundColor: colors.surface.light },
  card: {
    backgroundColor: colors.surface.card,
    borderWidth: 1,
    borderColor: colors.surface.border,
    borderRadius: radius.lg,
    padding: spacing.lg,
    gap: spacing.sm,
  },
  title: { color: colors.navy[900], fontSize: 22, fontWeight: '700' },
  subtitle: { color: colors.navy[900], fontSize: 16, fontWeight: '600' },
  score: { color: colors.navy[900], fontSize: 40, fontWeight: '700' },
  badge: {
    backgroundColor: colors.teal[100],
    color: colors.teal[600],
    paddingVertical: 4,
    paddingHorizontal: 10,
    borderRadius: radius.full,
    fontSize: 12,
    fontWeight: '700',
    overflow: 'hidden',
  },
  progressTrack: {
    height: 10,
    borderRadius: radius.full,
    backgroundColor: colors.surface.border,
    overflow: 'hidden',
  },
  progressFill: {
    height: '100%',
    backgroundColor: colors.teal[500],
  },
  itemScore: { color: colors.navy[900], fontSize: 16, fontWeight: '700' },
  meta: { color: colors.text.muted, fontSize: 13 },
  input: {
    borderWidth: 1,
    borderColor: colors.surface.border,
    borderRadius: radius.sm,
    padding: spacing.sm,
    fontSize: 15,
  },
  primaryBtn: {
    backgroundColor: colors.navy[900],
    borderRadius: radius.sm,
    padding: spacing.sm,
    alignItems: 'center',
  },
  primaryText: { color: colors.text.inverse, fontWeight: '600' },
  row: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingVertical: spacing.xs,
    borderTopWidth: 1,
    borderTopColor: colors.surface.border,
  },
  deleteText: { color: colors.status.danger, fontSize: 13, fontWeight: '600' },
  error: { color: colors.status.danger, fontSize: 13 },
});
