import { useCallback, useEffect, useState } from 'react';
import { ActivityIndicator, Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import { ApiClientError, createApiClient } from '@creditcompass/api-client';
import type { ReportIssueDto } from '@creditcompass/contracts';
import { createMoneyPaise, formatINR, formatIndianDate } from '@creditcompass/domain';
import { colors, radius, spacing } from '@creditcompass/design-tokens';
import { useAuth } from '../src/lib/auth-context';

const API_BASE_URL = process.env.EXPO_PUBLIC_API_BASE_URL ?? 'http://10.0.2.2:4000';

export default function ReportScreen() {
  const { session } = useAuth();
  const [showSample, setShowSample] = useState(false);
  const [issues, setIssues] = useState<ReportIssueDto[]>([]);
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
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
      setIssues(await client.listReportIssues());
    } catch (err) {
      setError(err instanceof ApiClientError ? err.message : 'Unable to load issues.');
    } finally {
      setLoading(false);
    }
  }, [session]);

  useEffect(() => {
    void load();
  }, [load]);

  async function handleLogIssue() {
    setError(null);
    if (title.trim().length < 2 || description.trim().length < 2) {
      setError('Enter a title and description.');
      return;
    }
    setSaving(true);
    try {
      await client.createReportIssue({
        category: 'wrong_balance',
        title: title.trim(),
        description: description.trim(),
      });
      setTitle('');
      setDescription('');
      await load();
    } catch (err) {
      setError(err instanceof ApiClientError ? err.message : 'Unable to save issue.');
    } finally {
      setSaving(false);
    }
  }

  return (
    <ScrollView contentContainerStyle={styles.container}>
      <View style={styles.card}>
        <Text style={styles.title}>Credit Report Workspace</Text>
        <Text style={styles.meta}>
          No report added yet. CreditCompass does not fetch official bureau reports.
        </Text>
        <Pressable style={styles.secondaryBtn} onPress={() => setShowSample((v) => !v)}>
          <Text style={styles.secondaryText}>{showSample ? 'Hide Sample' : 'View Sample Report'}</Text>
        </Pressable>

        {showSample && (
          <View style={styles.sampleBox}>
            <Text style={styles.sampleBadge}>ILLUSTRATIVE SAMPLE — NOT A REAL CREDIT REPORT</Text>
            <Text style={styles.meta}>
              Example Card (Demo Lender A, •••• 0000) · Limit {formatINR(createMoneyPaise(15000000n))} · Balance{' '}
              {formatINR(createMoneyPaise(2450000n))}
            </Text>
          </View>
        )}
      </View>

      <View style={styles.card}>
        <Text style={styles.subtitle}>Report Issue Tracker</Text>
        <Text style={styles.meta}>Tracked inside CreditCompass only — not submitted to any bureau.</Text>
        {session && (
          <>
            <TextInput style={styles.input} placeholder="Issue title" value={title} onChangeText={setTitle} />
            <TextInput
              style={styles.input}
              placeholder="Description"
              value={description}
              onChangeText={setDescription}
            />
            {error && <Text style={styles.error}>{error}</Text>}
            <Pressable style={styles.primaryBtn} disabled={saving} onPress={() => void handleLogIssue()}>
              <Text style={styles.primaryText}>{saving ? 'Saving…' : 'Log Issue'}</Text>
            </Pressable>
          </>
        )}

        {loading ? (
          <ActivityIndicator color={colors.teal[600]} />
        ) : issues.length === 0 ? (
          <Text style={styles.meta}>No issues logged yet.</Text>
        ) : (
          issues.map((issue) => (
            <View key={issue.id} style={styles.issueRow}>
              <Text style={styles.issueTitle}>{issue.title} [{issue.status}]</Text>
              <Text style={styles.meta}>
                {issue.description} · {formatIndianDate(issue.createdAt)}
              </Text>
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
  meta: { color: colors.text.muted, fontSize: 13 },
  sampleBox: {
    marginTop: spacing.xs,
    padding: spacing.sm,
    borderRadius: radius.md,
    borderWidth: 1,
    borderColor: colors.status.warning,
    backgroundColor: '#FFFBEB',
    gap: 4,
  },
  sampleBadge: { color: colors.status.warning, fontSize: 12, fontWeight: '700' },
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
  secondaryBtn: {
    alignSelf: 'flex-start',
    borderWidth: 1,
    borderColor: colors.surface.border,
    borderRadius: radius.sm,
    paddingVertical: spacing.xs,
    paddingHorizontal: spacing.md,
  },
  secondaryText: { color: colors.navy[900], fontWeight: '600', fontSize: 13 },
  issueRow: {
    paddingTop: spacing.xs,
    borderTopWidth: 1,
    borderTopColor: colors.surface.border,
  },
  issueTitle: { color: colors.navy[900], fontSize: 14, fontWeight: '600' },
  error: { color: colors.status.danger, fontSize: 13 },
});
