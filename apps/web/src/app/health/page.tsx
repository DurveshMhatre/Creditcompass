'use client';

import { useCallback, useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import type {
  CreditHealthFactorDto,
  CreditHealthSummaryDto,
  CreditScoreEntryDto,
} from '@creditcompass/contracts';
import { createMoneyPaise, formatINR, formatIndianDate } from '@creditcompass/domain';
import { AppShell } from '@/components/AppShell';
import {
  RangeSelector,
  ScoreHistoryChart,
  filterScoresByRange,
  type ScoreRange,
} from '@/components/StitchCharts';
import { Icon, SkeletonBlock } from '@/components/StitchUI';
import { createWebApiClient, getWebApiErrorMessage } from '@/lib/api';

const BAND_STYLES: Record<CreditHealthSummaryDto['overallBand'], { bg: string; text: string }> = {
  strong_habits: { bg: 'bg-success-container', text: 'text-on-success-container' },
  steady_progress: { bg: 'bg-secondary-container', text: 'text-on-secondary-container' },
  needs_attention: { bg: 'bg-warning-container', text: 'text-on-warning-container' },
  insufficient_data: { bg: 'bg-primary-container', text: 'text-on-primary-container' },
};

const FACTOR_BADGE: Record<CreditHealthFactorDto['status'], { label: string; cls: string }> = {
  strong: { label: 'Strong', cls: 'bg-success-container text-on-success-container' },
  moderate: { label: 'Steady', cls: 'bg-secondary-container text-on-secondary-container' },
  attention: { label: 'Attention', cls: 'bg-warning-container text-on-warning-container' },
  not_assessed: { label: 'Not assessed', cls: 'bg-primary-container text-on-primary-container' },
};

const SOURCE_LABEL: Record<CreditHealthFactorDto['dataSource'], string> = {
  tracked_accounts: 'Tracked accounts',
  self_assessment: 'Self-assessment',
  calculated_combined: 'Combined data',
  not_provided: 'Educational prompt',
};

const IMPACT_LABEL: Record<CreditHealthFactorDto['impact'], string> = {
  high: 'High impact',
  medium: 'Medium impact',
  low: 'Low impact',
};

export default function CreditHealthPage() {
  const [summary, setSummary] = useState<CreditHealthSummaryDto | null>(null);
  const [scores, setScores] = useState<CreditScoreEntryDto[] | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [scoreRange, setScoreRange] = useState<ScoreRange>('6M');

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const client = createWebApiClient();
      const [healthResult, scoresResult] = await Promise.allSettled([
        client.getCreditHealth(),
        client.listCreditScores(),
      ]);
      if (healthResult.status === 'fulfilled') {
        setSummary(healthResult.value);
      } else {
        setError(
          getWebApiErrorMessage(healthResult.reason, 'Unable to load credit health.'),
        );
      }
      if (scoresResult.status === 'fulfilled') {
        setScores(scoresResult.value);
      } else {
        setScores(null);
      }
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  const scoreStats = useMemo(() => {
    if (!scores || scores.length === 0) return null;
    const inRange = filterScoresByRange(scores, scoreRange);
    if (inRange.length === 0) return null;
    const latest = inRange[inRange.length - 1];
    const earliest = inRange[0];
    const low = inRange.reduce((min, entry) => (entry.score < min.score ? entry : min), earliest);
    return {
      count: inRange.length,
      latest,
      change: latest.score - earliest.score,
      low,
    };
  }, [scores, scoreRange]);

  const bandStyle = summary ? BAND_STYLES[summary.overallBand] : BAND_STYLES.insufficient_data;

  return (
    <AppShell
      title="Credit Health"
      subtitle="Detailed breakdown of reported factors and educational estimates."
    >
      {error && (
        <div
          role="alert"
          className="bg-danger-container text-on-danger-container border border-danger rounded-md p-md text-body-md flex flex-wrap items-center justify-between gap-sm"
        >
          <span>{error}</span>
          <button
            type="button"
            onClick={() => void load()}
            className="font-label text-label-md underline underline-offset-2"
          >
            Try again
          </button>
        </div>
      )}

      {loading && !summary ? (
        <div className="flex flex-col gap-lg" aria-busy="true" aria-label="Loading credit health">
          <SkeletonBlock className="h-56 w-full" />
          <SkeletonBlock className="h-64 w-full" />
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-lg">
            <SkeletonBlock className="h-48" />
            <SkeletonBlock className="h-48" />
            <SkeletonBlock className="h-48" />
          </div>
        </div>
      ) : summary ? (
        <>
          {/* Summary Hero Card (matches Stitch 09._credit_health_details) */}
          <section className="glass border border-border rounded-lg p-lg lg:p-xl flex flex-col gap-md">
            <div className="flex flex-col md:flex-row md:items-center justify-between gap-md">
              <div className="flex flex-col gap-xs">
                <div className="flex flex-wrap items-center gap-sm">
                  <span className={`font-label text-label-md px-sm py-xs rounded-full ${bandStyle.bg} ${bandStyle.text}`}>
                    {summary.overallLabel}
                  </span>
                  <span className="font-label text-label-md px-sm py-xs rounded-full bg-primary-container text-on-primary-container">
                    {summary.dataSourceSummary}
                  </span>
                  <span className="font-mono text-mono-sm text-on-surface-variant">
                    Rules {summary.rulesVersion}
                  </span>
                </div>
                <p className="font-body text-body-md text-on-surface mt-xs max-w-2xl">
                  {summary.overallSummary}
                </p>
                {summary.sampleAccountCount > 0 && (
                  <p className="font-body text-body-sm text-on-surface-variant">
                    Note: {summary.sampleAccountCount} sample account{summary.sampleAccountCount === 1 ? '' : 's'} excluded from all health calculations.
                  </p>
                )}
              </div>

              <div className="flex flex-wrap items-center gap-sm shrink-0">
                <Link
                  href="/health/assessment"
                  className="inline-flex items-center gap-xs px-md py-sm min-h-[44px] rounded bg-primary text-on-primary font-label text-label-lg hover:opacity-95"
                >
                  <span className="material-symbols-outlined text-[18px]" aria-hidden="true">fact_check</span>
                  <span>{summary.assessment ? 'Retake habit check' : 'Start habit check'}</span>
                </Link>
                <Link
                  href="/recommendations"
                  className="inline-flex items-center gap-xs px-md py-sm min-h-[44px] rounded border border-border glass-soft text-on-surface font-label text-label-lg hover:bg-background"
                >
                  <span className="material-symbols-outlined text-[18px]" aria-hidden="true">lightbulb</span>
                  <span>Recommendations ({summary.recommendationsCount})</span>
                </Link>
              </div>
            </div>

            <div className="pt-sm border-t border-border flex flex-wrap items-center justify-between gap-sm text-body-sm text-on-surface-variant">
              {summary.latestScore !== null ? (
                <span>
                  Latest logged score (separate from readiness band):{' '}
                  <strong className="text-on-surface font-mono">{summary.latestScore}</strong>
                  {' · '}
                  <span className="uppercase text-label-sm">{summary.latestScoreSource?.replace(/_/g, ' ')}</span>
                </span>
              ) : (
                <span>No score recorded yet — add one to see score history alongside factors.</span>
              )}
              <Link
                href="/scores"
                className="inline-flex items-center gap-xs font-label text-label-md text-secondary-text hover:underline"
              >
                <Icon name={summary.latestScore !== null ? 'edit' : 'add'} className="text-[16px]" />
                {summary.latestScore !== null ? 'Update credit score' : 'Add credit score'}
              </Link>
            </div>
          </section>

          {/* Credit score history chart (Stitch 09._credit_health_details) */}
          <section
            aria-label="Credit score history"
            className="glass border border-border rounded-lg p-lg lg:p-xl flex flex-col gap-md"
          >
            <div className="flex flex-wrap items-start justify-between gap-sm">
              <div className="flex flex-col gap-xs">
                <h2 className="font-headline text-headline-sm text-on-surface">Credit score history</h2>
                <p className="font-body text-body-sm text-on-surface-variant">
                  {scoreStats
                    ? `${scoreStats.count} recorded ${scoreStats.count === 1 ? 'entry' : 'entries'} · Latest ${scoreStats.latest.score} on ${formatIndianDate(scoreStats.latest.recordedAt)}`
                    : 'Self-reported or illustrative score trajectory over time.'}
                </p>
              </div>
              <RangeSelector
                value={scoreRange}
                onChange={setScoreRange}
                label="Credit score history time range"
              />
            </div>

            {scores === null ? (
              <div className="rounded-lg border border-dashed border-border p-lg text-center">
                <p className="font-body text-body-md text-on-surface-variant">
                  Score history is unavailable right now. Refresh to try again.
                </p>
              </div>
            ) : scores.length === 0 ? (
              <div className="rounded-lg border border-dashed border-border p-lg flex flex-col items-center gap-sm text-center">
                <Icon name="trending_up" className="text-[28px] text-on-surface-variant" />
                <p className="font-title text-title-md text-on-surface">
                  No score history recorded yet
                </p>
                <p className="font-body text-body-sm text-on-surface-variant max-w-md">
                  Add a score you checked elsewhere to see a trajectory alongside your factor breakdown.
                </p>
                <Link
                  href="/scores"
                  className="inline-flex items-center gap-xs px-md py-sm min-h-[44px] rounded bg-primary text-on-primary font-label text-label-lg hover:opacity-95"
                >
                  <Icon name="add" className="text-[18px]" />
                  Add credit score
                </Link>
              </div>
            ) : (
              <>
                {scoreStats ? (
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-sm">
                    <div className="rounded-md bg-surface-container-low p-md flex flex-col gap-xs">
                      <span className="font-label text-label-md text-on-surface-variant">
                        Latest in range
                      </span>
                      <span className="font-headline text-headline-md text-on-surface tabular-nums">
                        {scoreStats.latest.score}
                      </span>
                      <span className="font-body text-body-sm text-on-surface-variant">
                        Recorded {formatIndianDate(scoreStats.latest.recordedAt)}
                      </span>
                    </div>
                    <div className="rounded-md bg-surface-container-low p-md flex flex-col gap-xs">
                      <span className="font-label text-label-md text-on-surface-variant">
                        Net change ({scoreRange})
                      </span>
                      <span
                        className={`font-headline text-headline-md tabular-nums ${
                          scoreStats.change > 0
                            ? 'text-secondary-text'
                            : scoreStats.change < 0
                              ? 'text-danger'
                              : 'text-on-surface'
                        }`}
                      >
                        {scoreStats.change > 0
                          ? `+${scoreStats.change} pts`
                          : `${scoreStats.change} pts`}
                      </span>
                      <span className="font-body text-body-sm text-on-surface-variant">
                        Illustrative trajectory only
                      </span>
                    </div>
                    <div className="rounded-md bg-surface-container-low p-md flex flex-col gap-xs">
                      <span className="font-label text-label-md text-on-surface-variant">
                        {scoreRange} low
                      </span>
                      <span className="font-headline text-headline-md text-on-surface tabular-nums">
                        {scoreStats.low.score}
                      </span>
                      <span className="font-body text-body-sm text-on-surface-variant">
                        {formatIndianDate(scoreStats.low.recordedAt)}
                      </span>
                    </div>
                  </div>
                ) : null}
                <div className="rounded-md glass-soft border border-border p-sm sm:p-md">
                  <ScoreHistoryChart
                    entries={scores}
                    range={scoreRange}
                    ariaLabel={`Credit score history for ${scoreRange}`}
                  />
                </div>
                <p className="font-body text-body-sm text-on-surface-variant">
                  Entries are self-reported, app-estimated or illustrative samples. CreditCompass does not guarantee score changes.{' '}
                  <Link href="/scores" className="text-secondary-text underline underline-offset-2">
                    Manage score entries
                  </Link>
                </p>
              </>
            )}
          </section>

          {/* 6 Factor Cards Grid (Stitch 09._credit_health_details parity) */}
          <section aria-label="Credit health factors" className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-lg items-stretch">
            {summary.factors.map((factor) => {
              const badge = FACTOR_BADGE[factor.status];
              return (
                <article
                  key={factor.key}
                  className="glass border border-border rounded-lg p-lg flex flex-col justify-between gap-md h-full"
                >
                  <div className="flex items-start justify-between gap-sm">
                    <div>
                      <h2 className="font-title text-title-md text-on-surface">{factor.title}</h2>
                      <span className="font-label text-label-md text-on-surface-variant">
                        {SOURCE_LABEL[factor.dataSource]} · {IMPACT_LABEL[factor.impact]}
                      </span>
                    </div>
                    <span className={`font-label text-label-md px-sm py-xs rounded-full shrink-0 ${badge.cls}`}>
                      {badge.label}
                    </span>
                  </div>

                  <div className="flex flex-col gap-xs">
                    <p className="font-headline text-headline-lg text-on-surface tabular-nums">
                      {factor.headlineValue}
                    </p>
                    {factor.key === 'credit_utilisation' && factor.utilisationPercent !== null && (
                      <div className="w-full h-2 rounded-full bg-surface-container-low overflow-hidden my-xs">
                        <div
                          className={`h-full rounded-full ${
                            factor.utilisationPercent > 30 ? 'bg-warning' : 'bg-secondary'
                          }`}
                          style={{ width: `${Math.min(100, Math.max(0, factor.utilisationPercent))}%` }}
                        />
                      </div>
                    )}
                    <p className="font-body text-body-sm text-on-surface-variant">{factor.summary}</p>
                  </div>
                </article>
              );
            })}
          </section>

          {/* Tracked Utilisation + Attention Summary */}
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-lg">
            <section className="glass border border-border rounded-lg p-lg flex flex-col gap-sm">
              <div className="flex items-center justify-between gap-sm">
                <h2 className="font-title text-title-md text-on-surface">Factors requiring attention</h2>
                <span className="material-symbols-outlined text-[20px] text-secondary-text" aria-hidden="true">lightbulb</span>
              </div>
              {summary.attentionItems.length === 0 ? (
                <p className="font-body text-body-md text-on-surface-variant">
                  No urgent risk flags detected right now. Keep reviewing your habits periodically.
                </p>
              ) : (
                <ul className="flex flex-col gap-xs font-body text-body-sm text-on-surface-variant list-disc pl-lg">
                  {summary.attentionItems.map((item) => (
                    <li key={item}>{item}</li>
                  ))}
                </ul>
              )}
              <div className="pt-sm">
                <Link href="/recommendations" className="font-label text-label-md text-secondary-text hover:underline">
                  See step-by-step recommendations →
                </Link>
              </div>
            </section>

            <section className="glass border border-border rounded-lg p-lg flex flex-col gap-sm">
              <div className="flex items-center justify-between gap-sm">
                <h2 className="font-title text-title-md text-on-surface">Tracked accounts snapshot</h2>
                <Link href="/accounts" className="font-label text-label-md text-secondary-text hover:underline">
                  Manage accounts
                </Link>
              </div>
              <p className="font-body text-body-sm text-on-surface-variant">
                {summary.trackedRevolvingCount} active revolving · {summary.trackedLoanCount} active loan
                {summary.trackedLoanCount === 1 ? '' : 's'} (non-sample)
              </p>
              {BigInt(summary.totalRevolvingLimitPaise) > 0n ? (
                <p className="font-mono text-body-md text-on-surface tabular-nums">
                  {formatINR(createMoneyPaise(BigInt(summary.totalRevolvingBalancePaise)))} used of{' '}
                  {formatINR(createMoneyPaise(BigInt(summary.totalRevolvingLimitPaise)))} total limit
                </p>
              ) : (
                <p className="font-body text-body-sm text-on-surface-variant">
                  Optional: add active credit cards in Credit Accounts for exact INR utilisation tracking.
                </p>
              )}
            </section>
          </div>

          <p className="font-body text-body-sm text-on-surface-variant">
            {summary.disclaimer}
          </p>
        </>
      ) : null}
    </AppShell>
  );
}
