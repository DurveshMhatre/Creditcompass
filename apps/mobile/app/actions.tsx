import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Alert, Pressable, StyleSheet, TextInput, View } from 'react-native';
import { Link } from 'expo-router';
import Svg, { Circle } from 'react-native-svg';
import type { CreditActionDto } from '@creditcompass/contracts';
import {
  Card,
  Header,
  InlineAlert,
  LoadingState,
  Pill,
  Screen,
  StitchText,
} from '../src/components/stitch';
import { Icon } from '../src/components/stitch/Icon';
import { getApiErrorMessage, useMobileApiClient } from '../src/lib/api';
import { useAuth } from '../src/lib/auth-context';
import { stitchColors, stitchLayout, stitchRadius, stitchSpacing } from '../src/theme/stitch';

type ActionCategory = CreditActionDto['category'];
type ActionPriority = CreditActionDto['priority'];

const CATEGORY_OPTIONS: Array<{ value: ActionCategory; label: string }> = [
  { value: 'general', label: 'General' },
  { value: 'credit_utilisation', label: 'Utilisation' },
  { value: 'payment_habits', label: 'Payment habits' },
  { value: 'credit_report', label: 'Credit report' },
  { value: 'credit_enquiries', label: 'Enquiries' },
  { value: 'overdue_payments', label: 'Overdue payments' },
  { value: 'credit_education', label: 'Education' },
];

const PRIORITY_OPTIONS: ActionPriority[] = ['high', 'medium', 'low'];

const PRIORITY_LABELS: Record<ActionPriority, string> = {
  high: 'High priority',
  medium: 'Medium priority',
  low: 'Low priority',
};

const WEEKDAY_LABELS = ['M', 'T', 'W', 'T', 'F', 'S', 'S'] as const;

const RING_TRACK = '#324768';
const RING_CIRCUMFERENCE = 163;

/** Monday-based start of the current week (UTC-safe against ISO timestamps). */
function startOfWeek(now: Date): number {
  const day = (now.getDay() + 6) % 7;
  const start = new Date(now.getFullYear(), now.getMonth(), now.getDate() - day);
  return start.getTime();
}

function dayKeyFromIso(iso: string): number {
  const d = new Date(iso);
  return new Date(d.getFullYear(), d.getMonth(), d.getDate()).getTime();
}

function formatShortDate(iso: string | null): string {
  if (!iso) return '';
  const d = new Date(iso.length === 10 ? `${iso}T00:00:00` : iso);
  if (Number.isNaN(d.getTime())) return iso;
  return d.toLocaleDateString('en-IN', { day: 'numeric', month: 'short' });
}

