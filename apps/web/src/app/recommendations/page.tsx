'use client';

import { useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import type { RecommendationDto } from '@creditcompass/contracts';
import { AppShell } from '@/components/AppShell';
import { createWebApiClient, getWebApiErrorMessage } from '@/lib/api';

const PRIORITY_BADGE: Record<RecommendationDto['priority'], { label: string; cls: string }> = {
  high: { label: 'High priority', cls: 'bg-warning-container text-on-warning-container' },
  medium: { label: 'Medium priority', cls: 'bg-primary-container text-on-primary-container' },
  low: { label: 'Low priority', cls: 'bg-secondary-container text-on-secondary-container' },
};

export default function RecommendationsPage() {
  const [items, setItems] = useState<RecommendationDto[]>([]);
  const [filter, setFilter] = useState<'all' | 'active' | 'completed' | 'dismissed'>('all');
  const [loading, setLoading] = useState(true);
  const [updatingKey, setUpdatingKey] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const getClient = useCallback(() => createWebApiClient(), []);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const list = await getClient().listRecommendations();
      setItems(list);
    } catch (err) {
      setError(getWebApiErrorMessage(err, 'Unable to load recommendations.'));
    } finally {
      setLoading(false);
    }
  }, [getClient]);

  useEffect(() => {
    void load();
  }, [load]);

  async function toggleStatus(rec: RecommendationDto) {
    setUpdatingKey(rec.key);
    setError(null);
    try {
      const nextStatus = rec.status === 'completed' ? 'active' : 'completed';
      const updated = await getClient().updateRecommendationState(rec.key, { status: nextStatus });
      setItems((prev) => prev.map((item) => (item.key === rec.key ? updated : item)));
    } catch (err) {
      setError(getWebApiErrorMessage(err, 'Unable to update recommendation.'));
    } finally {
      setUpdatingKey(null);
    }
  }

  const visible = items.filter((item) => (filter === 'all' ? true : item.status === filter));

  return (
    <AppShell
      title="Recommendations"
      subtitle="Personalised, deterministic habit steps based on your profile. Outcomes vary and are never guaranteed."
    >
      <div className="flex flex-wrap items-center justify-between gap-md">
        <div className="flex flex-wrap items-center gap-xs bg-surface border border-border rounded p-xs">
          {(['all', 'active', 'completed', 'dismissed'] as const).map((tab) => (
            <button
              key={tab}
              type="button"
              onClick={() => setFilter(tab)}
              className={`px-md py-xs rounded font-label text-label-md capitalize transition-colors ${
                filter === tab
                  ? 'bg-primary text-on-primary'
                  : 'text-on-surface-variant hover:text-on-surface'
              }`}
            >
              {tab}
            </button>
          ))}
        </div>

        <Link
          href="/health/assessment"
          className="inline-flex items-center gap-xs px-md py-xs rounded border border-border bg-surface text-on-surface font-label text-label-md hover:bg-background"
        >
          <span className="material-symbols-outlined text-[18px]" aria-hidden="true">fact_check</span>
          <span>Update habit check</span>
        </Link>
      </div>

      {error && (
        <div role="alert" className="bg-danger-container text-on-danger-container border border-danger rounded-md p-md text-body-md">
          {error}
        </div>
      )}

      {loading ? (
        <div className="bg-surface border border-border rounded-lg p-xl text-on-surface-variant">
          Loading recommendations...
        </div>
      ) : visible.length === 0 ? (
        <div className="bg-surface border border-border rounded-lg p-xl text-center flex flex-col items-center gap-sm">
          <span className="material-symbols-outlined text-[32px] text-on-surface-variant" aria-hidden="true">task_alt</span>
          <p className="font-title text-title-md text-on-surface">No {filter === 'all' ? '' : filter} recommendations</p>
          <p className="font-body text-body-md text-on-surface-variant max-w-md">
            Switch filter tabs or update your Credit Health habit self-assessment to generate fresh deterministic guidance.
          </p>
        </div>
      ) : (
        <section className="grid grid-cols-1 md:grid-cols-2 gap-lg items-stretch">
          {visible.map((rec) => {
            const pBadge = PRIORITY_BADGE[rec.priority];
            const isDone = rec.status === 'completed';
            return (
              <article
                key={rec.key}
                className="bg-surface border border-border rounded-lg p-lg flex flex-col justify-between gap-md h-full"
              >
                <div className="flex flex-col gap-sm">
                  <header className="flex items-start justify-between gap-sm">
                    <div className="flex flex-col gap-xs">
                      <span className="font-label text-label-md text-secondary-text">
                        {rec.category} · {rec.effortLabel}
                      </span>
                      <h2 className="font-title text-title-md text-on-surface">{rec.title}</h2>
                    </div>
                    <span className={`font-label text-label-md px-sm py-xs rounded-full shrink-0 ${pBadge.cls}`}>
                      {pBadge.label}
                    </span>
                  </header>

                  <p className="font-body text-body-md text-on-surface-variant">{rec.summary}</p>

                  <div className="bg-background border border-border rounded-md p-sm flex flex-col gap-xs font-body text-body-sm">
                    <p className="text-on-surface">
                      <span className="font-label">Suggested action:</span> {rec.suggestedAction}
                    </p>
                    <p className="text-on-surface-variant">
                      <span className="font-label text-on-surface">Why it matters:</span> {rec.whyItMatters}
                    </p>
                  </div>
                </div>

                <footer className="pt-sm border-t border-border flex items-center justify-between gap-sm">
                  <Link
                    href={`/recommendations/${rec.key}`}
                    className="font-label text-label-lg text-secondary-text hover:underline"
                  >
                    View details
                  </Link>
                  <button
                    type="button"
                    disabled={updatingKey === rec.key}
                    onClick={() => void toggleStatus(rec)}
                    className={`px-md py-xs rounded font-label text-label-md transition-colors disabled:opacity-60 ${
                      isDone
                        ? 'bg-success-container text-on-success-container'
                        : 'border border-border bg-surface text-on-surface hover:bg-background'
                    }`}
                  >
                    {isDone ? 'Completed' : 'Mark as completed'}
                  </button>
                </footer>
              </article>
            );
          })}
        </section>
      )}
    </AppShell>
  );
}
