'use client';

import { useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import { useParams } from 'next/navigation';
import type { RecommendationDto } from '@creditcompass/contracts';
import { AppShell } from '@/components/AppShell';
import { createWebApiClient, getWebApiErrorMessage } from '@/lib/api';

export default function RecommendationDetailsPage() {
  const params = useParams<{ key: string }>();
  const recKey = params?.key ?? '';

  const [rec, setRec] = useState<RecommendationDto | null>(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [addedToTracker, setAddedToTracker] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const getClient = useCallback(() => createWebApiClient(), []);

  const load = useCallback(async () => {
    if (!recKey) return;
    setLoading(true);
    setError(null);
    try {
      const data = await getClient().getRecommendation(recKey);
      setRec(data);
    } catch (err) {
      setError(getWebApiErrorMessage(err, 'Unable to load recommendation.'));
    } finally {
      setLoading(false);
    }
  }, [getClient, recKey]);

  useEffect(() => {
    void load();
  }, [load]);

  async function toggleStep(index: number) {
    if (!rec) return;
    const exists = rec.completedSteps.includes(index);
    const nextSteps = exists
      ? rec.completedSteps.filter((i) => i !== index)
      : [...rec.completedSteps, index];
    setSaving(true);
    setError(null);
    try {
      const updated = await getClient().updateRecommendationState(rec.key, {
        completedSteps: nextSteps,
      });
      setRec(updated);
    } catch (err) {
      setError(getWebApiErrorMessage(err, 'Unable to update step.'));
    } finally {
      setSaving(false);
    }
  }

  async function setStatus(status: RecommendationDto['status']) {
    if (!rec) return;
    setSaving(true);
    setError(null);
    try {
      const updated = await getClient().updateRecommendationState(rec.key, { status });
      setRec(updated);
    } catch (err) {
      setError(getWebApiErrorMessage(err, 'Unable to update status.'));
    } finally {
      setSaving(false);
    }
  }

  async function addToTracker() {
    if (!rec) return;
    setSaving(true);
    setError(null);
    try {
      const catMap: Record<string, 'credit_utilisation' | 'payment_habits' | 'credit_report' | 'credit_enquiries' | 'overdue_payments' | 'credit_education' | 'general'> = {
        'Credit Utilisation': 'credit_utilisation',
        'Payment Habits': 'payment_habits',
        'Credit Report': 'credit_report',
        'Credit Enquiries': 'credit_enquiries',
        'Overdue Payments': 'overdue_payments',
        'Credit Education': 'credit_education',
      };
      await getClient().createAction({
        title: rec.title,
        category: catMap[rec.category] ?? 'general',
        priority: rec.priority,
        recommendationKey: rec.key,
        note: rec.suggestedAction.slice(0, 500),
      });
      setAddedToTracker(true);
    } catch (err) {
      setError(getWebApiErrorMessage(err, 'Unable to add to Action Tracker.'));
    } finally {
      setSaving(false);
    }
  }

  return (
    <AppShell
      title={rec?.title ?? 'Recommendation Details'}
      subtitle={rec ? `${rec.category} · ${rec.effortLabel}` : 'Actionable credit-health guidance'}
    >
      <div>
        <Link href="/recommendations" className="inline-flex items-center gap-xs font-label text-label-lg text-secondary-text hover:underline">
          <span className="material-symbols-outlined text-[18px]" aria-hidden="true">arrow_back</span>
          <span>Back to Recommendations</span>
        </Link>
      </div>

      {error && (
        <div role="alert" className="bg-danger-container text-on-danger-container border border-danger rounded-md p-md text-body-md">
          {error}
        </div>
      )}

      {loading ? (
        <div className="bg-surface border border-border rounded-lg p-xl text-on-surface-variant">
          Loading recommendation details...
        </div>
      ) : rec ? (
        <>
          <section className="bg-surface border border-border rounded-lg p-lg flex flex-col gap-md">
            <div className="flex flex-col md:flex-row md:items-start justify-between gap-md">
              <div className="flex flex-col gap-xs max-w-2xl">
                <div className="flex flex-wrap items-center gap-sm">
                  <span className="font-label text-label-md text-secondary-text">{rec.category} · {rec.effortLabel}</span>
                  <span
                    className={`font-label text-label-md px-sm py-xs rounded-full ${
                      rec.priority === 'high'
                        ? 'bg-warning-container text-on-warning-container'
                        : rec.priority === 'medium'
                          ? 'bg-primary-container text-on-primary-container'
                          : 'bg-secondary-container text-on-secondary-container'
                    }`}
                  >
                    {rec.priority} priority
                  </span>
                  <span className="font-label text-label-md bg-background border border-border text-on-surface px-sm py-xs rounded-full capitalize">
                    {rec.status}
                  </span>
                </div>
                <p className="font-body text-body-md text-on-surface-variant mt-xs">{rec.summary}</p>
              </div>

              <div className="flex flex-wrap items-center gap-sm shrink-0">
                {addedToTracker ? (
                  <Link
                    href="/actions"
                    className="inline-flex items-center gap-xs px-md py-sm rounded bg-secondary-container text-on-secondary-container font-label text-label-md"
                  >
                    <span className="material-symbols-outlined text-[18px]" aria-hidden="true">checklist</span>
                    <span>Added — Open Tracker</span>
                  </Link>
                ) : (
                  <button
                    type="button"
                    disabled={saving}
                    onClick={() => void addToTracker()}
                    className="inline-flex items-center gap-xs px-md py-sm rounded border border-border bg-surface text-on-surface font-label text-label-md hover:bg-background disabled:opacity-60"
                  >
                    <span className="material-symbols-outlined text-[18px]" aria-hidden="true">playlist_add</span>
                    <span>Add to Action Tracker</span>
                  </button>
                )}
                {rec.status !== 'dismissed' && (
                  <button
                    type="button"
                    disabled={saving}
                    onClick={() => void setStatus('dismissed')}
                    className="px-md py-sm rounded border border-border bg-surface text-on-surface font-label text-label-md hover:bg-background disabled:opacity-60"
                  >
                    Dismiss
                  </button>
                )}
                <button
                  type="button"
                  disabled={saving}
                  onClick={() => void setStatus(rec.status === 'completed' ? 'active' : 'completed')}
                  className={`inline-flex items-center gap-xs px-md py-sm rounded font-label text-label-lg disabled:opacity-60 ${
                    rec.status === 'completed'
                      ? 'bg-success-container text-on-success-container'
                      : 'bg-primary text-on-primary hover:opacity-95'
                  }`}
                >
                  <span className="material-symbols-outlined text-[18px]" aria-hidden="true">check_circle</span>
                  <span>{rec.status === 'completed' ? 'Completed (Reopen)' : 'Mark as completed'}</span>
                </button>
              </div>
            </div>

            <div className="bg-background border border-border rounded-md px-md py-sm flex items-center gap-sm">
              <span className="material-symbols-outlined text-[18px] text-secondary-text shrink-0" aria-hidden="true">info</span>
              <p className="font-body text-body-sm text-on-surface-variant">{rec.disclaimer}</p>
            </div>
          </section>

          <div className="grid grid-cols-1 lg:grid-cols-3 gap-lg items-start">
            <div className="lg:col-span-2 flex flex-col gap-lg">
              <section className="bg-surface border border-border rounded-lg p-lg flex flex-col gap-md">
                <div className="flex items-center justify-between gap-sm">
                  <h2 className="font-title text-title-md text-on-surface">Suggested action steps</h2>
                  <span className="font-label text-label-md text-secondary-text tabular-nums">
                    {rec.completedSteps.length} of {rec.steps.length} completed
                  </span>
                </div>
                <div className="flex flex-col gap-sm">
                  {rec.steps.map((stepText, idx) => {
                    const checked = rec.completedSteps.includes(idx);
                    return (
                      <label
                        key={stepText}
                        className={`flex items-start gap-sm p-md rounded-md border cursor-pointer transition-colors ${
                          checked ? 'border-secondary bg-background' : 'border-border bg-surface hover:border-secondary'
                        }`}
                      >
                        <input
                          type="checkbox"
                          checked={checked}
                          disabled={saving}
                          onChange={() => void toggleStep(idx)}
                          className="mt-1 rounded border-outline text-primary focus:ring-primary"
                        />
                        <span className="font-body text-body-md text-on-surface">
                          {idx + 1}. {stepText}
                        </span>
                      </label>
                    );
                  })}
                </div>
              </section>

              <section className="bg-surface border border-border rounded-lg p-lg flex flex-col gap-sm">
                <h2 className="font-title text-title-md text-on-surface">Why this matters</h2>
                <p className="font-body text-body-md text-on-surface-variant">{rec.whyItMatters}</p>
              </section>
            </div>

            <aside className="bg-surface border border-border rounded-lg p-lg flex flex-col gap-sm">
              <h2 className="font-title text-title-md text-on-surface">Transparency details</h2>
              <div className="flex flex-col gap-xs text-body-sm">
                <span className="font-label text-label-md text-on-surface-variant">Data source</span>
                <p className="text-on-surface">{rec.dataSourceLabel}</p>
              </div>
              <div className="flex flex-col gap-xs text-body-sm pt-xs border-t border-border">
                <span className="font-label text-label-md text-on-surface-variant">Why you see this</span>
                <p className="text-on-surface">{rec.triggerReason}</p>
              </div>
              <div className="flex flex-col gap-xs text-body-sm pt-xs border-t border-border">
                <span className="font-label text-label-md text-on-surface-variant">Rule version</span>
                <p className="font-mono text-on-surface">{rec.ruleVersion}</p>
              </div>
            </aside>
          </div>
        </>
      ) : null}
    </AppShell>
  );
}