export default function ActionTrackerScreen() {
  const { session } = useAuth();
  const client = useMobileApiClient();
  const [items, setItems] = useState<CreditActionDto[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [showForm, setShowForm] = useState(false);
  const [title, setTitle] = useState('');
  const [category, setCategory] = useState<ActionCategory>('general');
  const [priority, setPriority] = useState<ActionPriority>('medium');
  const [targetDate, setTargetDate] = useState('');
  const [note, setNote] = useState('');
  const [saving, setSaving] = useState(false);
  const [busyId, setBusyId] = useState<string | null>(null);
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
      const res = await client.listActions('all');
      if (seq !== loadSeq.current) return;
      setItems(res.items);
    } catch (err) {
      if (seq !== loadSeq.current) return;
      setError(getApiErrorMessage(err, 'Unable to load actions.'));
    } finally {
      if (seq === loadSeq.current) setLoading(false);
    }
  }, [client, session]);

  // Load once per session change (listActions returns the full data set; the
  // screen derives sections locally instead of switching server filters).
  useEffect(() => {
    void load();
  }, [load]);

  if (loading && items.length === 0) {
    return (
      <Screen bottomTab="actions" padded={false}>
        <Header title="Action Tracker" showBack={false} />
        <View style={styles.body}>
          <LoadingState label="Loading your actions…" />
        </View>
      </Screen>
    );
  }

  return (
    <Screen bottomTab="actions" padded={false} refreshing={loading} onRefresh={() => void load()}>
      <Header
        title="Action Tracker"
        showBack={false}
        right={
          <Link href="/recommendations" asChild>
            <Pressable
              style={styles.headerChip}
              accessibilityRole="link"
              accessibilityLabel="Open all recommendations"
            >
              <StitchText variant="labelMd" color={stitchColors.tealText}>
                All tips
              </StitchText>
            </Pressable>
          </Link>
        }
      />
      <View style={styles.body}>
        {error ? <InlineAlert message={error} tone="danger" /> : null}
        {items.length === 0 && !error ? (
          <Card style={styles.sectionCard}>
            <StitchText variant="titleMd">No actions yet</StitchText>
            <StitchText variant="bodySm" color={stitchColors.lightOnSurfaceVariant}>
              Add your first action below, or pick a tip from Recommendations and track it here.
            </StitchText>
            <Pressable
              onPress={() => setShowForm(true)}
              style={styles.addBtn}
              accessibilityRole="button"
              accessibilityLabel="Add your first action"
            >
              <StitchText variant="labelLg" color={stitchColors.onAccent}>
                + Add action
              </StitchText>
            </Pressable>
          </Card>
        ) : (
          <ActionSections
            items={items}
            busyId={busyId}
            showForm={showForm}
            draft={{ title, category, priority, targetDate, note }}
            setTitle={setTitle}
            setCategory={setCategory}
            setPriority={setPriority}
            setTargetDate={setTargetDate}
            setNote={setNote}
            onToggleForm={() => setShowForm((v) => !v)}
            onSave={async () => {
              if (title.trim().length < 2) {
                setError('Enter an action title (at least 2 characters).');
                return;
              }
              const parsedTarget = parseTargetDate(targetDate);
              if (!parsedTarget.ok) {
                setError('Enter the target date as YYYY-MM-DD or leave it blank.');
                return;
              }
              setSaving(true);
              setError(null);
              try {
                await client.createAction({
                  title: title.trim(),
                  category,
                  priority,
                  targetDate: parsedTarget.value,
                  note: note.trim() || undefined,
                });
                setTitle('');
                setTargetDate('');
                setNote('');
                setCategory('general');
                setPriority('medium');
                setShowForm(false);
                await load();
              } catch (err) {
                setError(getApiErrorMessage(err, 'Unable to create action.'));
              } finally {
                setSaving(false);
              }
            }}
            saving={saving}
            onComplete={async (action) => {
              if (busyId) return;
              setBusyId(action.id);
              setError(null);
              try {
                await client.updateAction(action.id, {
                  status: action.status === 'completed' ? 'in_progress' : 'completed',
                  expectedVersion: action.version,
                });
                await load();
              } catch (err) {
                setError(getApiErrorMessage(err, 'Unable to update action.'));
              } finally {
                setBusyId(null);
              }
            }}
            onSkip={async (action) => {
              if (busyId) return;
              setBusyId(action.id);
              setError(null);
              try {
                await client.updateAction(action.id, {
                  status: action.status === 'skipped' ? 'todo' : 'skipped',
                  expectedVersion: action.version,
                });
                await load();
              } catch (err) {
                setError(getApiErrorMessage(err, 'Unable to update action.'));
              } finally {
                setBusyId(null);
              }
            }}
            onDelete={(action) =>
              Alert.alert('Delete action?', `Remove "${action.title}" from your tracker?`, [
                { text: 'Cancel', style: 'cancel' },
                {
                  text: 'Delete',
                  style: 'destructive',
                  onPress: () => {
                    void (async () => {
                      if (busyId) return;
                      setBusyId(action.id);
                      setError(null);
                      try {
                        await client.deleteAction(action.id);
                        await load();
                      } catch (err) {
                        setError(getApiErrorMessage(err, 'Unable to delete action.'));
                      } finally {
                        setBusyId(null);
                      }
                    })();
                  },
                },
              ])
            }
          />
        )}
      </View>
    </Screen>
  );
}

