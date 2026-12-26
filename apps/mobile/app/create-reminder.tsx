import { useState } from 'react';
import { Pressable, StyleSheet, Text, TextInput, View } from 'react-native';
import { useRouter } from 'expo-router';
import { Header, Screen } from '../src/components/stitch';
import { getApiErrorMessage, useMobileApiClient } from '../src/lib/api';
import { useAuth } from '../src/lib/auth-context';
import { createThemedStyles, stitchLayout, stitchColors } from '../src/theme/stitch';

const REMINDER_TYPES = [
  { value: 'payment_due', label: 'Payment due' },
  { value: 'statement_closing', label: 'Statement closing' },
  { value: 'emi_due', label: 'EMI due' },
  { value: 'credit_check_in', label: 'Credit check-in' },
  { value: 'custom', label: 'Custom' },
] as const;

function todayDateInput(): string {
  return new Date().toISOString().slice(0, 10);
}

export default function CreateReminderScreen() {
  const router = useRouter();
  const { session } = useAuth();
  const client = useMobileApiClient();
  const [title, setTitle] = useState('');
  const [reminderType, setReminderType] = useState<(typeof REMINDER_TYPES)[number]['value']>('payment_due');
  const [nextDueDate, setNextDueDate] = useState(todayDateInput);
  const [amountRupees, setAmountRupees] = useState('');
  const [recurrence, setRecurrence] = useState<'monthly' | 'weekly' | 'once'>('monthly');
  const [remindDaysBefore, setRemindDaysBefore] = useState('5');
  const [autopayEnabled, setAutopayEnabled] = useState(false);
  const [note, setNote] = useState('');
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function save() {
    setError(null);
    if (!session) {
      setError('Please sign in to create a reminder.');
      return;
    }
    if (title.trim().length < 2) {
      setError('Enter a reminder title (at least 2 characters).');
      return;
    }
    if (!/^\d{4}-\d{2}-\d{2}$/.test(nextDueDate.trim())) {
      setError('Enter the next due date as YYYY-MM-DD.');
      return;
    }
    let amountPaise: string | null = null;
    if (amountRupees.trim()) {
      if (!/^\d+(\.\d{1,2})?$/.test(amountRupees.trim())) {
        setError('Enter a valid non-negative amount in INR.');
        return;
      }
      const [w, f = ''] = amountRupees.trim().split('.');
      amountPaise = (BigInt(w) * 100n + BigInt(f.padEnd(2, '0'))).toString();
    }
    const days = Number(remindDaysBefore.trim());
    if (!Number.isInteger(days) || days < 0 || days > 30) {
      setError('Remind days before must be a whole number between 0 and 30.');
      return;
    }
    setSaving(true);
    try {
      await client.createReminder({
        title: title.trim(),
        reminderType,
        nextDueDate: nextDueDate.trim(),
        recurrence,
        remindDaysBefore: days,
        amountPaise,
        autopayEnabled,
        note: note.trim() || undefined,
      });
      router.replace('/reminders');
    } catch (err) {
      setError(getApiErrorMessage(err, 'Unable to save reminder.'));
    } finally {
      setSaving(false);
    }
  }

  return (
    <Screen padded={false} keyboardAvoiding contentStyle={styles.container}>
      <Header title="New reminder" subtitle="Stay on top of due dates" />
      <View style={styles.body}>
      {error && (
        <Text style={styles.error} accessibilityRole="alert" accessibilityLiveRegion="polite">
          {error}
        </Text>
      )}

      <View style={styles.field}>
        <Text style={styles.label}>Title</Text>
        <TextInput
          value={title}
          onChangeText={setTitle}
          placeholder="e.g., Card bill due"
          placeholderTextColor={stitchColors.lightOnSurfaceVariant}
          style={styles.input}
          accessibilityLabel="Reminder title"
        />
      </View>

      <View style={styles.field}>
        <Text style={styles.label}>Reminder type</Text>
        <View style={styles.row} accessibilityRole="radiogroup">
          {REMINDER_TYPES.map((t) => {
            const active = reminderType === t.value;
            return (
              <Pressable
                key={t.value}
                onPress={() => setReminderType(t.value)}
                style={[styles.pill, active && styles.pillActive]}
                accessibilityRole="radio"
                accessibilityLabel={t.label}
                accessibilityState={{ checked: active }}
              >
                <Text style={[styles.pillText, active && styles.pillTextActive]}>{t.label}</Text>
              </Pressable>
            );
          })}
        </View>
      </View>

      <View style={styles.field}>
        <Text style={styles.label}>Next Due Date (YYYY-MM-DD)</Text>
        <TextInput
          value={nextDueDate}
          onChangeText={setNextDueDate}
          placeholder="2026-12-28"
          placeholderTextColor={stitchColors.lightOnSurfaceVariant}
          maxLength={10}
          style={styles.input}
          accessibilityLabel="Next due date"
        />
      </View>

      <View style={styles.field}>
        <Text style={styles.label}>Expected Amount in INR (optional)</Text>
        <TextInput
          value={amountRupees}
          onChangeText={setAmountRupees}
          keyboardType="decimal-pad"
          placeholder="e.g., 4500"
          placeholderTextColor={stitchColors.lightOnSurfaceVariant}
          style={styles.input}
          accessibilityLabel="Expected amount in INR"
        />
      </View>

      <View style={styles.field}>
        <Text style={styles.label}>Recurrence</Text>
        <View style={styles.row} accessibilityRole="radiogroup">
          {(['monthly', 'weekly', 'once'] as const).map((r) => (
            <Pressable
              key={r}
              onPress={() => setRecurrence(r)}
              style={[styles.pill, recurrence === r && styles.pillActive]}
              accessibilityRole="radio"
              accessibilityLabel={r}
              accessibilityState={{ checked: recurrence === r }}
            >
              <Text style={[styles.pillText, recurrence === r && styles.pillTextActive]}>{r}</Text>
            </Pressable>
          ))}
        </View>
      </View>

      <View style={styles.field}>
        <Text style={styles.label}>Remind days before (0-30)</Text>
        <TextInput
          value={remindDaysBefore}
          onChangeText={setRemindDaysBefore}
          keyboardType="number-pad"
          maxLength={2}
          style={styles.input}
          accessibilityLabel="Remind days before due date"
        />
      </View>

      <View style={styles.field}>
        <Text style={styles.label}>Note (optional)</Text>
        <TextInput
          value={note}
          onChangeText={setNote}
          placeholder="e.g., Pay from salary account"
          placeholderTextColor={stitchColors.lightOnSurfaceVariant}
          style={styles.input}
          accessibilityLabel="Reminder note"
        />
      </View>

      <View style={styles.row} accessibilityRole="radiogroup">
        <Text style={styles.label}>Autopay enabled?</Text>
        <View style={styles.row} accessibilityRole="radiogroup">
          {[
            { value: false, label: 'No' },
            { value: true, label: 'Yes' },
          ].map((opt) => {
            const active = autopayEnabled === opt.value;
            return (
              <Pressable
                key={opt.label}
                onPress={() => setAutopayEnabled(opt.value)}
                style={[styles.pill, active && styles.pillActive]}
                accessibilityRole="radio"
                accessibilityLabel={`Autopay ${opt.label}`}
                accessibilityState={{ checked: active }}
              >
                <Text style={[styles.pillText, active && styles.pillTextActive]}>{opt.label}</Text>
              </Pressable>
            );
          })}
        </View>
      </View>

      <Pressable
        disabled={saving}
        onPress={() => void save()}
        style={[styles.submitBtn, saving && styles.btnDisabled]}
        accessibilityRole="button"
        accessibilityLabel="Save reminder"
        accessibilityState={{ disabled: saving, busy: saving }}
      >
        <Text style={styles.submitText}>{saving ? 'Saving...' : 'Save Reminder'}</Text>
      </Pressable>
      </View>
    </Screen>
  );
}

