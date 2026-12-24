'use client';

import { useCallback, useEffect, useState, type FormEvent } from 'react';
import type { ReportIssueCategory, ReportIssueDto, ReportIssueStatus } from '@creditcompass/contracts';
import { formatIndianDate, formatINR, createMoneyPaise } from '@creditcompass/domain';
import { AppShell } from '@/components/AppShell';
import {
  Icon,
  PageSection,
  SkeletonBlock,
  stitchAlertError,
  stitchBtnPrimary,
  stitchBtnSecondary,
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

export default function ReportPage() {
  const [showSample, setShowSample] = useState(false);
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

  const client = createWebApiClient();

  const loadIssues = useCallback(async () => {
    setLoading(true);
    try {
      setIssues(await client.listReportIssues());
    } catch (err) {
      setError(getWebApiErrorMessage(err, 'Unable to load issues.'));
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadIssues();
  }, [loadIssues]);

  async function handleCreateIssue(e: FormEvent) {
    e.preventDefault();
    setError(null);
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
      await loadIssues();
    } catch (err) {
      setError(getWebApiErrorMessage(err, 'Unable to create issue.'));
    } finally {
      setSaving(false);
    }
  }

  function startEdit(issue: ReportIssueDto) {
    setError(null);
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
      await loadIssues();
    } catch (err) {
      setError(getWebApiErrorMessage(err, 'Unable to update issue.'));
    } finally {
      setBusyId(null);
    }
  }

  async function handleDelete(issue: ReportIssueDto) {
    if (!window.confirm('Delete this issue?')) return;
    setError(null);
    setBusyId(issue.id);
    try {
      await client.deleteReportIssue(issue.id);
      if (editingId === issue.id) setEditingId(null);
      await loadIssues();
    } catch (err) {
      setError(getWebApiErrorMessage(err, 'Unable to delete issue.'));
    } finally {
      setBusyId(null);
    }
  }

  return (
    <AppShell
      title="Credit Report Workspace"
      subtitle="User-managed notes & internal discrepancy tracker (no official bureau pull)"
    >
      <div className="flex flex-col gap-lg">
        <PageSection
          title="Your credit report workspace"
          subtitle="CreditCompass does not pull official bureau reports. Use this workspace to track notes and suspected discrepancies."
          action={
            <button
              type="button"
              onClick={() => setShowSample((v) => !v)}
              className={stitchBtnSecondary}
              aria-expanded={showSample}
            >
              <Icon name={showSample ? 'visibility_off' : 'visibility'} className="text-[18px]" />
              {showSample ? 'Hide Sample Report' : 'View Sample Report'}
            </button>
          }
        >
          <p className="font-body text-body-sm text-on-surface-variant">
            No official credit report has been added. The sample below is illustrative only and is never saved to your
            account.
          </p>

          {showSample && (
            <div className="rounded-lg border border-dashed border-warning bg-warning-container/40 p-md">
              <span className={stitchChipWarning}>
                <Icon name="info" className="text-[16px]" />
                ILLUSTRATIVE SAMPLE — NOT A REAL CREDIT REPORT
              </span>
              <p className="mt-sm font-body text-body-sm text-on-surface-variant">
                Example Card (Demo Lender A, •••• 0000) · Limit {formatINR(createMoneyPaise(15000000n))} · Balance{' '}
                {formatINR(createMoneyPaise(2450000n))} · On-time sample status. This sample is never saved to your
                account.
              </p>
            </div>
          )}
        </PageSection>

        <PageSection
          title="Report Issue Tracker"
          subtitle="Tracked internally inside CreditCompass only — issues are not submitted to any credit bureau or lender."
        >
          {error && (
            <p role="alert" className={stitchAlertError}>
              {error}
            </p>
          )}

          <form onSubmit={(e) => void handleCreateIssue(e)} className="grid grid-cols-1 gap-md md:grid-cols-2">
            <div className="flex flex-col gap-xs">
              <label htmlFor="issue-category" className={stitchLabel}>
                Category
              </label>
              <select
                id="issue-category"
                value={category}
                onChange={(e) => setCategory(e.target.value as ReportIssueCategory)}
                className={stitchInput}
              >
                <option value="wrong_balance">Wrong balance</option>
                <option value="unknown_account">Unknown account</option>
                <option value="late_payment_error">Late payment error</option>
                <option value="personal_info_error">Personal info error</option>
                <option value="duplicate_entry">Duplicate entry</option>
                <option value="other">Other</option>
              </select>
            </div>
            <div className="flex flex-col gap-xs">
              <label htmlFor="issue-title" className={stitchLabel}>
                Title
              </label>
              <input
                id="issue-title"
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                className={stitchInput}
                required
              />
            </div>
            <div className="flex flex-col gap-xs md:col-span-2">
              <label htmlFor="issue-description" className={stitchLabel}>
                Description
              </label>
              <textarea
                id="issue-description"
                rows={3}
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                className={stitchInput}
                required
              />
            </div>
            <div className="md:col-span-2">
              <button type="submit" disabled={saving} className={stitchBtnPrimary}>
                <Icon name="add" className="text-[18px]" />
                {saving ? 'Saving…' : 'Log Issue'}
              </button>
            </div>
          </form>

          <div className="border-t border-border pt-md">
            {loading ? (
              <div className="flex flex-col gap-sm" aria-busy="true" aria-label="Loading issues">
                <SkeletonBlock className="h-16 w-full" />
                <SkeletonBlock className="h-16 w-full" />
              </div>
            ) : issues.length === 0 ? (
              <div className="flex flex-col items-center gap-sm rounded-lg border border-dashed border-border p-lg text-center">
                <Icon name="description" className="text-[26px] text-on-surface-variant" />
                <p className="font-body text-body-md text-on-surface-variant">No discrepancies logged yet.</p>
              </div>
            ) : (
              <ul className="flex list-none flex-col gap-sm p-0">
                {issues.map((issue) => (
                  <li key={issue.id} className="rounded-lg border border-border bg-surface p-md">
                    {editingId === issue.id ? (
                      <form onSubmit={(e) => void saveEdit(issue, e)} className="flex flex-col gap-md">
                        <strong className="font-label text-label-lg text-on-surface">Edit report issue</strong>
                        <div className="flex flex-col gap-xs">
                          <label htmlFor={`edit-issue-title-${issue.id}`} className={stitchLabel}>
                            Title
                          </label>
                          <input
                            id={`edit-issue-title-${issue.id}`}
                            value={editTitle}
                            onChange={(e) => setEditTitle(e.target.value)}
                            className={stitchInput}
                            required
                          />
                        </div>
                        <div className="flex flex-col gap-xs">
                          <label htmlFor={`edit-issue-desc-${issue.id}`} className={stitchLabel}>
                            Description
                          </label>
                          <textarea
                            id={`edit-issue-desc-${issue.id}`}
                            rows={3}
                            value={editDescription}
                            onChange={(e) => setEditDescription(e.target.value)}
                            className={stitchInput}
                            required
                          />
                        </div>
                        <div className="flex flex-col gap-xs">
                          <label htmlFor={`edit-issue-status-${issue.id}`} className={stitchLabel}>
                            Status
                          </label>
                          <select
                            id={`edit-issue-status-${issue.id}`}
                            value={editStatus}
                            onChange={(e) => setEditStatus(e.target.value as ReportIssueStatus)}
                            className={stitchInput}
                          >
                            {STATUS_OPTIONS.map((opt) => (
                              <option key={opt.value} value={opt.value}>
                                {opt.label}
                              </option>
                            ))}
                          </select>
                        </div>
                        <div className="flex flex-wrap gap-sm">
                          <button
                            type="button"
                            disabled={busyId === issue.id}
                            onClick={cancelEdit}
                            className={stitchBtnSecondary}
                          >
                            Cancel
                          </button>
                          <button type="submit" disabled={busyId === issue.id} className={stitchBtnPrimary}>
                            {busyId === issue.id ? 'Saving…' : 'Save Changes'}
                          </button>
                        </div>
                      </form>
                    ) : (
                      <div className="flex flex-wrap items-center justify-between gap-sm">
                        <div className="min-w-0">
                          <p className="font-label text-label-lg text-on-surface">
                            {issue.title}{' '}
                            <span className="ml-xs inline-flex rounded-full bg-surface-container px-sm py-0.5 font-label text-label-md text-on-surface-variant">
                              {issue.status}
                            </span>
                          </p>
                          <p className="mt-xs font-body text-body-sm text-on-surface">{issue.description}</p>
                          <p className="mt-xs font-body text-body-sm text-on-surface-variant">
                            {issue.category} · {formatIndianDate(issue.createdAt)}
                          </p>
                        </div>
                        <div className="flex shrink-0 gap-xs">
                          <button
                            type="button"
                            disabled={busyId === issue.id}
                            onClick={() => startEdit(issue)}
                            className={`${stitchBtnSecondary} min-h-[36px] px-sm py-xs`}
                          >
                            <Icon name="edit" className="text-[16px]" />
                            Edit
                          </button>
                          <button
                            type="button"
                            disabled={busyId === issue.id}
                            onClick={() => void handleDelete(issue)}
                            className="inline-flex min-h-[36px] items-center gap-xs rounded border border-border bg-surface px-sm py-xs font-label text-label-md text-on-danger-container hover:bg-danger-container disabled:opacity-60"
                          >
                            <Icon name="delete" className="text-[16px]" />
                            {busyId === issue.id ? '…' : 'Delete'}
                          </button>
                        </div>
                      </div>
                    )}
                  </li>
                ))}
              </ul>
            )}
          </div>
        </PageSection>
      </div>
    </AppShell>
  );
}
