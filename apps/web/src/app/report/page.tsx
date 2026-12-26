'use client';

import { useCallback, useEffect, useMemo, useState, type FormEvent } from 'react';
import type { ReportIssueCategory, ReportIssueDto, ReportIssueStatus } from '@creditcompass/contracts';
import { formatIndianDate } from '@creditcompass/domain';
import { AppShell } from '@/components/AppShell';
import {
  Icon,
  PageSection,
  SkeletonBlock,
  stitchAlertError,
  stitchBtnPrimary,
  stitchBtnSecondary,
  stitchChipDanger,
  stitchChipPrimary,
  stitchChipSuccess,
  stitchChipWarning,
  stitchInput,
  stitchLabel,
} from '@/components/StitchUI';
import { createWebApiClient, getWebApiErrorMessage } from '@/lib/api';

const STATUS_OPTIONS: Array<{ value: ReportIssueStatus; label: string }> = [
  { value: 'open', label: 'Open' },
  { value: 'under_review', label: 'Under review' },
  { value: 'resolved', label: 'Resolved' },
];

const CATEGORY_OPTIONS: Array<{ value: ReportIssueCategory; label: string }> = [
  { value: 'wrong_balance', label: 'Wrong balance' },
  { value: 'unknown_account', label: 'Unknown account' },
  { value: 'late_payment_error', label: 'Late payment error' },
  { value: 'personal_info_error', label: 'Personal info error' },
  { value: 'duplicate_entry', label: 'Duplicate entry' },
  { value: 'other', label: 'Other' },
];

function statusChip(status: ReportIssueStatus): { label: string; cls: string } {
  if (status === 'resolved') return { label: 'Resolved', cls: stitchChipSuccess };
  if (status === 'under_review') return { label: 'Under review', cls: stitchChipWarning };
  return { label: 'Open', cls: stitchChipPrimary };
}

function categoryLabel(value: ReportIssueCategory): string {
  return CATEGORY_OPTIONS.find((item) => item.value === value)?.label ?? 'Other';
}

/**
 * Report Issue Tracker — a private, internal notes workspace. CreditCompass
 * does not fetch credit reports and does not submit disputes anywhere.
 */
