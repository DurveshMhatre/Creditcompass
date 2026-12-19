'use client';

import { useCallback, useEffect, useState, type FormEvent } from 'react';
import Link from 'next/link';
import { ApiClientError, createApiClient } from '@creditcompass/api-client';
import type { ReportIssueCategory, ReportIssueDto } from '@creditcompass/contracts';
import { formatIndianDate, formatINR, createMoneyPaise } from '@creditcompass/domain';
import { colors, radius, spacing } from '@creditcompass/design-tokens';
import { AppShell } from '@/components/AppShell';
import { getSupabaseBrowserClient } from '@/lib/supabase/client';

const API_BASE_URL = process.env.NEXT_PUBLIC_API_BASE_URL ?? 'http://127.0.0.1:4000';

const inputStyle = {
  width: '100%',
  boxSizing: 'border-box' as const,
  padding: `${spacing.sm}px 12px`,
  borderRadius: radius.sm,
  border: `1px solid ${colors.surface.border}`,
  fontSize: 14,
};

export default function ReportPage() {
  const [showSample, setShowSample] = useState(false);
  const [issues, setIssues] = useState<ReportIssueDto[]>([]);
  const [category, setCategory] = useState<ReportIssueCategory>('wrong_balance');
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const client = createApiClient({
    baseUrl: API_BASE_URL,
    timeoutMs: 10_000,
    getAccessToken: async () => {
      const supabase = getSupabaseBrowserClient();
      const { data } = (await supabase?.auth.getSession()) ?? { data: { session: null } };
      return data.session?.access_token ?? null;
    },
  });

  const loadIssues = useCallback(async () => {
    setLoading(true);
    try {
      setIssues(await client.listReportIssues());
    } catch (err) {
      setError(err instanceof ApiClientError ? err.message : 'Unable to load issues.');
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
      setError(err instanceof ApiClientError ? err.message : 'Unable to create issue.');
    } finally {
      setSaving(false);
    }
  }

  async function handleDelete(id: string) {
    if (!window.confirm('Delete this issue?')) return;
    await client.deleteReportIssue(id);
    await loadIssues();
  }

  return (
    <AppShell
      title="Credit Report Workspace"
      subtitle="User-managed notes & internal discrepancy tracker (no official bureau pull)"
    >
      <div style={{ display: 'grid', gap: spacing.md }}>
      <section
        style={{
          backgroundColor: colors.surface.card,
          border: `1px solid ${colors.surface.border}`,
          borderRadius: radius.lg,
          padding: spacing.lg,
        }}
      >
        <p style={{ color: colors.text.secondary, fontSize: 14, marginTop: 0 }}>
          No credit report has been added yet. CreditCompass does not pull official bureau reports — use this
          workspace to track notes and suspected discrepancies.
        </p>
        <button
          type="button"
          onClick={() => setShowSample((v) => !v)}
          style={{
            padding: `${spacing.sm}px ${spacing.md}px`,
            borderRadius: radius.sm,
            border: `1px solid ${colors.surface.border}`,
            backgroundColor: colors.surface.light,
            color: colors.navy[900],
            fontWeight: 600,
            cursor: 'pointer',
          }}
        >
          {showSample ? 'Hide Sample Report' : 'View Sample Report'}
        </button>

        {showSample && (
          <div
            style={{
              marginTop: spacing.md,
              padding: spacing.md,
              borderRadius: radius.md,
              border: `1px dashed ${colors.status.warning}`,
              backgroundColor: '#FFFBEB',
            }}
          >
            <strong style={{ color: colors.status.warning, fontSize: 13 }}>
              ILLUSTRATIVE SAMPLE — NOT A REAL CREDIT REPORT
            </strong>
            <p style={{ fontSize: 13, color: colors.text.secondary, margin: `${spacing.xs}px 0 0` }}>
              Example Card (Demo Lender A, •••• 0000) — Limit {formatINR(createMoneyPaise(15000000n))} · Balance{' '}
              {formatINR(createMoneyPaise(2450000n))} · On-time sample status. This sample is never saved to your
              account.
            </p>
          </div>
        )}
      </section>

      <section
        style={{
          backgroundColor: colors.surface.card,
          border: `1px solid ${colors.surface.border}`,
          borderRadius: radius.lg,
          padding: spacing.lg,
        }}
      >
        <h2 style={{ color: colors.navy[900], marginTop: 0 }}>Report Issue Tracker</h2>
        <p style={{ color: colors.text.muted, fontSize: 13, marginTop: 0 }}>
          Tracked internally inside CreditCompass only — issues are <strong>not</strong> submitted to any credit
          bureau or lender.
        </p>

        <form onSubmit={(e) => void handleCreateIssue(e)} style={{ display: 'grid', gap: spacing.sm }}>
          <label style={{ display: 'grid', gap: 4, fontSize: 13 }}>
            Category
            <select
              value={category}
              onChange={(e) => setCategory(e.target.value as ReportIssueCategory)}
              style={inputStyle}
            >
              <option value="wrong_balance">Wrong balance</option>
              <option value="unknown_account">Unknown account</option>
              <option value="late_payment_error">Late payment error</option>
              <option value="personal_info_error">Personal info error</option>
              <option value="duplicate_entry">Duplicate entry</option>
              <option value="other">Other</option>
            </select>
          </label>
          <label style={{ display: 'grid', gap: 4, fontSize: 13 }}>
            Title
            <input value={title} onChange={(e) => setTitle(e.target.value)} style={inputStyle} required />
          </label>
          <label style={{ display: 'grid', gap: 4, fontSize: 13 }}>
            Description
            <textarea
              rows={3}
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              style={inputStyle}
              required
            />
          </label>
          {error && (
            <p role="alert" style={{ color: colors.status.danger, fontSize: 13, margin: 0 }}>
              {error}
            </p>
          )}
          <button
            type="submit"
            disabled={saving}
            style={{
              justifySelf: 'start',
              padding: `${spacing.sm}px ${spacing.md}px`,
              borderRadius: radius.sm,
              border: 'none',
              backgroundColor: colors.navy[900],
              color: colors.text.inverse,
              fontWeight: 600,
              cursor: 'pointer',
            }}
          >
            {saving ? 'Saving…' : 'Log Issue'}
          </button>
        </form>

        <div style={{ marginTop: spacing.md }}>
          {loading ? (
            <p style={{ color: colors.text.muted }}>Loading issues…</p>
          ) : issues.length === 0 ? (
            <p style={{ color: colors.text.muted }}>No discrepancies logged yet.</p>
          ) : (
            <ul style={{ listStyle: 'none', padding: 0, margin: 0, display: 'grid', gap: spacing.xs }}>
              {issues.map((issue) => (
                <li
                  key={issue.id}
                  style={{
                    display: 'flex',
                    justifyContent: 'space-between',
                    alignItems: 'center',
                    padding: spacing.sm,
                    borderRadius: radius.sm,
                    border: `1px solid ${colors.surface.border}`,
                  }}
                >
                  <div>
                    <strong style={{ color: colors.navy[900] }}>{issue.title}</strong>{' '}
                    <span style={{ fontSize: 12, color: colors.teal[600] }}>[{issue.status}]</span>
                    <div style={{ color: colors.text.secondary, fontSize: 13 }}>{issue.description}</div>
                    <div style={{ color: colors.text.muted, fontSize: 12 }}>
                      {issue.category} · {formatIndianDate(issue.createdAt)}
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => void handleDelete(issue.id)}
                    style={{
                      color: colors.status.danger,
                      border: `1px solid ${colors.surface.border}`,
                      backgroundColor: colors.surface.card,
                      borderRadius: radius.sm,
                      padding: `${spacing.xs}px ${spacing.sm}px`,
                      cursor: 'pointer',
                      fontSize: 12,
                    }}
                  >
                    Delete
                  </button>
                </li>
              ))}
            </ul>
          )}
        </div>
      </section>
      </div>
    </AppShell>
  );
}
