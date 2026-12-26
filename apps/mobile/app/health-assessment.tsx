import { useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { useRouter } from 'expo-router';
import type { SaveSelfAssessmentInput } from '@creditcompass/contracts';
import { Header, Screen } from '../src/components/stitch';
import { getApiErrorMessage, useMobileApiClient } from '../src/lib/api';
import { useAuth } from '../src/lib/auth-context';
import { createThemedStyles, stitchLayout, stitchColors } from '../src/theme/stitch';

function Pills<T extends string>({
  label,
  value,
  options,
  onChange,
}: {
  label: string;
  value: T;
  options: Array<{ value: T; label: string }>;
  onChange: (v: T) => void;
}) {
  return (
    <View style={styles.group}>
      <Text style={styles.label}>{label}</Text>
      <View style={styles.row} accessibilityRole="radiogroup" accessibilityLabel={label}>
        {options.map((opt) => {
          const active = value === opt.value;
          return (
            <Pressable
              key={opt.value}
              onPress={() => onChange(opt.value)}
              style={[styles.pill, active && styles.pillActive]}
              accessibilityRole="radio"
              accessibilityLabel={`${label}: ${opt.label}`}
              accessibilityState={{ checked: active }}
            >
              <Text style={[styles.pillText, active && styles.pillTextActive]}>{opt.label}</Text>
            </Pressable>
          );
        })}
      </View>
    </View>
  );
}

export default function HealthAssessmentScreen() {
  const router = useRouter();
  const { session } = useAuth();
  const client = useMobileApiClient();
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [form, setForm] = useState<SaveSelfAssessmentInput>({
    usesCreditCards: true,
    hasActiveLoans: false,
    paysEmisOnTime: 'not_applicable',
    paysCardInFull: 'always',
    approxUtilisationBand: '10_to_30',
    hasOverduePayments: 'no',
    recentCreditApplications: 'none',
    primaryGoal: 'stay_on_time',
  });

  async function save() {
    if (!session || saving) return;
    setSaving(true);
    setError(null);
    try {
      await client.saveSelfAssessment(form);
      router.replace('/health');
    } catch (err) {
      setError(getApiErrorMessage(err, 'Unable to save assessment.'));
    } finally {
      setSaving(false);
    }
  }

  return (
    <Screen padded={false} contentStyle={styles.container}>
      <Header title="Habit check" subtitle="Self-assessment" />
      <View style={styles.body}>
      <View style={styles.notice}>
        <Text style={styles.noticeText}>
          No card numbers, CVVs, or bank logins required. This creates educational guidance only - not a
          bureau score.
        </Text>
      </View>

      {error && (
        <Text style={styles.error} accessibilityRole="alert" accessibilityLiveRegion="polite">
          {error}
        </Text>
      )}

      <Pills
        label="Do you use credit cards?"
        value={form.usesCreditCards ? 'yes' : 'no'}
        options={[
          { value: 'yes', label: 'Yes' },
          { value: 'no', label: 'No' },
        ]}
        onChange={(v) =>
          setForm((f) => ({
            ...f,
            usesCreditCards: v === 'yes',
            paysCardInFull: v === 'no' ? 'not_applicable' : 'always',
            approxUtilisationBand: v === 'no' ? 'not_applicable' : '10_to_30',
          }))
        }
      />

      <Pills
        label="Do you have active loans?"
        value={form.hasActiveLoans ? 'yes' : 'no'}
        options={[
          { value: 'yes', label: 'Yes' },
          { value: 'no', label: 'No' },
        ]}
        onChange={(v) =>
          setForm((f) => ({
            ...f,
            hasActiveLoans: v === 'yes',
            paysEmisOnTime: v === 'no' ? 'not_applicable' : 'always',
          }))
        }
      />

      {form.usesCreditCards && (
        <>
          <Pills
            label="Approximate card utilisation"
            value={form.approxUtilisationBand}
            options={[
              { value: 'under_10', label: '<10%' },
              { value: '10_to_30', label: '10-30%' },
              { value: '30_to_50', label: '30-50%' },
              { value: 'over_50', label: '>50%' },
              { value: 'unknown', label: 'Unsure' },
            ]}
            onChange={(v) => setForm((f) => ({ ...f, approxUtilisationBand: v }))}
          />
          <Pills
            label="Card bill payment habit"
            value={form.paysCardInFull}
            options={[
              { value: 'always', label: 'Always full' },
              { value: 'mostly', label: 'Mostly full' },
              { value: 'minimum_only', label: 'Minimum only' },
            ]}
            onChange={(v) => setForm((f) => ({ ...f, paysCardInFull: v }))}
          />
        </>
      )}

      {form.hasActiveLoans && (
        <Pills
          label="EMI payment timing"
          value={form.paysEmisOnTime}
          options={[
            { value: 'always', label: 'Always on time' },
            { value: 'mostly', label: 'Mostly' },
            { value: 'sometimes', label: 'Sometimes late' },
            { value: 'missed_recently', label: 'Missed recently' },
          ]}
          onChange={(v) => setForm((f) => ({ ...f, paysEmisOnTime: v }))}
        />
      )}

      <Pills
        label="Any overdue payments?"
        value={form.hasOverduePayments}
        options={[
          { value: 'no', label: 'No' },
          { value: 'past_resolved', label: 'Past (resolved)' },
          { value: 'yes_currently', label: 'Yes, currently' },
          { value: 'unsure', label: 'Unsure' },
        ]}
        onChange={(v) => setForm((f) => ({ ...f, hasOverduePayments: v }))}
      />

      <Pills
        label="Recent credit applications (6-12 mo)"
        value={form.recentCreditApplications}
        options={[
          { value: 'none', label: 'None' },
          { value: 'one_to_two', label: '1-2' },
          { value: 'three_plus', label: '3+' },
          { value: 'unsure', label: 'Unsure' },
        ]}
        onChange={(v) => setForm((f) => ({ ...f, recentCreditApplications: v }))}
      />

      <Pills
        label="Primary goal"
        value={form.primaryGoal}
        options={[
          { value: 'lower_utilisation', label: 'Lower usage' },
          { value: 'stay_on_time', label: 'Stay on time' },
          { value: 'build_from_scratch', label: 'Build credit' },
          { value: 'prepare_for_loan', label: 'Loan prep' },
          { value: 'review_errors', label: 'Review errors' },
          { value: 'general_education', label: 'Learn' },
        ]}
        onChange={(v) => setForm((f) => ({ ...f, primaryGoal: v }))}
      />

      <Pressable
        disabled={saving}
        onPress={() => void save()}
        style={[styles.submitBtn, saving && styles.btnDisabled]}
        accessibilityRole="button"
        accessibilityLabel="Save and view credit health"
        accessibilityState={{ disabled: saving, busy: saving }}
      >
        <Text style={styles.submitText}>
          {saving ? 'Saving...' : 'Save & View Credit Health'}
        </Text>
      </Pressable>
      </View>
    </Screen>
  );
}

const styles = createThemedStyles((colors) => StyleSheet.create({
  container: { gap: 10, paddingBottom: 24 },
  body: { paddingHorizontal: stitchLayout.pageMargin, gap: 12 },
  notice: { backgroundColor: stitchColors.lightPrimaryContainer, borderRadius: 10, padding: 10 },
  noticeText: { color: stitchColors.lightOnSurface, fontSize: 12, lineHeight: 17 },
  error: { color: stitchColors.onDangerContainer, backgroundColor: stitchColors.dangerContainer, padding: 12, borderRadius: 8, fontSize: 13 },
  group: { gap: 6 },
  label: { color: stitchColors.lightOnSurface, fontSize: 14, fontWeight: '600' },
  row: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  pill: {
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: 8,
    borderWidth: 1,
    borderColor: stitchColors.border,
    backgroundColor: colors.glassSurface,
    minHeight: 44,
    justifyContent: 'center',
  },
  pillActive: { backgroundColor: stitchColors.lightPrimaryDeep, borderColor: stitchColors.lightPrimaryDeep },
  pillText: { color: stitchColors.lightOnSurface, fontSize: 13, fontWeight: '500' },
  pillTextActive: { color: '#FFFFFF', fontWeight: '600' },
  submitBtn: {
    backgroundColor: stitchColors.lightPrimaryDeep,
    borderRadius: 999,
    paddingVertical: 10,
    alignItems: 'center',
    marginTop: 4,
    minHeight: 46,
    justifyContent: 'center',
  },
  submitText: { color: '#FFFFFF', fontSize: 15, fontWeight: '700' },
  btnDisabled: { opacity: 0.55 },
}));