function parseTargetDate(value: string): { ok: true; value: string | null } | { ok: false } {
  const trimmed = value.trim();
  if (!trimmed) return { ok: true, value: null };
  if (!/^\d{4}-\d{2}-\d{2}$/.test(trimmed)) return { ok: false };
  const parsed = new Date(`${trimmed}T00:00:00.000Z`);
  if (Number.isNaN(parsed.getTime()) || parsed.toISOString().slice(0, 10) !== trimmed) {
    return { ok: false };
  }
  return { ok: true, value: trimmed };
}

interface DraftState {
  title: string;
  category: ActionCategory;
  priority: ActionPriority;
  targetDate: string;
  note: string;
}

interface ActionSectionsProps {
  items: CreditActionDto[];
  busyId: string | null;
  showForm: boolean;
  saving: boolean;
  draft: DraftState;
  setTitle: (v: string) => void;
  setCategory: (v: ActionCategory) => void;
  setPriority: (v: ActionPriority) => void;
  setTargetDate: (v: string) => void;
  setNote: (v: string) => void;
  onToggleForm: () => void;
  onSave: () => Promise<void>;
  onComplete: (action: CreditActionDto) => Promise<void>;
  onSkip: (action: CreditActionDto) => Promise<void>;
  onDelete: (action: CreditActionDto) => void;
}

/**
 * Stitch 18 Action Tracker layout: weekly progress summary, weekly activity,
 * active tasks, completed tasks, upcoming tasks — all derived from real data.
 */
