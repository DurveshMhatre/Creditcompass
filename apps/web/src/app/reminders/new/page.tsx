'use client';

import { useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import type { CreateReminderInput } from '@creditcompass/contracts';
import { AppShell } from '@/components/AppShell';
import { createWebApiClient, getWebApiErrorMessage } from '@/lib/api';

export default function CreateReminderPage() {
  const router = useRouter();
  const [title, setTitle] = useState('');
  const [reminderType, setReminderType] = useState<CreateReminderInput['reminderType']>('payment_due');
  const [nextDueDate, setNextDueDate] = useState(new Date().toISOString().slice(0, 10));
  const [recurrence, setRecurrence] = useState<CreateReminderInput['recurrence']>('monthly');
  const [remindDaysBefore, setRemindDaysBefore] = useState('5');
  const [amountRupees, setAmountRupees] = useState('');
  const [autopayEnabled, setAutopayEnabled] = useState(false);
  const [note, setNote] = useState('');
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setSaving(true);
    setError(null);
    try {
      let amountPaise: string | null = null;
      if (amountRupees.trim()) {
        const num = Number(amountRupees.trim());
        if (!Number.isFinite(num) || num < 0) {
          throw new Error('Amount must be a non-negative INR number.');
        }
        amountPaise = Math.round(num * 100).toString();
      }
      const lead = Number(remindDaysBefore);
      if (!Number.isInteger(lead) || lead < 0 || lead > 30) {
        throw new Error('Lead days must be an integer between 0 and 30.');
      }

      const client = createWebApiClient();
      await client.createReminder({
        title: title.trim(),
        reminderType,
        nextDueDate,
        recurrence,
        remindDaysBefore: lead,
        amountPaise,
        autopayEnabled,
        note: note.trim() ? note.trim() : null,
      });
      router.push('/reminders');
    } catch (err) {
      setError(getWebApiErrorMessage(err, 'Unable to create reminder.'));
    } finally {
      setSaving(false);
    }
  }

  return (
    <AppShell
      title="Create Reminder"
      subtitle="Persistent date-based reminders trigger in-app notifications automatically when within your lead window."
    >
      <div className="max-w-2xl">
        <form onSubmit={(e) => void handleSubmit(e)} className="bg-surface border border-border rounded-lg p-lg flex flex-col gap-md">
          {error && (
            <div role="alert" className="bg-danger-container text-on-danger-container border border-danger rounded-md p-md text-body-md">
              {error}
            </div>
          )}

          <div className="flex flex-col gap-xs">
            <label htmlFor="rem-title" className="font-label text-label-md text-on-surface">Reminder title</label>
            <input
              id="rem-title"
              required
              minLength={2}
              maxLength={160}
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="e.g., Card statement closing check"
              className="rounded border border-border bg-surface px-md py-sm text-body-md text-on-surface"
            />
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-md">
            <div className="flex flex-col gap-xs">
              <label htmlFor="rem-type" className="font-label text-label-md text-on-surface">Type</label>
              <select
                id="rem-type"
                value={reminderType}
                onChange={(e) => setReminderType(e.target.value as CreateReminderInput['reminderType'])}
                className="rounded border border-border bg-surface px-md py-sm text-body-md text-on-surface"
              >
                <option value="payment_due">Payment due</option>
                <option value="statement_closing">Statement closing</option>
                <option value="emi_due">EMI due</option>
                <option value="credit_check_in">Monthly credit check-in</option>
                <option value="custom">Custom</option>
              </select>
            </div>
            <div className="flex flex-col gap-xs">
              <label htmlFor="rem-date" className="font-label text-label-md text-on-surface">Next due date</label>
              <input
                id="rem-date"
                type="date"
                required
                value={nextDueDate}
                onChange={(e) => setNextDueDate(e.target.value)}
                className="rounded border border-border bg-surface px-md py-sm text-body-md text-on-surface"
              />
            </div>
            <div className="flex flex-col gap-xs">
              <label htmlFor="rem-rec" className="font-label text-label-md text-on-surface">Recurrence</label>
              <select
                id="rem-rec"
                value={recurrence}
                onChange={(e) => setRecurrence(e.target.value as CreateReminderInput['recurrence'])}
                className="rounded border border-border bg-surface px-md py-sm text-body-md text-on-surface"
              >
                <option value="monthly">Monthly</option>
                <option value="weekly">Weekly</option>
                <option value="once">One-time</option>
              </select>
            </div>
            <div className="flex flex-col gap-xs">
              <label htmlFor="rem-lead" className="font-label text-label-md text-on-surface">Remind days before (0–30)</label>
              <input
                id="rem-lead"
                type="number"
                min={0}
                max={30}
                value={remindDaysBefore}
                onChange={(e) => setRemindDaysBefore(e.target.value)}
                className="rounded border border-border bg-surface px-md py-sm text-body-md text-on-surface"
              />
            </div>
            <div className="flex flex-col gap-xs">
              <label htmlFor="rem-amt" className="font-label text-label-md text-on-surface">Expected amount in INR (optional)</label>
              <input
                id="rem-amt"
                type="number"
                min={0}
                step="0.01"
                value={amountRupees}
                onChange={(e) => setAmountRupees(e.target.value)}
                placeholder="e.g., 4500"
                className="rounded border border-border bg-surface px-md py-sm text-body-md text-on-surface"
              />
            </div>
            <div className="flex items-end pb-sm">
              <label className="inline-flex items-center gap-sm cursor-pointer font-label text-label-md text-on-surface">
                <input
                  type="checkbox"
                  checked={autopayEnabled}
                  onChange={(e) => setAutopayEnabled(e.target.checked)}
                  className="rounded border-outline text-primary focus:ring-primary"
                />
                <span>Autopay is enabled for this bill</span>
              </label>
            </div>
          </div>

          <div className="flex flex-col gap-xs">
            <label htmlFor="rem-note" className="font-label text-label-md text-on-surface">Note (optional)</label>
            <input
              id="rem-note"
              maxLength={400}
              value={note}
              onChange={(e) => setNote(e.target.value)}
              placeholder="Never store card numbers or passwords"
              className="rounded border border-border bg-surface px-md py-sm text-body-md text-on-surface"
            />
          </div>

          <div className="flex justify-between items-center pt-sm border-t border-border">
            <Link href="/reminders" className="font-label text-label-lg text-on-surface-variant hover:text-on-surface">
              Cancel
            </Link>
            <button
              type="submit"
              disabled={saving}
              className="px-md py-sm rounded bg-primary text-on-primary font-label text-label-lg disabled:opacity-60"
            >
              {saving ? 'Saving...' : 'Save reminder'}
            </button>
          </div>
        </form>
      </div>
    </AppShell>
  );
}
