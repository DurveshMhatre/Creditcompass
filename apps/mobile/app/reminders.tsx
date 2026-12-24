import { useCallback, useEffect, useRef, useState } from 'react';
import { ActivityIndicator, Alert, FlatList, Pressable, StyleSheet, Text, View } from 'react-native';
import { Link } from 'expo-router';
import type { ReminderDto } from '@creditcompass/contracts';
import { createMoneyPaise, formatINR, formatIndianDate } from '@creditcompass/domain';
import { getApiErrorMessage, useMobileApiClient } from '../src/lib/api';
import { useAuth } from '../src/lib/auth-context';
import { stitchLayout } from '../src/theme/stitch';

export default function RemindersScreen() {
  const { session } = useAuth();
  const client = useMobileApiClient();
  const [items, setItems] = useState<ReminderDto[]>([]);
  const [loading, setLoading] = useState(true);
  const [busyId, setBusyId] = useState<string | null>(null);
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
      const loaded = await client.listReminders();
      if (seq !== loadSeq.current) return;
      setItems(loaded);
    } catch (err) {
      if (seq !== loadSeq.current) return;
      setError(getApiErrorMessage(err, 'Unable to load reminders.'));
    } finally {
      if (seq === loadSeq.current) setLoading(false);
    }
  }, [client, session]);

  useEffect(() => {
    void load();
  }, [load]);

  async function markPaid(rem: ReminderDto) {
    if (busyId) return;
    setBusyId(rem.id);
    setError(null);
    try {
      await client.updateReminder(rem.id, { markPaid: true, expectedVersion: rem.version });
      await load();
    } catch (err) {
      setError(getApiErrorMessage(err, 'Unable to update reminder.'));
    } finally {
      setBusyId(null);
    }
  }

  async function remove(rem: ReminderDto) {
    if (busyId) return;
    setBusyId(rem.id);
    setError(null);
    try {
      await client.deleteReminder(rem.id);
      await load();
    } catch (err) {
      setError(getApiErrorMessage(err, 'Unable to delete reminder.'));
    } finally {
      setBusyId(null);
    }
  }

  function confirmRemove(rem: ReminderDto) {
    Alert.alert('Delete reminder?', `Remove "${rem.title}"?`, [
      { text: 'Cancel', style: 'cancel' },
      {
        text: 'Delete',
        style: 'destructive',
        onPress: () => {
          void remove(rem);
        },
      },
    ]);
  }

  const header = (
    <View style={styles.header}>
      <View style={styles.actionsRow}>
        <Link href="/create-reminder" asChild>
          <Pressable
            style={styles.primaryBtn}
            accessibilityRole="button"
            accessibilityLabel="Create new reminder"
          >
            <Text style={styles.primaryText}>+ New Reminder</Text>
          </Pressable>
        </Link>
        <Link href="/notifications" asChild>
          <Pressable
            style={styles.secondaryBtn}
            accessibilityRole="button"
            accessibilityLabel="Open notifications"
          >
            <Text style={styles.secondaryText}>Notifications</Text>
          </Pressable>
        </Link>
      </View>

      {error && (
        <Text style={styles.error} accessibilityRole="alert" accessibilityLiveRegion="polite">
          {error}
        </Text>
      )}
    </View>
  );

  return (
    <FlatList
      data={loading ? [] : items}
      keyExtractor={(item) => item.id}
      contentContainerStyle={styles.container}
      ListHeaderComponent={header}
      ListEmptyComponent={
        loading ? (
          <ActivityIndicator color="#142B4A" style={{ marginTop: 8 }} />
        ) : (
          <Text style={styles.empty}>No reminders yet. Add a due-date or statement reminder.</Text>
        )
      }
      renderItem={({ item: rem }) => (
        <View style={styles.card}>
          <View style={styles.cardTop}>
            <Text style={styles.title}>{rem.title}</Text>
            <Text style={styles.statusBadge}>{rem.status}</Text>
          </View>
          <Text style={styles.meta}>
            Due {formatIndianDate(`${rem.nextDueDate}T00:00:00.000Z`)} - {rem.recurrence}
            {rem.amountPaise !== null
              ? ` - ${formatINR(createMoneyPaise(BigInt(rem.amountPaise)))}`
              : ''}
          </Text>
          <Text style={styles.meta}>
            {rem.reminderType.replace(/_/g, ' ')} - remind {rem.remindDaysBefore} day(s) before
            {rem.autopayEnabled ? ' - autopay on' : ''}
          </Text>
          {rem.note ? <Text style={styles.meta}>{rem.note}</Text> : null}
          <View style={styles.rowBtns}>
            {rem.status === 'active' ? (
              <Pressable
                onPress={() => void markPaid(rem)}
                disabled={busyId === rem.id}
                style={[styles.smallBtn, busyId === rem.id && styles.btnDisabled]}
                accessibilityRole="button"
                accessibilityLabel={`Mark reminder paid: ${rem.title}`}
                accessibilityState={{ disabled: busyId === rem.id, busy: busyId === rem.id }}
              >
                <Text style={styles.smallBtnText}>
                  {busyId === rem.id ? 'Working...' : 'Mark paid'}
                </Text>
              </Pressable>
            ) : (
              <View />
            )}
            <Pressable
              onPress={() => confirmRemove(rem)}
              disabled={busyId === rem.id}
              style={[styles.deleteBtn, busyId === rem.id && styles.btnDisabled]}
              accessibilityRole="button"
              accessibilityLabel={`Delete reminder: ${rem.title}`}
              accessibilityState={{ disabled: busyId === rem.id, busy: busyId === rem.id }}
            >
              <Text style={styles.deleteText}>Delete</Text>
            </Pressable>
          </View>
        </View>
      )}
    />
  );
}

