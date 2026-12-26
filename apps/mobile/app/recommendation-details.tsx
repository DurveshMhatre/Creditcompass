import { useCallback, useEffect, useRef, useState } from 'react';
import { ActivityIndicator, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { useLocalSearchParams } from 'expo-router';
import type { RecommendationDto } from '@creditcompass/contracts';
import { Card, Header, Screen } from '../src/components/stitch';
import { getApiErrorMessage, useMobileApiClient } from '../src/lib/api';
import { useAuth } from '../src/lib/auth-context';
import { createThemedStyles, stitchLayout, stitchColors } from '../src/theme/stitch';

const CATEGORY_TO_ACTION: Record<
  string,
  'credit_utilisation' | 'payment_habits' | 'credit_report' | 'credit_enquiries' | 'overdue_payments' | 'credit_education' | 'general'
> = {
  'Credit Utilisation': 'credit_utilisation',
  'Payment Habits': 'payment_habits',
  'Credit Report': 'credit_report',
  'Credit Enquiries': 'credit_enquiries',
  'Overdue Payments': 'overdue_payments',
  'Credit Education': 'credit_education',
};

export default function RecommendationDetailsScreen() {
  const params = useLocalSearchParams<{ key?: string | string[] }>();
  const rawKey = Array.isArray(params.key) ? params.key[0] : params.key;
  const key = typeof rawKey === 'string' ? rawKey : '';
  const { session } = useAuth();
  const client = useMobileApiClient();
  const [rec, setRec] = useState<RecommendationDto | null>(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [added, setAdded] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const loadSeq = useRef(0);

  const load = useCallback(async () => {
    if (!session || !key) {
      setLoading(false);
      return;
    }
    const seq = ++loadSeq.current;
    setLoading(true);
    setError(null);
    try {
      const loaded = await client.getRecommendation(key);
      if (seq !== loadSeq.current) return;
      setRec(loaded);
    } catch (err) {
      if (seq !== loadSeq.current) return;
      setError(getApiErrorMessage(err, 'Unable to load recommendation.'));
    } finally {
      if (seq === loadSeq.current) setLoading(false);
    }
  }, [client, key, session]);

  useEffect(() => {
    void load();
  }, [load]);

  async function toggleStep(idx: number) {
    if (!rec || saving) return;
    const exists = rec.completedSteps.includes(idx);
    const next = exists ? rec.completedSteps.filter((i) => i !== idx) : [...rec.completedSteps, idx];
    setSaving(true);
    setError(null);
    try {
      setRec(await client.updateRecommendationState(rec.key, { completedSteps: next }));
    } catch (err) {
      setError(getApiErrorMessage(err, 'Unable to update step.'));
    } finally {
      setSaving(false);
    }
  }

  async function toggleComplete() {
    if (!rec || saving) return;
    setSaving(true);
    setError(null);
    try {
      setRec(
        await client.updateRecommendationState(rec.key, {
          status: rec.status === 'completed' ? 'active' : 'completed',
        }),
      );
    } catch (err) {
      setError(getApiErrorMessage(err, 'Unable to update status.'));
    } finally {
      setSaving(false);
    }
  }

  async function addToTracker() {
    if (!rec || saving) return;
    setSaving(true);
    setError(null);
    try {
      await client.createAction({
        title: rec.title,
        category: CATEGORY_TO_ACTION[rec.category] ?? 'general',
        priority: rec.priority,
        recommendationKey: rec.key,
        note: rec.suggestedAction.slice(0, 500),
      });
      setAdded(true);
    } catch (err) {
      setError(getApiErrorMessage(err, 'Unable to add action.'));
    } finally {
      setSaving(false);
    }
  }

  if (loading) {
    return (
      <Screen padded={false}>
        <Header title="Recommendation" subtitle="Action details" />
        <ActivityIndicator color={stitchColors.lightPrimaryDeep} style={{ marginTop: 24 }} />
      </Screen>
    );
  }

  return (
    <Screen padded={false} contentStyle={styles.container}>
      <Header title={rec?.category ?? 'Recommendation'} subtitle="Action details" />
      <View style={styles.body}>
      {error && (
        <Text style={styles.error} accessibilityRole="alert" accessibilityLiveRegion="polite">
          {error}
        </Text>
      )}
      {rec && (
        <>
          <Card style={styles.card}>
            <Text style={styles.meta}>
              {rec.category} • {rec.effortLabel}
            </Text>
            <Text style={styles.title} accessibilityRole="header">
              {rec.title}
            </Text>
            <Text style={styles.bodyText}>{rec.summary}</Text>
            <Text style={styles.disclaimer}>{rec.disclaimer}</Text>
          </Card>

          <Card style={styles.card}>
            <Text style={styles.sectionTitle}>
              Suggested steps ({rec.completedSteps.length}/{rec.steps.length})
            </Text>
            {rec.steps.map((stepText, idx) => {
              const checked = rec.completedSteps.includes(idx);
              return (
                <Pressable
                  key={stepText}
                  disabled={saving}
                  onPress={() => void toggleStep(idx)}
                  style={[styles.stepRow, checked && styles.stepRowDone]}
                  accessibilityRole="checkbox"
                  accessibilityLabel={`Step ${idx + 1}: ${stepText}`}
                  accessibilityState={{ checked, disabled: saving }}
                >
                  <Text style={styles.check} accessibilityElementsHidden importantForAccessibility="no">
                    {checked ? '[x]' : '[ ]'}
                  </Text>
                  <Text style={styles.stepText}>
                    {idx + 1}. {stepText}
                  </Text>
                </Pressable>
              );
            })}
          </Card>

          <Card style={styles.card}>
            <Text style={styles.sectionTitle}>Why this matters</Text>
            <Text style={styles.bodyText}>{rec.whyItMatters}</Text>
            <Text style={styles.metaSmall}>Source: {rec.dataSourceLabel}</Text>
            <Text style={styles.metaSmall}>Rules: {rec.ruleVersion}</Text>
          </Card>

          <Pressable
            disabled={saving}
            onPress={() => void toggleComplete()}
            style={[styles.primaryBtn, saving && styles.btnDisabled]}
            accessibilityRole="button"
            accessibilityLabel={
              rec.status === 'completed' ? 'Reopen recommendation' : 'Mark recommendation completed'
            }
            accessibilityState={{ disabled: saving, busy: saving }}
          >
            <Text style={styles.primaryBtnText}>
              {rec.status === 'completed' ? 'Completed (Reopen)' : 'Mark as Completed'}
            </Text>
          </Pressable>
          <Pressable
            disabled={saving || added}
            onPress={() => void addToTracker()}
            style={[
              styles.primaryBtn,
              { backgroundColor: stitchColors.lightPrimary },
              (saving || added) && styles.btnDisabled,
            ]}
            accessibilityRole="button"
            accessibilityLabel={added ? 'Added to Action Tracker' : 'Add to Action Tracker'}
            accessibilityState={{ disabled: saving || added, busy: saving }}
          >
            <Text style={styles.primaryBtnText}>
              {added ? 'Added to Action Tracker' : 'Add to Action Tracker'}
            </Text>
          </Pressable>
        </>
      )}
      </View>
    </Screen>
  );
}

const styles = createThemedStyles((colors) => StyleSheet.create({
  container: { gap: 10, paddingBottom: 24 },
  body: { paddingHorizontal: stitchLayout.pageMargin, gap: 12 },
  error: { color: stitchColors.onDangerContainer, backgroundColor: stitchColors.dangerContainer, padding: 12, borderRadius: 10, fontSize: 13 },
  card: { gap: 6 },
  meta: { color: stitchColors.tealText, fontSize: 12, fontWeight: '600' },
  metaSmall: { color: stitchColors.lightOnSurfaceVariant, fontSize: 11 },
  title: { color: stitchColors.lightOnSurface, fontSize: 18, fontWeight: '700' },
  sectionTitle: { color: stitchColors.lightOnSurface, fontSize: 15, fontWeight: '700' },
  bodyText: { color: stitchColors.lightOnSurfaceVariant, fontSize: 13, lineHeight: 19 },
  disclaimer: {
    color: stitchColors.lightOnSurfaceVariant,
    fontSize: 11,
    lineHeight: 16,
    backgroundColor: stitchColors.lightBackground,
    padding: 8,
    borderRadius: 6,
  },
  stepRow: {
    flexDirection: 'row',
    gap: 8,
    alignItems: 'flex-start',
    padding: 8,
    borderWidth: 1,
    borderColor: stitchColors.border,
    borderRadius: 8,
  },
  stepRowDone: { borderColor: stitchColors.lightPrimary, backgroundColor: stitchColors.lightBackground },
  check: { fontSize: 14, color: stitchColors.lightOnSurface, width: 26 },
  stepText: { flex: 1, color: stitchColors.lightOnSurface, fontSize: 13, lineHeight: 18 },
  primaryBtn: {
    backgroundColor: stitchColors.lightPrimaryDeep,
    paddingVertical: 10,
    borderRadius: 999,
    alignItems: 'center',
    minHeight: 46,
    justifyContent: 'center',
  },
  primaryBtnText: { color: '#FFFFFF', fontSize: 14, fontWeight: '700' },
  btnDisabled: { opacity: 0.55 },
}));
