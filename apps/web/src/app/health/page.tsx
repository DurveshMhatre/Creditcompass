'use client';

import { useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import type { CreditHealthFactorDto, CreditHealthSummaryDto } from '@creditcompass/contracts';
import { createMoneyPaise, formatINR } from '@creditcompass/domain';
import { AppShell } from '@/components/AppShell';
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
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const client = createWebApiClient();
      const data = await client.getCreditHealth();
      setSummary(data);
    } catch (err) {
      setError(getWebApiErrorMessage(err, 'Unable to load credit health.'));
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  const bandStyle = summary ? BAND_STYLES[summary.overallBand] : BAND_STYLES.insufficient_data;

  return (
    <AppShell
      title="Credit Health"
      subtitle="Transparent factor-by-factor educational readiness — never a fabricated 300–900 bureau score."
    >
      {error && (
        <div role="alert" className="bg-danger-container text-on-danger-container border border-danger rounded-md p-md text-body-md">
          {error}
        </div>
      )}

      {loading ? (
        <div className="bg-surface border border-border rounded-lg p-xl text-on-surface-variant">
          Loading your credit health breakdown...
        </div>
      ) : summary ? (
        <>
          {/* Summary Hero Card (matches Stitch 09._credit_health_details) */}
          <section className="bg-surface border border-border rounded-lg p-lg flex flex-col gap-md">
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
                  className="inline-flex items-center gap-xs px-md py-sm rounded bg-primary text-on-primary font-label text-label-lg hover:opacity-95"
                >
                  <span className="material-symbols-outlined text-[18px]" aria-hidden="true">fact_check</span>
                  <span>{summary.assessment ? 'Retake habit check' : 'Start habit check'}</span>
                </Link>
                <Link
                  href="/recommendations"
                  className="inline-flex items-center gap-xs px-md py-sm rounded border border-border bg-surface text-on-surface font-label text-label-lg hover:bg-background"
                >
                  <span className="material-symbols-outlined text-[18px]" aria-hidden="true">lightbulb</span>
                  <span>Recommendations ({summary.recommendationsCount})</span>
                </Link>
              </div>
            </div>

            {summary.latestScore !== null && (
              <div className="pt-sm border-t border-border flex flex-wrap items-center justify-between gap-sm text-body-sm text-on-surface-variant">
                <span>
                  Latest logged score (separate from readiness band):{' '}
                  <strong className="text-on-surface font-mono">{summary.latestScore}</strong>
                  {' · '}
                  <span className="uppercase text-label-sm">{summary.latestScoreSource?.replace(/_/g, ' ')}</span>
                </span>
                <Link href="/scores" className="font-label text-label-md text-secondary-text hover:underline">
                  View score history →
                </Link>
              </div>
            )}
          </section>

          {/* 6 Factor Cards Grid (Stitch 09._credit_health_details parity) */}
          <section aria-label="Credit health factors" className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-lg items-stretch">
            {summary.factors.map((factor) => {
              const badge = FACTOR_BADGE[factor.status];
              return (
                <article
                  key={factor.key}
                  className="bg-surface border border-border rounded-lg p-lg flex flex-col justify-between gap-md h-full"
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
            <section className="bg-surface border border-border rounded-lg p-lg flex flex-col gap-sm">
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

            <section className="bg-surface border border-border rounded-lg p-lg flex flex-col gap-sm">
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