function ActionSections(props: ActionSectionsProps) {
  const { items } = props;

  const now = new Date();
  const weekStart = startOfWeek(now);
  const todayKey = new Date(now.getFullYear(), now.getMonth(), now.getDate()).getTime();

  const completed = useMemo(
    () =>
      items
        .filter((a) => a.status === 'completed')
        .sort((a, b) => (b.completedAt ?? '').localeCompare(a.completedAt ?? '')),
    [items],
  );
  const skipped = useMemo(() => items.filter((a) => a.status === 'skipped'), [items]);
  const open = useMemo(
    () => items.filter((a) => a.status === 'todo' || a.status === 'in_progress'),
    [items],
  );
  const upcoming = useMemo(
    () =>
      open
        .filter((a) => a.targetDate && dayKeyFromIso(`${a.targetDate}T00:00:00`) > todayKey)
        .sort((a, b) => (a.targetDate ?? '').localeCompare(b.targetDate ?? '')),
    [open, todayKey],
  );
  const active = useMemo(
    () =>
      open
        .filter((a) => !a.targetDate || dayKeyFromIso(`${a.targetDate}T00:00:00`) <= todayKey)
        .sort((a, b) => (a.targetDate ?? '9999').localeCompare(b.targetDate ?? '9999')),
    [open, todayKey],
  );

  const completedThisWeek = completed.filter(
    (a) => a.completedAt && dayKeyFromIso(a.completedAt) >= weekStart,
  );
  const weeklyTotal = completedThisWeek.length + open.length;
  const weeklyPct = weeklyTotal === 0 ? 0 : Math.round((completedThisWeek.length / weeklyTotal) * 100);

  const weeklyActivity = useMemo(() => {
    const counts = Array<number>(7).fill(0);
    for (const a of completed) {
      if (!a.completedAt) continue;
      const key = dayKeyFromIso(a.completedAt);
      if (key < weekStart) continue;
      const dayIndex = Math.min(Math.floor((key - weekStart) / 86_400_000), 6);
      counts[dayIndex] += 1;
    }
    return counts;
  }, [completed, weekStart]);
  const activityMax = Math.max(1, ...weeklyActivity);
  const todayIndex = Math.min(Math.floor((todayKey - weekStart) / 86_400_000), 6);

  return (
    <>
      <View style={styles.progressCard}>
        <View style={styles.progressText}>
          <StitchText variant="labelMd" color={stitchColors.primary90}>
            Weekly progress
          </StitchText>
          <StitchText variant="headlineLg" color={stitchColors.lightOnPrimary}>
            {weeklyTotal === 0 ? 'No tasks this week' : `${completedThisWeek.length} of ${weeklyTotal} tasks`}
          </StitchText>
          <StitchText variant="bodySm" color={stitchColors.primary90}>
            {weeklyTotal === 0
              ? 'Add an action to start the week'
              : `${weeklyPct}% complete • ${weeklyPct >= 60 ? 'Keep going' : 'You can do it'}`}
          </StitchText>
        </View>
        <View style={styles.ringWrap} accessibilityLabel={`Weekly progress ${weeklyPct} percent`}>
          <Svg viewBox="0 0 64 64" width={64} height={64} style={styles.ringSvg}>
            <Circle cx={32} cy={32} r={26} fill="none" stroke={RING_TRACK} strokeWidth={6} />
            <Circle
              cx={32}
              cy={32}
              r={26}
              fill="none"
              stroke={stitchColors.secondary}
              strokeWidth={6}
              strokeDasharray={RING_CIRCUMFERENCE}
              strokeDashoffset={RING_CIRCUMFERENCE * (1 - weeklyPct / 100)}
              strokeLinecap="round"
            />
          </Svg>
          <StitchText variant="labelMd" color={stitchColors.lightOnPrimary} style={styles.ringLabel}>
            {weeklyPct}%
          </StitchText>
        </View>
      </View>

      <Card style={styles.sectionCard}>
        <StitchText variant="titleMd">Weekly activity</StitchText>
        <View style={styles.activityGrid}>
          {WEEKDAY_LABELS.map((label, i) => (
            <View key={`${label}-${i}`} style={styles.activityCol}>
              <View
                style={[
                  styles.activityBar,
                  {
                    height: 8 + (weeklyActivity[i] / activityMax) * 44,
                    backgroundColor:
                      weeklyActivity[i] > 0
                        ? i === todayIndex
                          ? stitchColors.accent
                          : stitchColors.secondary
                        : stitchColors.lightSurfaceVariant,
                  },
                ]}
              />
              <StitchText
                variant="bodySm"
                color={
                  i === todayIndex
                    ? stitchColors.lightPrimary
                    : stitchColors.lightOnSurfaceVariant
                }
              >
                {label}
              </StitchText>
            </View>
          ))}
        </View>
      </Card>

      <SectionHeading
        title={`Active tasks (${active.length})`}
        actionLabel={props.showForm ? 'Close form' : '+ Add'}
        onAction={props.onToggleForm}
        actionExpanded={props.showForm}
      />
      {props.showForm ? <AddActionForm {...props} /> : null}
      {active.length === 0 && !props.showForm ? (
        <EmptyRow text="No active tasks right now." />
      ) : (
        active.map((action) => (
          <ActionRow
            key={action.id}
            action={action}
            busyId={props.busyId}
            onComplete={() => void props.onComplete(action)}
            onSkip={() => void props.onSkip(action)}
            onDelete={() => props.onDelete(action)}
          />
        ))
      )}

      {completed.length > 0 ? (
        <>
          <SectionHeading title={`Completed (${completed.length})`} />
          {completed.map((action) => (
            <CompletedRow
              key={action.id}
              action={action}
              busyId={props.busyId}
              onReopen={() => void props.onComplete(action)}
            />
          ))}
        </>
      ) : null}

      {upcoming.length > 0 ? (
        <>
          <SectionHeading title="Upcoming" />
          {upcoming.map((action) => (
            <UpcomingRow key={action.id} action={action} />
          ))}
        </>
      ) : null}

      {skipped.length > 0 ? (
        <>
          <SectionHeading title={`Skipped (${skipped.length})`} />
          {skipped.map((action) => (
            <SkippedRow
              key={action.id}
              action={action}
              busyId={props.busyId}
              onReopen={() => void props.onSkip(action)}
              onDelete={() => props.onDelete(action)}
            />
          ))}
        </>
      ) : null}
    </>
  );
}

function SectionHeading({
  title,
  actionLabel,
  onAction,
  actionExpanded,
}: {
  title: string;
  actionLabel?: string;
  onAction?: () => void;
  actionExpanded?: boolean;
}) {
  return (
    <View style={styles.sectionHeadingRow}>
      <View accessibilityRole="header">
        <StitchText variant="headlineSm">{title}</StitchText>
      </View>
      {actionLabel && onAction ? (
        <Pressable
          onPress={onAction}
          style={({ pressed }) => [styles.sectionAction, pressed && styles.pressed]}
          accessibilityRole="button"
          accessibilityLabel={actionLabel}
          accessibilityState={{ expanded: actionExpanded }}
        >
          <StitchText variant="labelMd" color={stitchColors.tealText}>
            {actionLabel}
          </StitchText>
        </Pressable>
      ) : null}
    </View>
  );
}