const styles = createThemedStyles((colors) => StyleSheet.create({
  container: { gap: 10, paddingBottom: 24 },
  body: { paddingHorizontal: stitchLayout.pageMargin, gap: 12 },
  error: { color: stitchColors.onDangerContainer, backgroundColor: stitchColors.dangerContainer, padding: 10, borderRadius: 8, fontSize: 13 },
  field: { gap: 6 },
  label: { color: stitchColors.lightOnSurface, fontSize: 13, fontWeight: '600' },
  input: {
    backgroundColor: colors.glassSurface,
    borderWidth: 1,
    borderColor: stitchColors.border,
    borderRadius: 8,
    paddingHorizontal: 12,
    paddingVertical: 10,
    color: stitchColors.lightOnSurface,
    fontSize: 14,
    minHeight: 44,
  },
  row: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, alignItems: 'center' },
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
  pillText: { color: stitchColors.lightOnSurface, fontSize: 13, textTransform: 'capitalize' },
  pillTextActive: { color: '#FFFFFF', fontWeight: '600' },
  submitBtn: {
    backgroundColor: stitchColors.lightPrimaryDeep,
    paddingVertical: 10,
    borderRadius: 999,
    alignItems: 'center',
    marginTop: 4,
    minHeight: 46,
    justifyContent: 'center',
  },
  submitText: { color: '#FFFFFF', fontWeight: '700', fontSize: 15 },
  btnDisabled: { opacity: 0.55 },
}));