const styles = StyleSheet.create({
  container: { paddingHorizontal: stitchLayout.pageMargin, paddingTop: 8, gap: 10, paddingBottom: 16 },
  header: { gap: 12 },
  actionsRow: { flexDirection: 'row', gap: 10 },
  primaryBtn: {
    flex: 1,
    backgroundColor: '#142B4A',
    paddingVertical: 12,
    borderRadius: 8,
    alignItems: 'center',
    minHeight: 44,
    justifyContent: 'center',
  },
  primaryText: { color: '#FFFFFF', fontWeight: '700', fontSize: 13 },
  secondaryBtn: {
    flex: 1,
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderColor: '#E5EAF0',
    paddingVertical: 12,
    borderRadius: 8,
    alignItems: 'center',
    minHeight: 44,
    justifyContent: 'center',
  },
  secondaryText: { color: '#142B4A', fontWeight: '600', fontSize: 13 },
  error: { color: '#650713', backgroundColor: '#FFEDEB', padding: 10, borderRadius: 8, fontSize: 13 },
  empty: { color: '#5E6C7F', textAlign: 'center', marginTop: 8, fontSize: 13 },
  card: { backgroundColor: '#FFFFFF', borderWidth: 1, borderColor: '#E5EAF0', borderRadius: 12, padding: 12, gap: 5 },
  cardTop: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', gap: 8 },
  title: { color: '#142B4A', fontSize: 15, fontWeight: '600', flex: 1 },
  statusBadge: {
    backgroundColor: '#DDF5EF',
    color: '#003826',
    fontSize: 10,
    fontWeight: '700',
    paddingHorizontal: 8,
    paddingVertical: 2,
    borderRadius: 999,
    overflow: 'hidden',
    textTransform: 'capitalize',
  },
  meta: { color: '#5E6C7F', fontSize: 12, textTransform: 'capitalize' },
  rowBtns: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginTop: 4 },
  smallBtn: {
    backgroundColor: '#DDF5EF',
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: 8,
    minHeight: 44,
    justifyContent: 'center',
  },
  smallBtnText: { color: '#003735', fontSize: 12, fontWeight: '600' },
  deleteBtn: { paddingHorizontal: 8, minHeight: 44, justifyContent: 'center' },
  deleteText: { color: '#DC6262', fontSize: 12, fontWeight: '600' },
  btnDisabled: { opacity: 0.55 },
});
