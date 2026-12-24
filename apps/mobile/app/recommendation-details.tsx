import { useCallback, useEffect, useRef, useState } from 'react';
import { ActivityIndicator, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { useLocalSearchParams } from 'expo-router';
import type { RecommendationDto } from '@creditcompass/contracts';
import { getApiErrorMessage, useMobileApiClient } from '../src/lib/api';
import { useAuth } from '../src/lib/auth-context';
import { stitchLayout } from '../src/theme/stitch';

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
    return <ActivityIndicator color="#142B4A" style={{ marginTop: 12 }} />;
  }

  return (
    <ScrollView contentContainerStyle={styles.container}>
      {error && (
        <Text style={styles.error} accessibilityRole="alert" accessibilityLiveRegion="polite">
          {error}
        </Text>
      )}
      {rec && (
        <>
          <View style={styles.card}>
            <Text style={styles.meta}>
              {rec.category} - {rec.effortLabel}
            </Text>
            <Text style={styles.title} accessibilityRole="header">
              {rec.title}
            </Text>
            <Text style={styles.body}>{rec.summary}</Text>
            <Text style={styles.disclaimer}>{rec.disclaimer}</Text>
          </View>

          <View style={styles.card}>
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
          </View>

          <View style={styles.card}>
            <Text style={styles.sectionTitle}>Why this matters</Text>
            <Text style={styles.body}>{rec.whyItMatters}</Text>
            <Text style={styles.metaSmall}>Source: {rec.dataSourceLabel}</Text>
            <Text style={styles.metaSmall}>Rules: {rec.ruleVersion}</Text>
          </View>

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
              { backgroundColor: '#16A6A1' },
              (saving || added) && styles.btnDisabled,
            ]}
            accessibilityRole="button"
            accessibilityLabel={added ? 'Added to Action Tracker' : 'Add to Action Tracker'}
            accessibilityState={{ disabled: saving || added, busy: saving }}
          >
            <Text style={[styles.primaryBtnText, { color: '#00201F' }]}>
              {added ? 'Added to Action Tracker' : 'Add to Action Tracker'}
            </Text>
          </Pressable>
        </>
      )}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: { paddingHorizontal: stitchLayout.pageMargin, paddingTop: 8, gap: 10, paddingBottom: 16 },
  error: { color: '#650713', backgroundColor: '#FFEDEB', padding: 12, borderRadius: 8, fontSize: 13 },
  card: {
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderColor: '#E5EAF0',
    borderRadius: 12,
    padding: 12,
    gap: 6,
  },
  meta: { color: '#006A66', fontSize: 12, fontWeight: '600' },
  metaSmall: { color: '#5E6C7F', fontSize: 11 },
  title: { color: '#142B4A', fontSize: 18, fontWeight: '700' },
  sectionTitle: { color: '#142B4A', fontSize: 15, fontWeight: '700' },
  body: { color: '#5E6C7F', fontSize: 13, lineHeight: 19 },
  disclaimer: {
    color: '#5E6C7F',
    fontSize: 11,
    lineHeight: 16,
    backgroundColor: '#F6F8FB',
    padding: 8,
    borderRadius: 6,
  },
  stepRow: {
    flexDirection: 'row',
    gap: 8,
    alignItems: 'flex-start',
    padding: 8,
    borderWidth: 1,
    borderColor: '#E5EAF0',
    borderRadius: 8,
  },
  stepRowDone: { borderColor: '#16A6A1', backgroundColor: '#F6F8FB' },
  check: { fontSize: 14, color: '#142B4A', width: 26 },
  stepText: { flex: 1, color: '#182638', fontSize: 13, lineHeight: 18 },
  primaryBtn: {
    backgroundColor: '#142B4A',
    paddingVertical: 8,
    borderRadius: 10,
    alignItems: 'center',
    minHeight: 44,
    justifyContent: 'center',
  },
  primaryBtnText: { color: '#FFFFFF', fontSize: 14, fontWeight: '700' },
  btnDisabled: { opacity: 0.55 },
});
