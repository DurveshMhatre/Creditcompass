'use client';

import { useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import type { ReminderDto } from '@creditcompass/contracts';
import { createMoneyPaise, formatINR } from '@creditcompass/domain';
import { AppShell } from '@/components/AppShell';
import { createWebApiClient, getWebApiErrorMessage } from '@/lib/api';

export default function RemindersPage() {
  const [items, setItems] = useState<ReminderDto[]>([]);
  const [filter, setFilter] = useState<'all' | 'active' | 'completed'>('all');
  const [loading, setLoading] = useState(true);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const getClient = useCallback(() => createWebApiClient(), []);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      setItems(await getClient().listReminders());
    } catch (err) {
      setError(getWebApiErrorMessage(err, 'Unable to load reminders.'));
    } finally {
      setLoading(false);
    }
  }, [getClient]);

  useEffect(() => {
    void load();
  }, [load]);

  async function markPaid(rem: ReminderDto) {
    setBusyId(rem.id);
    setError(null);
    try {
      await getClient().updateReminder(rem.id, {
        markPaid: true,
        expectedVersion: rem.version,
      });
      await load();
    } catch (err) {
      setError(getWebApiErrorMessage(err, 'Unable to update reminder.'));
    } finally {
      setBusyId(null);
    }
  }

  async function remove(id: string) {
    setBusyId(id);
    setError(null);
    try {
      await getClient().deleteReminder(id);
      await load();
    } catch (err) {
      setError(getWebApiErrorMessage(err, 'Unable to delete reminder.'));
    } finally {
      setBusyId(null);
    }
  }

  const today = new Date().toISOString().slice(0, 10);
  const upcomingCount = items.filter((r) => {
    if (r.status !== 'active') return false;
    const diff = (Date.parse(`${r.nextDueDate}T00:00:00Z`) - Date.parse(`${today}T00:00:00Z`)) / 86_400_000;
    return diff <= 14;
  }).length;
  const autopayCount = items.filter((r) => r.status === 'active' && r.autopayEnabled).length;
  const activeCount = items.filter((r) => r.status === 'active').length;
  const visible = items.filter((r) => (filter === 'all' ? true : r.status === filter));

  return (
    <AppShell
      title="Reminders"
      subtitle="Stay ahead of statement closing dates, due dates, and monthly credit check-ins."
    >
      <div className="flex flex-wrap justify-end gap-sm">
        <Link
          href="/notifications"
          className="inline-flex items-center gap-xs px-md py-sm rounded border border-border bg-surface text-on-surface font-label text-label-md hover:bg-background"
        >
          <span className="material-symbols-outlined text-[18px]" aria-hidden="true">notifications</span>
          <span>Notifications</span>
        </Link>
        <Link
          href="/reminders/new"
          className="inline-flex items-center gap-xs px-md py-sm rounded bg-primary text-on-primary font-label text-label-lg hover:opacity-95"
        >
          <span className="material-symbols-outlined text-[18px]" aria-hidden="true">add_alert</span>
          <span>Create reminder</span>
        </Link>
      </div>

      {/* Summary Strip (Stitch 19._reminders parity, real counts) */}
      <section className="grid grid-cols-1 md:grid-cols-3 gap-lg items-stretch">
        <article className="bg-surface border border-border rounded-lg p-lg flex flex-col justify-between gap-xs">
          <span className="font-label text-label-md text-on-surface-variant">Upcoming (next 14 days)</span>
          <span className="font-headline text-headline-lg text-primary tabular-nums">{upcomingCount}</span>
        </article>
        <article className="bg-surface border border-border rounded-lg p-lg flex flex-col justify-between gap-xs">
          <span className="font-label text-label-md text-on-surface-variant">Autopay marked enabled</span>
          <span className="font-headline text-headline-lg text-primary tabular-nums">
            {autopayCount} of {activeCount}
          </span>
        </article>
        <article className="bg-surface border border-border rounded-lg p-lg flex flex-col justify-between gap-xs">
          <span className="font-label text-label-md text-on-surface-variant">Delivery channels</span>
          <span className="font-title text-title-md text-secondary-text">In-app active</span>
          <span className="font-body text-body-sm text-on-surface-variant">Email &amp; push providers pending</span>
        </article>
      </section>

      {error && (
        <div role="alert" className="bg-danger-container text-on-danger-container border border-danger rounded-md p-md text-body-md">
          {error}
        </div>
      )}

      <section className="bg-surface border border-border rounded-lg flex flex-col overflow-hidden">
        <div className="p-md lg:px-lg border-b border-border flex flex-wrap items-center justify-between gap-md">
          <h2 className="font-title text-title-md text-on-surface">Scheduled reminders ({items.length})</h2>
          <div className="flex items-center gap-xs">
            {(['all', 'active', 'completed'] as const).map((tab) => (
              <button
                key={tab}
                type="button"
                onClick={() => setFilter(tab)}
                className={`px-md py-xs rounded font-label text-label-md capitalize ${
                  filter === tab
                    ? 'bg-primary text-on-primary'
                    : 'bg-background text-on-surface-variant hover:text-on-surface'
                }`}
              >
                {tab}
              </button>
            ))}
          </div>
        </div>

        {loading ? (
          <div className="p-xl text-on-surface-variant">Loading reminders...</div>
        ) : visible.length === 0 ? (
          <div className="p-xl text-center flex flex-col items-center gap-sm">
            <span className="material-symbols-outlined text-[32px] text-on-surface-variant" aria-hidden="true">event</span>
            <p className="font-title text-title-md text-on-surface">No reminders scheduled</p>
            <p className="font-body text-body-md text-on-surface-variant">
              Create a persistent due-date or statement check-in reminder to receive in-app alerts.
            </p>
          </div>
        ) : (
          <div className="divide-y divide-border">
            {visible.map((rem) => (
              <div key={rem.id} className="p-lg flex flex-col sm:flex-row sm:items-center justify-between gap-md">
                <div className="flex flex-col gap-xs">
                  <div className="flex flex-wrap items-center gap-sm">
                    <span className="font-label text-label-lg text-on-surface">{rem.title}</span>
                    {rem.autopayEnabled && (
                      <span className="font-label text-label-md bg-primary-container text-on-primary-container px-sm py-xs rounded-full">
                        Autopay active
                      </span>
                    )}
                    <span
                      className={`font-label text-label-md px-sm py-xs rounded-full capitalize ${
                        rem.status === 'completed'
                          ? 'bg-success-container text-on-success-container'
                          : 'bg-warning-container text-on-warning-container'
                      }`}
                    >
                      {rem.status}
                    </span>
                  </div>
                  <span className="font-body text-body-sm text-on-surface-variant tabular-nums">
                    Next date: {rem.nextDueDate} · {rem.recurrence} · Remind {rem.remindDaysBefore}d before
                    {rem.amountPaise !== null ? ` · ${formatINR(createMoneyPaise(BigInt(rem.amountPaise)))}` : ''}
                  </span>
                  {rem.note && <span className="font-body text-body-sm text-on-surface-variant">{rem.note}</span>}
                </div>

                <div className="flex items-center gap-sm shrink-0">
                  {rem.status === 'active' && (
                    <button
                      type="button"
                      disabled={busyId === rem.id}
                      onClick={() => void markPaid(rem)}
                      className="px-md py-xs rounded border border-border bg-surface font-label text-label-md text-on-surface hover:bg-background disabled:opacity-60"
                    >
                      {rem.recurrence === 'once' ? 'Mark completed' : 'Mark paid (advance)'}
                    </button>
                  )}
                  <button
                    type="button"
                    disabled={busyId === rem.id}
                    onClick={() => void remove(rem.id)}
                    className="font-label text-label-md text-danger hover:underline disabled:opacity-60"
                  >
                    Delete
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}
      </section>
    </AppShell>
  );
}