export default function ReportPage() {
  const [issues, setIssues] = useState<ReportIssueDto[]>([]);
  const [category, setCategory] = useState<ReportIssueCategory>('wrong_balance');
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editTitle, setEditTitle] = useState('');
  const [editDescription, setEditDescription] = useState('');
  const [editStatus, setEditStatus] = useState<ReportIssueStatus>('open');
  const [error, setError] = useState<string | null>(null);
  const [message, setMessage] = useState<string | null>(null);

  const client = useMemo(() => createWebApiClient(), []);

  const loadIssues = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      setIssues(await client.listReportIssues());
    } catch (err) {
      setError(getWebApiErrorMessage(err, 'Unable to load your tracked issues.'));
    } finally {
      setLoading(false);
    }
  }, [client]);

  useEffect(() => {
    void loadIssues();
  }, [loadIssues]);

  async function handleCreateIssue(e: FormEvent) {
    e.preventDefault();
    setError(null);
    setMessage(null);
    if (title.trim().length < 2 || description.trim().length < 2) {
      setError('Enter a title and description (at least 2 characters).');
      return;
    }
    setSaving(true);
    try {
      await client.createReportIssue({
        category,
        title: title.trim(),
        description: description.trim(),
      });
      setTitle('');
      setDescription('');
      setMessage('Issue added to your private tracker.');
      await loadIssues();
    } catch (err) {
      setError(getWebApiErrorMessage(err, 'Unable to create issue.'));
    } finally {
      setSaving(false);
    }
  }

  function startEdit(issue: ReportIssueDto) {
    setError(null);
    setMessage(null);
    setEditingId(issue.id);
    setEditTitle(issue.title);
    setEditDescription(issue.description);
    setEditStatus(issue.status);
  }

  function cancelEdit() {
    setEditingId(null);
    setError(null);
  }

  async function saveEdit(issue: ReportIssueDto, e: FormEvent) {
    e.preventDefault();
    setError(null);
    setMessage(null);
    if (editTitle.trim().length < 2 || editDescription.trim().length < 2) {
      setError('Enter a title and description (at least 2 characters).');
      return;
    }
    setBusyId(issue.id);
    try {
      await client.updateReportIssue(issue.id, {
        title: editTitle.trim(),
        description: editDescription.trim(),
        status: editStatus,
        expectedVersion: issue.version,
      });
      setEditingId(null);
      setMessage('Issue updated.');
      await loadIssues();
    } catch (err) {
      setError(getWebApiErrorMessage(err, 'Unable to update issue.'));
    } finally {
      setBusyId(null);
    }
  }

  async function handleDelete(issue: ReportIssueDto) {
    if (!window.confirm('Delete this issue from your tracker?')) return;
    setError(null);
    setMessage(null);
    setBusyId(issue.id);
    try {
      await client.deleteReportIssue(issue.id);
      if (editingId === issue.id) setEditingId(null);
      setMessage('Issue removed from your tracker.');
      await loadIssues();
    } catch (err) {
      setError(getWebApiErrorMessage(err, 'Unable to delete issue.'));
    } finally {
      setBusyId(null);
    }
  }

  const openCount = issues.filter((issue) => issue.status !== 'resolved').length;

  return (
    <AppShell
      title="Report Issue Tracker"
      subtitle="A private, internal workspace for noting suspected credit-profile discrepancies. Nothing is fetched from a credit bureau or submitted to a lender."
    >
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-lg items-start">
        <div className="xl:col-span-7 flex flex-col gap-lg">
          <section className="ocean-hero relative overflow-hidden rounded-2xl p-lg lg:p-xl">
            <div className="absolute -right-16 -top-20 w-56 h-56 rounded-full bg-sky/30 blur-3xl" aria-hidden="true" />
            <div className="relative flex flex-col sm:flex-row sm:items-center justify-between gap-md">
              <div className="flex items-start gap-md">
                <span className="inline-flex items-center justify-center w-12 h-12 rounded-full border border-white/25 bg-white/10 shrink-0">
                  <Icon name="report" className="text-[24px] text-white" />
                </span>
                <div>
                  <h2 className="font-headline text-headline-md text-white">Your private notes, in one place</h2>
                  <p className="mt-xs font-body text-body-sm text-white/75 max-w-xl">
                    Log an item you want to double-check, mark it under review, and keep supporting notes
                    together. Use these notes when you contact a lender or the official credit bureau yourself.
                  </p>
                </div>
              </div>
              <div className="shrink-0 rounded-xl border border-white/20 bg-white/10 px-md py-sm text-center">
                <p className="font-headline text-headline-lg text-white tabular-nums">{openCount}</p>
                <p className="font-label text-label-md text-white/70">Open items</p>
              </div>
            </div>
          </section>

          <PageSection
            title="Issues you are tracking"
            subtitle="Only visible to your signed-in account. Sample accounts and illustrative data are never treated as real disputes."
            icon="checklist"
          >
            {error && (
              <p role="alert" className={stitchAlertError}>
                {error}
              </p>
            )}
            {message && (
              <p role="status" className="font-body text-body-sm text-on-primary-container bg-primary-container border border-secondary/20 px-md py-sm rounded-xl">
                {message}
              </p>
            )}

            {loading ? (
              <div className="flex flex-col gap-sm" aria-busy="true" aria-label="Loading tracked issues">
                <SkeletonBlock className="h-24 w-full" />
                <SkeletonBlock className="h-24 w-full" />
              </div>
            ) : issues.length === 0 ? (
              <div className="rounded-2xl border border-dashed border-border glass-soft p-lg text-center flex flex-col items-center gap-sm">
                <span className="inline-flex items-center justify-center w-12 h-12 rounded-full bg-primary-container text-on-primary-container">
                  <Icon name="inbox" className="text-[24px]" />
                </span>
                <p className="font-title text-title-md text-on-surface">No tracked issues yet</p>
                <p className="font-body text-body-sm text-on-surface-variant max-w-md">
                  Use the form to record something you want to review. This tracker is for your own notes and
                  does not send anything to a credit bureau or lender.
                </p>
              </div>
            ) : (
              <ul className="flex flex-col gap-sm">
                {issues.map((issue) => {
                  const chip = statusChip(issue.status);
                  const editing = editingId === issue.id;
                  return (
                    <li key={issue.id} className="rounded-2xl border border-border glass-soft p-md flex flex-col gap-sm">
                      {editing ? (
                        <form onSubmit={(e) => void saveEdit(issue, e)} className="flex flex-col gap-sm">
                          <div className="grid grid-cols-1 sm:grid-cols-12 gap-sm">
                            <label className="sm:col-span-8 flex flex-col gap-xs">
                              <span className={stitchLabel}>Title</span>
                              <input value={editTitle} onChange={(e) => setEditTitle(e.target.value)} maxLength={120} className={stitchInput} required />
                            </label>
                            <label className="sm:col-span-4 flex flex-col gap-xs">
                              <span className={stitchLabel}>Status</span>
                              <select value={editStatus} onChange={(e) => setEditStatus(e.target.value as ReportIssueStatus)} className={stitchInput}>
                                {STATUS_OPTIONS.map((option) => (
                                  <option key={option.value} value={option.value}>{option.label}</option>
                                ))}
                              </select>
                            </label>
                          </div>
                          <label className="flex flex-col gap-xs">
                            <span className={stitchLabel}>Details</span>
                            <textarea value={editDescription} onChange={(e) => setEditDescription(e.target.value)} rows={3} maxLength={1000} className={stitchInput} required />
                          </label>
                          <div className="flex flex-wrap gap-sm justify-end">
                            <button type="button" onClick={cancelEdit} className={stitchBtnSecondary}>Cancel</button>
                            <button type="submit" disabled={busyId === issue.id} className={stitchBtnPrimary}>
                              {busyId === issue.id ? 'Saving…' : 'Save changes'}
                            </button>
                          </div>
                        </form>
                      ) : (
                        <>
                          <div className="flex flex-wrap items-start justify-between gap-sm">
                            <div className="flex items-start gap-sm min-w-0">
                              <span className="inline-flex items-center justify-center w-9 h-9 rounded-full bg-primary-container text-on-primary-container shrink-0">
                                <Icon name="flag" className="text-[19px]" />
                              </span>
                              <div className="min-w-0">
                                <p className="font-label text-label-lg text-on-surface break-words">{issue.title}</p>
                                <p className="font-body text-body-sm text-on-surface-variant">
                                  {categoryLabel(issue.category)} · Added {formatIndianDate(issue.createdAt)}
                                </p>
                              </div>
                            </div>
                            <span className={`${chip.cls} shrink-0`}>
                              <Icon name={issue.status === 'resolved' ? 'check_circle' : issue.status === 'under_review' ? 'hourglass_top' : 'radio_button_unchecked'} className="text-[15px]" />
                              {chip.label}
                            </span>
                          </div>
                          <p className="font-body text-body-md text-on-surface-variant whitespace-pre-line break-words">{issue.description}</p>
                          <div className="flex flex-wrap items-center justify-end gap-sm pt-xs">
                            <button type="button" onClick={() => startEdit(issue)} className={stitchBtnSecondary} aria-label={`Edit ${issue.title}`}>
                              <Icon name="edit" className="text-[17px]" />
                              Edit
                            </button>
                            <button
                              type="button"
                              disabled={busyId === issue.id}
                              onClick={() => void handleDelete(issue)}
                              className="inline-flex items-center justify-center gap-xs px-md py-sm min-h-[44px] rounded-full border border-danger/25 bg-danger-container/70 text-on-danger-container font-label text-label-lg hover:bg-danger-container disabled:opacity-60"
                              aria-label={`Delete ${issue.title}`}
                            >
                              <Icon name="delete" className="text-[17px]" />
                              Delete
                            </button>
                          </div>
                        </>
                      )}
                    </li>
                  );
                })}
              </ul>
            )}
          </PageSection>
        </div>

        <div className="xl:col-span-5 flex flex-col gap-lg xl:sticky xl:top-[96px]">
          <PageSection title="Add an issue" subtitle="Keep notes factual and avoid including full account numbers or passwords." icon="add_comment">
            <form onSubmit={(e) => void handleCreateIssue(e)} className="flex flex-col gap-md">
              <label className="flex flex-col gap-xs">
                <span className={stitchLabel}>Category</span>
                <select id="issue-category" value={category} onChange={(e) => setCategory(e.target.value as ReportIssueCategory)} className={stitchInput}>
                  {CATEGORY_OPTIONS.map((option) => (
                    <option key={option.value} value={option.value}>{option.label}</option>
                  ))}
                </select>
              </label>
              <label className="flex flex-col gap-xs">
                <span className={stitchLabel}>Short title</span>
                <input value={title} onChange={(e) => setTitle(e.target.value)} placeholder="e.g. Balance does not match my statement" maxLength={120} className={stitchInput} required />
              </label>
              <label className="flex flex-col gap-xs">
                <span className={stitchLabel}>What did you notice?</span>
                <textarea value={description} onChange={(e) => setDescription(e.target.value)} rows={4} placeholder="Describe the discrepancy and any dates or amounts you want to remember." maxLength={1000} className={stitchInput} required />
              </label>
              <button type="submit" disabled={saving} className={stitchBtnPrimary}>
                <Icon name="add" className="text-[18px]" />
                {saving ? 'Adding…' : 'Add to tracker'}
              </button>
            </form>
          </PageSection>

          <div className="glass rounded-2xl p-md flex items-start gap-sm">
            <Icon name="info" className="text-[20px] text-secondary-text mt-0.5 shrink-0" />
            <p className="font-body text-body-sm text-on-surface-variant">
              CreditCompass does not fetch credit reports, does not pull official bureau reports and does not
              submit disputes. If you find a real error, contact the lender or the relevant official credit
              bureau directly through their published process.
            </p>
          </div>
        </div>
      </div>
    </AppShell>
  );
}