function ActionRow({
  action,
  busyId,
  onComplete,
  onSkip,
  onDelete,
}: {
  action: CreditActionDto;
  busyId: string | null;
  onComplete: () => void;
  onSkip: () => void;
  onDelete: () => void;
}) {
  const isOverdue = Boolean(action.targetDate && dayKeyFromIso(`${action.targetDate}T00:00:00`) < Date.now());
  return (
    <Card style={styles.taskCard}>
      <View style={styles.taskRow}>
        <Pressable
          onPress={onComplete}
          disabled={busyId === action.id}
          style={[styles.circle, busyId === action.id && styles.pressed]}
          accessibilityRole="checkbox"
          accessibilityLabel={`Mark ${action.title} complete`}
          accessibilityState={{ checked: false, disabled: busyId === action.id }}
        >
          <View style={styles.circleInner} />
        </Pressable>
        <View style={styles.taskText}>
          <StitchText variant="titleMd">{action.title}</StitchText>
          <StitchText variant="bodySm" color={stitchColors.lightOnSurfaceVariant}>
            {PRIORITY_LABELS[action.priority]}
            {action.targetDate
              ? ` • ${isOverdue ? 'Overdue ' : 'Due '}${formatShortDate(action.targetDate)}`
              : ''}
          </StitchText>
        </View>
      </View>
      <View style={styles.taskActions}>
        <RowButton label="Skip" onPress={onSkip} disabled={busyId === action.id} />
        <RowButton label="Delete" tone="danger" onPress={onDelete} disabled={busyId === action.id} />
      </View>
    </Card>
  );
}

function CompletedRow({
  action,
  busyId,
  onReopen,
}: {
  action: CreditActionDto;
  busyId: string | null;
  onReopen: () => void;
}) {
  return (
    <Card variant="muted" style={styles.taskCard}>
      <View style={styles.taskRow}>
        <Icon name="check_circle" size={24} color={stitchColors.success} />
        <View style={styles.taskText}>
          <StitchText variant="bodyMd" style={styles.doneTitle}>
            {action.title}
          </StitchText>
          <StitchText variant="bodySm" color={stitchColors.lightOnSurfaceVariant}>
            Completed {action.completedAt ? formatShortDate(action.completedAt) : ''}
          </StitchText>
        </View>
        <RowButton label="Reopen" onPress={onReopen} disabled={busyId === action.id} />
      </View>
    </Card>
  );
}

function UpcomingRow({ action }: { action: CreditActionDto }) {
  return (
    <Card style={styles.taskCard}>
      <View style={styles.taskRow}>
        <View style={styles.taskText}>
          <StitchText variant="titleMd">{action.title}</StitchText>
          <StitchText variant="bodySm" color={stitchColors.lightOnSurfaceVariant}>
            Scheduled {action.targetDate ? formatShortDate(action.targetDate) : ''}
          </StitchText>
        </View>
        <Pill label="Upcoming" tone="neutral" />
      </View>
    </Card>
  );
}

function SkippedRow({
  action,
  busyId,
  onReopen,
  onDelete,
}: {
  action: CreditActionDto;
  busyId: string | null;
  onReopen: () => void;
  onDelete: () => void;
}) {
  return (
    <Card style={styles.taskCard}>
      <View style={styles.taskRow}>
        <View style={styles.taskText}>
          <StitchText variant="bodyMd">{action.title}</StitchText>
          <StitchText variant="bodySm" color={stitchColors.lightOnSurfaceVariant}>
            Skipped
          </StitchText>
        </View>
        <RowButton label="Reopen" onPress={onReopen} disabled={busyId === action.id} />
        <RowButton label="Delete" tone="danger" onPress={onDelete} disabled={busyId === action.id} />
      </View>
    </Card>
  );
}

