'use client';

import { useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import type {
  ActionCountsDto,
  ActionHistoryEntryDto,
  CreditActionDto,
} from '@creditcompass/contracts';
import { AppShell } from '@/components/AppShell';
import { createWebApiClient, getWebApiErrorMessage } from '@/lib/api';

const CATEGORY_LABELS: Record<CreditActionDto['category'], string> = {
  credit_utilisation: 'Credit Utilisation',
  payment_habits: 'Payment Habits',
  credit_report: 'Credit Report',
  credit_enquiries: 'Credit Enquiries',
  overdue_payments: 'Overdue Payments',
  credit_education: 'Credit Education',
  general: 'General Habit',
};

const EMPTY_COUNTS: ActionCountsDto = { all: 0, open: 0, completed: 0, skipped: 0, overdue: 0 };

export default function ActionTrackerPage() {
  const [items, setItems] = useState<CreditActionDto[]>([]);
  const [counts, setCounts] = useState<ActionCountsDto>(EMPTY_COUNTS);
  const [filter, setFilter] = useState<'all' | 'open' | 'completed' | 'skipped'>('all');
  const [showForm, setShowForm] = useState(false);
  const [title, setTitle] = useState('');
  const [category, setCategory] = useState<CreditActionDto['category']>('credit_utilisation');
  const [priority, setPriority] = useState<CreditActionDto['priority']>('medium');
  const [targetDate, setTargetDate] = useState('');
  const [note, setNote] = useState('');
  const [loading, setLoading] = useState(true);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [historyMap, setHistoryMap] = useState<Record<string, ActionHistoryEntryDto[]>>({});
  const [openHistoryId, setOpenHistoryId] = useState<string | null>(null);

  const getClient = useCallback(() => createWebApiClient(), []);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await getClient().listActions(filter);
      setItems(res.items);
      setCounts(res.counts);
    } catch (err) {
      setError(getWebApiErrorMessage(err, 'Unable to load action tracker.'));
    } finally {
      setLoading(false);
    }
  }, [getClient, filter]);

  useEffect(() => {
    void load();
  }, [load]);

  async function handleCreate(e: React.FormEvent) {
    e.preventDefault();
    if (title.trim().length < 2) return;
    setSaving(true);
    setError(null);
    try {
      await getClient().createAction({
        title: title.trim(),
        category,
        priority,
        targetDate: targetDate ? targetDate : null,
        note: note.trim() ? note.trim() : null,
      });
      setTitle('');
      setTargetDate('');
      setNote('');
      setShowForm(false);
      await load();
    } catch (err) {
      setError(getWebApiErrorMessage(err, 'Unable to save action.'));
    } finally {
      setSaving(false);
    }
  }

  async function toggleComplete(action: CreditActionDto) {
    setBusyId(action.id);
    setError(null);
    try {
      const nextStatus = action.status === 'completed' ? 'in_progress' : 'completed';
      await getClient().updateAction(action.id, {
        status: nextStatus,
        expectedVersion: action.version,
      });
      await load();
    } catch (err) {
      setError(getWebApiErrorMessage(err, 'Unable to update action.'));
    } finally {
      setBusyId(null);
    }
  }

  async function handleDelete(action: CreditActionDto) {
    setBusyId(action.id);
    setError(null);
    try {
      await getClient().deleteAction(action.id);
      await load();
    } catch (err) {
      setError(getWebApiErrorMessage(err, 'Unable to delete action.'));
    } finally {
      setBusyId(null);
    }
  }

  async function toggleHistory(actionId: string) {
    if (openHistoryId === actionId) {
      setOpenHistoryId(null);
      return;
    }
    setOpenHistoryId(actionId);
    try {
      const rows = await getClient().listActionHistory(actionId);
      setHistoryMap((prev) => ({ ...prev, [actionId]: rows }));
    } catch (err) {
      setError(getWebApiErrorMessage(err, 'Unable to load history.'));
    }
  }

  return (
    <AppShell
      title="Action Tracker"
      subtitle="Track your real credit-building habits and steps converted from Recommendations."
    >
      <div className="flex justify-end">
        <button
          type="button"
          onClick={() => setShowForm((v) => !v)}
          className="inline-flex items-center gap-xs px-md py-sm rounded bg-primary text-on-primary font-label text-label-lg hover:opacity-95"
        >
          <span className="material-symbols-outlined text-[18px]" aria-hidden="true">
            {showForm ? 'close' : 'add'}
          </span>
          <span>{showForm ? 'Close form' : 'Add habit action'}</span>
        </button>
      </div>

      {/* Real KPI Row (matches Stitch 16._action_tracker) */}
      <section className="grid grid-cols-1 md:grid-cols-3 gap-lg items-stretch">
        <article className="bg-surface border border-border rounded-lg p-lg flex flex-col justify-between gap-xs">
          <span className="font-label text-label-md text-on-surface-variant">Open actions</span>
          <div className="flex items-baseline justify-between gap-sm">
            <span className="font-headline text-headline-lg text-primary tabular-nums">{counts.open}</span>
            <span className="font-label text-label-md bg-warning-container text-on-warning-container px-sm py-xs rounded-full">
              Active
            </span>
          </div>
        </article>
        <article className="bg-surface border border-border rounded-lg p-lg flex flex-col justify-between gap-xs">
          <span className="font-label text-label-md text-on-surface-variant">Completed</span>
          <div className="flex items-baseline justify-between gap-sm">
            <span className="font-headline text-headline-lg text-primary tabular-nums">{counts.completed}</span>
            <span className="font-label text-label-md bg-success-container text-on-success-container px-sm py-xs rounded-full">
              Done
            </span>
          </div>
        </article>
        <article className="bg-surface border border-border rounded-lg p-lg flex flex-col justify-between gap-xs">
          <span className="font-label text-label-md text-on-surface-variant">Overdue target date</span>
          <div className="flex items-baseline justify-between gap-sm">
            <span className="font-headline text-headline-lg text-primary tabular-nums">{counts.overdue}</span>
            <span className="font-label text-label-md bg-primary-container text-on-primary-container px-sm py-xs rounded-full">
              Tracked
            </span>
          </div>
        </article>
      </section>

      {error && (
        <div role="alert" className="bg-danger-container text-on-danger-container border border-danger rounded-md p-md text-body-md">
          {error}
        </div>
      )}

      {showForm && (
        <form onSubmit={(e) => void handleCreate(e)} className="bg-surface border border-border rounded-lg p-lg flex flex-col gap-md">
          <h2 className="font-title text-title-md text-on-surface">New habit action</h2>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-md">
            <div className="md:col-span-2 flex flex-col gap-xs">
              <label htmlFor="action-title" className="font-label text-label-md text-on-surface">Action description</label>
              <input
                id="action-title"
                required
                minLength={2}
                maxLength={160}
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder="e.g., Pay card balance below 30% before statement closing"
                className="rounded border border-border bg-surface px-md py-sm text-body-md text-on-surface focus:border-primary focus:outline-none"
              />
            </div>
            <div className="flex flex-col gap-xs">
              <label htmlFor="action-cat" className="font-label text-label-md text-on-surface">Category</label>
              <select
                id="action-cat"
                value={category}
                onChange={(e) => setCategory(e.target.value as CreditActionDto['category'])}
                className="rounded border border-border bg-surface px-md py-sm text-body-md text-on-surface"
              >
                {Object.entries(CATEGORY_LABELS).map(([k, label]) => (
                  <option key={k} value={k}>{label}</option>
                ))}
              </select>
            </div>
            <div className="flex flex-col gap-xs">
              <label htmlFor="action-pri" className="font-label text-label-md text-on-surface">Priority</label>
              <select
                id="action-pri"
                value={priority}
                onChange={(e) => setPriority(e.target.value as CreditActionDto['priority'])}
                className="rounded border border-border bg-surface px-md py-sm text-body-md text-on-surface"
              >
                <option value="high">High</option>
                <option value="medium">Medium</option>
                <option value="low">Low</option>
              </select>
            </div>
            <div className="flex flex-col gap-xs">
              <label htmlFor="action-date" className="font-label text-label-md text-on-surface">Target date (optional)</label>
              <input
                id="action-date"
                type="date"
                value={targetDate}
                onChange={(e) => setTargetDate(e.target.value)}
                className="rounded border border-border bg-surface px-md py-sm text-body-md text-on-surface"
              />
            </div>
            <div className="flex flex-col gap-xs">
              <label htmlFor="action-note" className="font-label text-label-md text-on-surface">Note (optional)</label>
              <input
                id="action-note"
                maxLength={500}
                value={note}
                onChange={(e) => setNote(e.target.value)}
                placeholder="Avoid card numbers or passwords"
                className="rounded border border-border bg-surface px-md py-sm text-body-md text-on-surface"
              />
            </div>
          </div>
          <div className="flex justify-end gap-sm">
            <button
              type="button"
              onClick={() => setShowForm(false)}
              className="px-md py-sm rounded border border-border bg-surface font-label text-label-md text-on-surface"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={saving}
              className="px-md py-sm rounded bg-primary text-on-primary font-label text-label-lg disabled:opacity-60"
            >
              {saving ? 'Saving...' : 'Save action'}
            </button>
          </div>
        </form>
      )}

      {/* Filter Tabs & List */}
      <section className="bg-surface border border-border rounded-lg flex flex-col">
        <div className="p-md lg:px-lg border-b border-border flex flex-wrap items-center justify-between gap-md">
          <div className="flex flex-wrap items-center gap-xs" role="tablist" aria-label="Filter actions">
            {([
              { id: 'all', label: `All (${counts.all})` },
              { id: 'open', label: `Open (${counts.open})` },
              { id: 'completed', label: `Completed (${counts.completed})` },
              { id: 'skipped', label: `Skipped (${counts.skipped})` },
            ] as const).map((tab) => (
              <button
                key={tab.id}
                type="button"
                onClick={() => setFilter(tab.id)}
                className={`px-md py-xs rounded font-label text-label-md transition-colors ${
                  filter === tab.id
                    ? 'bg-primary text-on-primary'
                    : 'bg-background text-on-surface-variant hover:text-on-surface'
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>
          <span className="font-body text-body-sm text-on-surface-variant">
            Check an item to mark complete or reopen
          </span>
        </div>

        {loading ? (
          <div className="p-xl text-on-surface-variant">Loading actions...</div>
        ) : items.length === 0 ? (
          <div className="p-xl text-center flex flex-col items-center gap-sm">
            <span className="material-symbols-outlined text-[32px] text-on-surface-variant" aria-hidden="true">checklist</span>
            <p className="font-title text-title-md text-on-surface">No actions yet</p>
            <p className="font-body text-body-md text-on-surface-variant max-w-md">
              Add a custom habit action above or convert a step directly from{' '}
              <Link href="/recommendations" className="text-secondary-text hover:underline">Recommendations</Link>.
            </p>
          </div>
        ) : (
          <div className="divide-y divide-border">
            {items.map((action) => {
              const isDone = action.status === 'completed';
              return (
                <div key={action.id} className="p-md lg:px-lg flex flex-col gap-sm">
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-md">
                    <label className="flex items-start gap-sm cursor-pointer min-w-0">
                      <input
                        type="checkbox"
                        checked={isDone}
                        disabled={busyId === action.id}
                        onChange={() => void toggleComplete(action)}
                        className="mt-1 rounded border-outline text-primary focus:ring-primary"
                      />
                      <div className="flex flex-col gap-xs min-w-0">
                        <span className={`font-label text-label-lg ${isDone ? 'line-through text-on-surface-variant' : 'text-on-surface'}`}>
                          {action.title}
                        </span>
                        <span className="font-body text-body-sm text-on-surface-variant">
                          {CATEGORY_LABELS[action.category]} · {action.priority} priority
                          {action.targetDate ? ` · Target: ${action.targetDate}` : ''}
                        </span>
                        {action.note && (
                          <span className="font-body text-body-sm text-on-surface-variant">{action.note}</span>
                        )}
                      </div>
                    </label>

                    <div className="flex flex-wrap items-center gap-sm shrink-0">
                      <span
                        className={`font-label text-label-md px-sm py-xs rounded-full capitalize ${
                          isDone
                            ? 'bg-success-container text-on-success-container'
                            : 'bg-warning-container text-on-warning-container'
                        }`}
                      >
                        {action.status.replace('_', ' ')}
                      </span>
                      {action.recommendationKey && (
                        <Link
                          href={`/recommendations/${action.recommendationKey}`}
                          className="font-label text-label-md text-secondary-text hover:underline"
                        >
                          View guide
                        </Link>
                      )}
                      <button
                        type="button"
                        onClick={() => void toggleHistory(action.id)}
                        className="font-label text-label-md text-on-surface-variant hover:text-on-surface"
                      >
                        History
                      </button>
                      <button
                        type="button"
                        disabled={busyId === action.id}
                        onClick={() => void handleDelete(action)}
                        className="font-label text-label-md text-danger hover:underline disabled:opacity-60"
                      >
                        Delete
                      </button>
                    </div>
                  </div>

                  {openHistoryId === action.id && (
                    <div className="ml-6 bg-background border border-border rounded-md p-sm flex flex-col gap-xs">
                      <span className="font-label text-label-sm text-on-surface-variant">Status history</span>
                      {(historyMap[action.id] ?? []).length === 0 ? (
                        <span className="text-body-sm text-on-surface-variant">No status entries recorded yet.</span>
                      ) : (
                        (historyMap[action.id] ?? []).map((h) => (
                          <div key={h.id} className="text-body-sm text-on-surface-variant flex flex-wrap justify-between gap-sm">
                            <span>
                              {h.fromStatus ? `${h.fromStatus.replace('_', ' ')} → ` : ''}
                              <strong className="text-on-surface">{h.toStatus.replace('_', ' ')}</strong>
                              {h.note ? ` · ${h.note}` : ''}
                            </span>
                            <span className="font-mono text-mono-sm">{h.createdAt.slice(0, 10)}</span>
                          </div>
                        ))
                      )}
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        )}
      </section>
    </AppShell>
  );
}