function EmptyRow({ text }: { text: string }) {
  return (
    <StitchText variant="bodySm" color={stitchColors.lightOnSurfaceVariant}>
      {text}
    </StitchText>
  );
}

function RowButton({
  label,
  onPress,
  disabled,
  tone,
}: {
  label: string;
  onPress: () => void;
  disabled?: boolean;
  tone?: 'danger';
}) {
  return (
    <Pressable
      onPress={onPress}
      disabled={disabled}
      style={({ pressed }) => [styles.rowBtn, pressed && styles.pressed, disabled && styles.btnDisabled]}
      accessibilityRole="button"
      accessibilityLabel={`${label} action`}
      accessibilityState={{ disabled }}
    >
      <StitchText variant="labelSm" color={tone === 'danger' ? stitchColors.dangerText : stitchColors.tealText}>
        {label}
      </StitchText>
    </Pressable>
  );
}

function AddActionForm(props: ActionSectionsProps) {
  const { draft } = props;
  return (
    <Card style={styles.formCard}>
      <TextInput
        value={draft.title}
        onChangeText={props.setTitle}
        placeholder="Action title (e.g., Pay card before due date)"
        placeholderTextColor={stitchColors.lightOnSurfaceVariant}
        style={styles.input}
        accessibilityLabel="Action title"
      />
      <StitchText variant="labelSm" color={stitchColors.lightOnSurfaceVariant}>
        CATEGORY
      </StitchText>
      <View style={styles.chipRow} accessibilityRole="radiogroup">
        {CATEGORY_OPTIONS.map((opt) => {
          const isActive = draft.category === opt.value;
          return (
            <Pressable
              key={opt.value}
              onPress={() => props.setCategory(opt.value)}
              style={[styles.chip, isActive && styles.chipActive]}
              accessibilityRole="radio"
              accessibilityLabel={opt.label}
              accessibilityState={{ checked: isActive }}
            >
              <StitchText variant="labelSm" color={isActive ? stitchColors.lightOnPrimary : stitchColors.lightOnSurface}>
                {opt.label}
              </StitchText>
            </Pressable>
          );
        })}
      </View>
      <StitchText variant="labelSm" color={stitchColors.lightOnSurfaceVariant}>
        PRIORITY
      </StitchText>
      <View style={styles.chipRow} accessibilityRole="radiogroup">
        {PRIORITY_OPTIONS.map((p) => {
          const isActive = draft.priority === p;
          return (
            <Pressable
              key={p}
              onPress={() => props.setPriority(p)}
              style={[styles.chip, isActive && styles.chipActive]}
              accessibilityRole="radio"
              accessibilityLabel={`Priority ${p}`}
              accessibilityState={{ checked: isActive }}
            >
              <StitchText variant="labelSm" color={isActive ? stitchColors.lightOnPrimary : stitchColors.lightOnSurface}>
                {p}
              </StitchText>
            </Pressable>
          );
        })}
      </View>
      <TextInput
        value={draft.targetDate}
        onChangeText={props.setTargetDate}
        placeholder="Target date (YYYY-MM-DD, optional)"
        placeholderTextColor={stitchColors.lightOnSurfaceVariant}
        maxLength={10}
        style={styles.input}
        accessibilityLabel="Target date"
      />
      <TextInput
        value={draft.note}
        onChangeText={props.setNote}
        placeholder="Note (optional)"
        placeholderTextColor={stitchColors.lightOnSurfaceVariant}
        style={styles.input}
        accessibilityLabel="Action note"
        multiline
      />
      <Pressable
        disabled={props.saving}
        onPress={() => void props.onSave()}
        style={[styles.addBtn, props.saving && styles.btnDisabled]}
        accessibilityRole="button"
        accessibilityLabel="Save new action"
        accessibilityState={{ disabled: props.saving, busy: props.saving }}
      >
        <StitchText variant="labelLg" color={stitchColors.onAccent}>
          {props.saving ? 'Saving…' : 'Save action'}
        </StitchText>
      </Pressable>
    </Card>
  );
}

const styles = StyleSheet.create({
  body: { paddingBottom: stitchSpacing.section, paddingHorizontal: stitchLayout.pageMargin, gap: stitchSpacing.section },
  pressed: { opacity: 0.72 },
  btnDisabled: { opacity: 0.55 },
  headerChip: {
    minHeight: stitchSpacing.xl + 12,
    paddingHorizontal: stitchSpacing.md,
    paddingVertical: stitchSpacing.xs,
    borderRadius: stitchRadius.full,
    borderWidth: 1,
    borderColor: stitchColors.lightOutlineVariant,
    backgroundColor: stitchColors.lightSurface,
    alignItems: 'center',
    justifyContent: 'center',
  },
  progressCard: {
    borderRadius: stitchRadius.xl,
    backgroundColor: stitchColors.lightPrimary,
    padding: stitchSpacing.xl,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: stitchSpacing.lg,
  },
  progressText: { flex: 1, gap: stitchSpacing.xs, minWidth: 0 },
  ringWrap: { width: 64, height: 64, alignItems: 'center', justifyContent: 'center' },
  ringSvg: { transform: [{ rotate: '-90deg' }] },
  ringLabel: { position: 'absolute' },
  sectionCard: { padding: stitchSpacing.lg, gap: stitchSpacing.md },
  sectionHeadingRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: stitchSpacing.md,
  },
  sectionAction: { minHeight: 32, justifyContent: 'center', paddingHorizontal: stitchSpacing.xs },
  activityGrid: {
    flexDirection: 'row',
    gap: stitchSpacing.sm,
    alignItems: 'flex-end',
    height: 84,
  },
  activityCol: { flex: 1, alignItems: 'center', gap: stitchSpacing.xs },
  activityBar: { width: '100%', borderRadius: stitchRadius.sm },
  taskCard: { padding: stitchSpacing.lg, gap: stitchSpacing.sm },
  taskRow: { flexDirection: 'row', alignItems: 'center', gap: stitchSpacing.md },
  taskText: { flex: 1, gap: 2, minWidth: 0 },
  circle: {
    width: 24,
    height: 24,
    borderRadius: stitchRadius.full,
    borderWidth: 2,
    borderColor: stitchColors.secondary,
    alignItems: 'center',
    justifyContent: 'center',
  },
  circleInner: { width: 10, height: 10, borderRadius: stitchRadius.full },
  taskActions: { flexDirection: 'row', justifyContent: 'flex-end', gap: stitchSpacing.sm },
  rowBtn: {
    minHeight: 32,
    paddingHorizontal: stitchSpacing.md,
    paddingVertical: stitchSpacing.xs,
    borderRadius: stitchRadius.full,
    borderWidth: 1,
    borderColor: stitchColors.lightOutlineVariant,
    backgroundColor: stitchColors.lightSurface,
    alignItems: 'center',
    justifyContent: 'center',
  },
  doneTitle: { textDecorationLine: 'line-through' },
  formCard: { padding: stitchSpacing.lg, gap: stitchSpacing.md },
  chipRow: { flexDirection: 'row', flexWrap: 'wrap', gap: stitchSpacing.sm },
  chip: {
    paddingHorizontal: stitchSpacing.md,
    paddingVertical: stitchSpacing.xs + 2,
    borderRadius: stitchRadius.full,
    borderWidth: 1,
    borderColor: stitchColors.lightOutlineVariant,
    backgroundColor: stitchColors.lightSurface,
  },
  chipActive: { backgroundColor: stitchColors.lightPrimary, borderColor: stitchColors.lightPrimary },
  input: {
    minHeight: 44,
    borderWidth: 1,
    borderColor: stitchColors.lightOutlineVariant,
    borderRadius: stitchRadius.sm,
    paddingHorizontal: stitchSpacing.md,
    paddingVertical: 10,
    color: stitchColors.lightOnSurface,
    backgroundColor: stitchColors.lightSurface,
  },
  addBtn: {
    minHeight: 44,
    borderRadius: stitchRadius.sm,
    paddingHorizontal: stitchSpacing.lg,
    backgroundColor: stitchColors.accent,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
