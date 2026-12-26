'use client';

import { useCallback, useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import type {
  AcademyArticleSummaryDto,
  AggregateUtilisationDto,
  CreditAccountDto,
  CreditActionDto,
  CreditHealthSummaryDto,
  CreditScoreEntryDto,
  NotificationDto,
  RecommendationDto,
  ReminderDto,
} from '@creditcompass/contracts';
import {
  SCORE_RANGE,
  createMoneyPaise,
  formatINR,
  formatIndianDate,
} from '@creditcompass/domain';
import { AppShell } from '@/components/AppShell';
import { ScoreHistoryChart } from '@/components/StitchCharts';
import {
  Icon,
  PageSection,
  SkeletonBlock,
  stitchAlertError,
  stitchChipDanger,
  stitchChipPrimary,
  stitchChipSuccess,
  stitchChipWarning,
} from '@/components/StitchUI';
import { createWebApiClient, getWebApiErrorMessage } from '@/lib/api';

interface DashboardData {
  scores: CreditScoreEntryDto[] | null;
  health: CreditHealthSummaryDto | null;
  utilisation: AggregateUtilisationDto | null;
  accounts: CreditAccountDto[] | null;
  recommendations: RecommendationDto[] | null;
  reminders: ReminderDto[] | null;
  notifications: { items: NotificationDto[]; unreadCount: number } | null;
  actions: { items: CreditActionDto[]; counts: { open: number; completed: number } } | null;
  articles: AcademyArticleSummaryDto[] | null;
}

const EMPTY_DATA: DashboardData = {
  scores: null,
  health: null,
  utilisation: null,
  accounts: null,
  recommendations: null,
  reminders: null,
  notifications: null,
  actions: null,
  articles: null,
};

// Module-level stale-while-revalidate cache scoped by user email for instant repeat navigation.
const webDashboardCache = new Map<string, DashboardData>();

const UTILISATION_BAND: Record<
  AggregateUtilisationDto['band'],
  { label: string; cls: string }
> = {
  unavailable: { label: 'Not enough data', cls: stitchChipPrimary },
  low: { label: 'Healthy range', cls: stitchChipSuccess },
  moderate_target: { label: 'Target range', cls: stitchChipSuccess },
  elevated: { label: 'Above 30% target', cls: stitchChipWarning },
  high: { label: 'High — aim under 30%', cls: stitchChipDanger },
  very_high: { label: 'Very high — aim under 30%', cls: stitchChipDanger },
};

const FACTOR_STATUS: Record<string, { label: string; cls: string }> = {
  strong: { label: 'Strong', cls: stitchChipSuccess },
  moderate: { label: 'Steady', cls: stitchChipSuccess },
  attention: { label: 'Attention', cls: stitchChipWarning },
  not_assessed: { label: 'Not assessed', cls: stitchChipPrimary },
};

const PRIORITY_BADGE: Record<RecommendationDto['priority'], { label: string; cls: string }> = {
  high: { label: 'High priority', cls: stitchChipWarning },
  medium: { label: 'Medium priority', cls: stitchChipPrimary },
  low: { label: 'Low priority', cls: stitchChipSuccess },
};

const PRIORITY_ORDER: Record<RecommendationDto['priority'], number> = {
  high: 0,
  medium: 1,
  low: 2,
};

function scoreBand(score: number): { label: string; cls: string } {
  if (score >= 750) return { label: 'Strong', cls: stitchChipSuccess };
  if (score >= 650) return { label: 'Good', cls: stitchChipSuccess };
  if (score >= 550) return { label: 'Fair', cls: stitchChipWarning };
  return { label: 'Needs attention', cls: stitchChipDanger };
}

function scoreSourceLabel(entry: CreditScoreEntryDto): string {
  if (entry.isOfficialBureauScore) return 'Tracked entry';
  switch (entry.source) {
    case 'illustrative':
      return 'Illustrative sample';
    case 'app_calculated':
      return 'App estimate';
    case 'bureau_provided':
      return 'Tracked source';
    default:
      return 'Self-reported';
  }
}

function formatPaise(value: string): string {
  try {
    return formatINR(createMoneyPaise(BigInt(value)));
  } catch {
    return '—';
  }
}

function greetingForNow(): string {
  try {
    const hour = Number(
      new Intl.DateTimeFormat('en-IN', {
        timeZone: 'Asia/Kolkata',
        hour: 'numeric',
        hour12: false,
      }).format(new Date()),
    );
    if (hour < 12) return 'Good morning';
    if (hour < 17) return 'Good afternoon';
    return 'Good evening';
  } catch {
    return 'Welcome back';
  }
}

function MetricCard({
  href,
  icon,
  label,
  value,
  badge,
  sub,
  accessibilityLabel,
}: {
  href: string;
  icon: string;
  label: string;
  value: string;
  badge: { label: string; cls: string };
  sub: string;
  accessibilityLabel: string;
}) {
  return (
    <Link
      href={href}
      aria-label={accessibilityLabel}
      className="glass border border-border rounded-lg p-md flex flex-col justify-between gap-sm hover:border-secondary transition-colors duration-state-change"
    >
      <div className="flex items-start justify-between gap-xs">
        <span className="font-label text-label-md text-on-surface-variant">{label}</span>
        <Icon name={icon} className="text-[18px] text-on-surface-variant" />
      </div>
      <div className="flex flex-col gap-xs">
        <span className="font-headline text-headline-md text-on-surface tabular-nums truncate">
          {value}
        </span>
        <span className={`${badge.cls} self-start`}>{badge.label}</span>
        <span className="font-body text-body-sm text-on-surface-variant line-clamp-2">{sub}</span>
      </div>
    </Link>
  );
}

export function DashboardOverview({ email }: { email: string | null }) {
  const cacheKey = email ?? '__signed_in__';
  const cached = webDashboardCache.get(cacheKey);
  const [data, setData] = useState<DashboardData>(cached ?? EMPTY_DATA);
  const [failedSections, setFailedSections] = useState<string[]>([]);
  const [loading, setLoading] = useState(!cached);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    if (!webDashboardCache.has(cacheKey)) {
      setLoading(true);
    }
    setError(null);
    const client = createWebApiClient();
    const results = await Promise.allSettled([
      client.listCreditScores(),
      client.getCreditHealth(),
      client.getAggregateUtilisation(),
      client.listCreditAccounts(),
      client.listRecommendations(),
      client.listReminders(),
      client.listNotifications(),
      client.listActions(),
      client.listAcademyArticles(),
    ]);

    const failures: string[] = [];
    const pick = <T,>(label: string, result: PromiseSettledResult<T>): T | null => {
      if (result.status === 'fulfilled') return result.value;
      failures.push(label);
      return null;
    };

    const scoresR = results[0] as PromiseSettledResult<CreditScoreEntryDto[]>;
    const healthR = results[1] as PromiseSettledResult<CreditHealthSummaryDto>;
    const utilR = results[2] as PromiseSettledResult<AggregateUtilisationDto>;
    const accountsR = results[3] as PromiseSettledResult<CreditAccountDto[]>;
    const recsR = results[4] as PromiseSettledResult<RecommendationDto[]>;
    const remindersR = results[5] as PromiseSettledResult<ReminderDto[]>;
    const notifR = results[6] as PromiseSettledResult<{ items: NotificationDto[]; unreadCount: number }>;
    const actionsR = results[7] as PromiseSettledResult<{
      items: CreditActionDto[];
      counts: { open: number; completed: number };
    }>;
    const articlesR = results[8] as PromiseSettledResult<AcademyArticleSummaryDto[]>;

    const next: DashboardData = {
      scores: pick('scores', scoresR),
      health: pick('credit health', healthR),
      utilisation: pick('utilisation', utilR),
      accounts: pick('accounts', accountsR),
      recommendations: pick('recommendations', recsR),
      reminders: pick('reminders', remindersR),
      notifications: pick('notifications', notifR),
      actions: pick('actions', actionsR),
      articles: pick('Credit Academy', articlesR),
    };
    setData((prev) => {
      const merged: DashboardData = {
        scores: next.scores ?? prev.scores,
        health: next.health ?? prev.health,
        utilisation: next.utilisation ?? prev.utilisation,
        accounts: next.accounts ?? prev.accounts,
        recommendations: next.recommendations ?? prev.recommendations,
        reminders: next.reminders ?? prev.reminders,
        notifications: next.notifications ?? prev.notifications,
        actions: next.actions ?? prev.actions,
        articles: next.articles ?? prev.articles,
      };
      if (failures.length < 9) {
        webDashboardCache.set(cacheKey, merged);
      }
      return merged;
    });
    setFailedSections(failures);
    setLoading(false);

    if (failures.length === 9) {
      const firstRejected = results.find(
        (result): result is PromiseRejectedResult => result.status === 'rejected',
      );
      setError(
        firstRejected
          ? getWebApiErrorMessage(firstRejected.reason, 'Unable to load your dashboard.')
          : 'Unable to load your dashboard.',
      );
    }
  }, [cacheKey]);

  useEffect(() => {
    void load();
  }, [load]);

  const derived = useMemo(() => {
    const sortedScores = [...(data.scores ?? [])].sort(
      (a, b) => new Date(b.recordedAt).getTime() - new Date(a.recordedAt).getTime(),
    );
    const latestScore = sortedScores[0] ?? null;
    const previousScore = sortedScores[1] ?? null;
    const scoreDelta =
      latestScore && previousScore ? latestScore.score - previousScore.score : null;
    const chartScores = sortedScores.map((entry) => ({
      score: entry.score,
      recordedAt: entry.recordedAt,
    }));

    const paymentFactor =
      data.health?.factors.find((factor) => factor.key === 'payment_habits') ?? null;
    const enquiryFactor =
      data.health?.factors.find((factor) => factor.key === 'enquiry_discipline') ?? null;

    const nonSampleAccounts = (data.accounts ?? []).filter((account) => !account.isSample);
    const revolvingCount =
      data.health?.trackedRevolvingCount ??
      nonSampleAccounts.filter(
        (account) => account.accountType === 'credit_card' && account.accountStatus === 'active',
      ).length;
    const loanCount =
      data.health?.trackedLoanCount ??
      nonSampleAccounts.filter(
        (account) => account.accountType !== 'credit_card' && account.accountStatus === 'active',
      ).length;

    const activeRecommendations = (data.recommendations ?? [])
      .filter((rec) => rec.status === 'active')
      .sort((a, b) => PRIORITY_ORDER[a.priority] - PRIORITY_ORDER[b.priority]);
    const topRecommendation = activeRecommendations[0] ?? null;

    const upcomingReminders = [...(data.reminders ?? [])]
      .filter((reminder) => reminder.status !== 'completed')
      .sort(
        (a, b) => new Date(a.nextDueDate).getTime() - new Date(b.nextDueDate).getTime(),
      )
      .slice(0, 3);

    const recentNotifications = [...(data.notifications?.items ?? [])]
      .sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime())
      .slice(0, 4);

    const utilPercent =
      data.health?.aggregateUtilisationPercent ?? data.utilisation?.percentage ?? null;
    const utilBalance = data.utilisation?.totalBalancePaise ?? data.health?.totalRevolvingBalancePaise;
    const utilLimit = data.utilisation?.totalLimitPaise ?? data.health?.totalRevolvingLimitPaise;
    const utilBand = data.utilisation?.band ?? (utilPercent === null ? 'unavailable' : null);

    return {
      sortedScores,
      latestScore,
      previousScore,
      scoreDelta,
      chartScores,
      paymentFactor,
      enquiryFactor,
      revolvingCount,
      loanCount,
      activeRecommendations,
      topRecommendation,
      upcomingReminders,
      recentNotifications,
      utilPercent,
      utilBalance,
      utilLimit,
      utilBand,
      latestArticle: data.articles?.[0] ?? null,
    };
  }, [data]);

  const {
    latestScore,
    previousScore,
    scoreDelta,
    chartScores,
    paymentFactor,
    enquiryFactor,
    revolvingCount,
    loanCount,
    activeRecommendations,
    topRecommendation,
    upcomingReminders,
    recentNotifications,
    utilPercent,
    utilBalance,
    utilLimit,
    utilBand,
    latestArticle,
  } = derived;

  const latestBand = latestScore ? scoreBand(latestScore.score) : null;
  const paymentStatus = paymentFactor
    ? FACTOR_STATUS[paymentFactor.status] ?? FACTOR_STATUS.not_assessed
    : null;
  const enquiryStatus = enquiryFactor
    ? FACTOR_STATUS[enquiryFactor.status] ?? FACTOR_STATUS.not_assessed
    : null;
  const utilBadge =
    utilBand && UTILISATION_BAND[utilBand]
      ? UTILISATION_BAND[utilBand]
      : utilPercent === null
        ? UTILISATION_BAND.unavailable
        : utilPercent <= 30
          ? UTILISATION_BAND.moderate_target
          : UTILISATION_BAND.elevated;

  return (
    <AppShell
      title="Overview"
      subtitle={
        email
          ? `${greetingForNow()} · Signed in as ${email}`
          : 'Your credit health overview'
      }
    >
      {error && (
        <div role="alert" className={`${stitchAlertError} flex flex-wrap items-center justify-between gap-sm`}>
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

      {failedSections.length > 0 && failedSections.length < 9 && !loading && (
        <div role="status" className={stitchChipWarning}>
          Some sections are unavailable right now: {failedSections.join(', ')}.
        </div>
      )}

      {loading && !data.health && !data.scores ? (
        <div className="flex flex-col gap-lg" aria-busy="true" aria-label="Loading dashboard">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-lg">
            <SkeletonBlock className="lg:col-span-8 h-72" />
            <div className="lg:col-span-4 grid grid-cols-2 gap-md">
              <SkeletonBlock className="h-32" />
              <SkeletonBlock className="h-32" />
              <SkeletonBlock className="h-32" />
              <SkeletonBlock className="h-32" />
            </div>
          </div>
          <SkeletonBlock className="h-40 w-full" />
        </div>
      ) : (
        <>
          <section
            aria-label="Credit score and key metrics"
            className="grid grid-cols-1 lg:grid-cols-12 gap-lg items-stretch"
          >
            {/* Main Credit Score Card (Stitch 08._overview_dashboard) */}
            <article className="ocean-hero lg:col-span-8 relative overflow-hidden rounded-2xl p-lg lg:p-xl flex flex-col justify-between gap-md">
              <div className="pointer-events-none absolute -top-24 -right-20 w-72 h-72 rounded-full bg-sky/40 blur-3xl" aria-hidden="true" />
              <div className="pointer-events-none absolute -bottom-28 -left-16 w-80 h-80 rounded-full bg-primary-deep/60 blur-3xl" aria-hidden="true" />
              <div className="relative flex flex-wrap items-start justify-between gap-sm">
                <div className="flex flex-col gap-xs">
                  <span className="inline-flex items-center gap-xs self-start rounded-full ocean-pill px-sm py-xs font-label text-label-md text-white">
                    <Icon name="auto_awesome" className="text-[14px]" />
                    Ocean Glass overview
                  </span>
                  <h2 className="font-headline text-headline-md text-white">Credit Score</h2>
                  <p className="font-body text-body-sm text-white/70">
                    Illustrative educational tracking — sample or tracked data
                  </p>
                </div>
                <Link
                  href="/health"
                  className="inline-flex items-center gap-xs px-sm py-xs min-h-[36px] rounded-full ocean-pill font-label text-label-md text-white hover:bg-white/20 transition-colors"
                >
                  View Credit Health
                  <Icon name="arrow_forward" className="text-[16px]" />
                </Link>
              </div>

              {data.scores === null ? (
                <div className="flex flex-col gap-xs">
                  <p className="font-headline text-headline-lg text-white">—</p>
                  <p className="font-body text-body-sm text-white/70">
                    We couldn&apos;t load your score entries right now. Refresh or try again.
                  </p>
                </div>
              ) : latestScore && latestBand ? (
                <div className="relative flex flex-wrap items-center gap-lg">
                  <div
                    className="relative flex items-center justify-center w-[148px] h-[148px] shrink-0 rounded-full p-[7px]"
                    style={{
                      background: `conic-gradient(#4C91C8 ${Math.max(
                        4,
                        Math.min(
                          100,
                          ((latestScore.score - SCORE_RANGE.min) / (SCORE_RANGE.max - SCORE_RANGE.min)) * 100,
                        ),
                      )}%, rgba(255,255,255,0.16) 0)`,
                    }}
                  >
                    <div className="w-full h-full rounded-full bg-[#0B1E33]/80 border border-white/20 flex flex-col items-center justify-center backdrop-blur-md">
                      <span className="font-headline text-[44px] leading-none font-bold text-white tabular-nums">
                        {latestScore.score}
                      </span>
                      <span className="font-label text-label-md text-white/70 tabular-nums">
                        / {SCORE_RANGE.max}
                      </span>
                    </div>
                  </div>
                  <div className="flex flex-col gap-xs min-w-0">
                    <div className="flex flex-wrap items-center gap-sm">
                      <span className={`${latestBand.cls} px-sm py-xs rounded-full font-label text-label-md`}>
                        {latestBand.label}
                      </span>
                      {scoreDelta !== null && previousScore ? (
                        <span className="font-label text-label-md text-white/80 tabular-nums">
                          {scoreDelta > 0 ? `+${scoreDelta} pts` : `${scoreDelta} pts`} vs previous{' '}
                          {previousScore.score}
                        </span>
                      ) : (
                        <span className="font-body text-body-sm text-white/70">
                          Only one entry recorded — no trend yet
                        </span>
                      )}
                    </div>
                    <span className="font-body text-body-sm text-white/70 tabular-nums">
                      Scale {SCORE_RANGE.min}–{SCORE_RANGE.max} · Recorded{' '}
                      {formatIndianDate(latestScore.recordedAt)}
                    </span>
                    <span className="font-body text-body-sm text-white/60">
                      An educational tracker — sample or tracked data, not an official bureau score.
                    </span>
                  </div>
                </div>
              ) : (
                <div className="flex flex-col gap-sm">
                  <h3 className="font-headline text-headline-md text-white">
                    No score recorded yet
                  </h3>
                  <p className="font-body text-body-md text-white/70 max-w-xl">
                    Add a self-reported score between {SCORE_RANGE.min} and {SCORE_RANGE.max} to
                    track it here over time.
                  </p>
                  <Link
                    href="/scores"
                    className="inline-flex items-center gap-xs self-start px-md py-sm min-h-[44px] rounded bg-white text-[#164E72] font-label text-label-lg"
                  >
                    <Icon name="add" className="text-[18px]" />
                    Add a score
                  </Link>
                </div>
              )}

              {latestScore && chartScores.length > 0 ? (
                <div className="flex flex-col gap-xs">
                  <div className="rounded-xl bg-white/10 border border-white/15 p-sm backdrop-blur-md">
                    <ScoreHistoryChart
                      entries={chartScores}
                      range="6M"
                      variant="onDark"
                      ariaLabel="6-month credit score trend"
                      className="w-full h-auto"
                    />
                  </div>
                  <div className="flex flex-wrap items-center justify-between gap-xs font-label text-label-md text-white/70">
                    <span>6-month trend</span>
                    <span>
                      Last updated {formatIndianDate(latestScore.recordedAt)} ·{' '}
                      {scoreSourceLabel(latestScore)}
                    </span>
                  </div>
                </div>
              ) : null}
            </article>

            {/* 2x2 key metrics */}
            <div
              className="lg:col-span-4 grid grid-cols-1 sm:grid-cols-2 gap-md"
              aria-label="Key credit metrics"
            >
              <MetricCard
                href="/accounts"
                icon="pie_chart"
                label="Credit utilisation"
                value={utilPercent !== null ? `${utilPercent.toFixed(1)}%` : '—'}
                badge={utilBadge}
                sub={
                  utilBalance !== undefined && utilLimit !== undefined && BigInt(utilLimit) > 0n
                    ? `${formatPaise(utilBalance)} of ${formatPaise(utilLimit)} limit`
                    : 'Add active credit cards to track exact utilisation'
                }
                accessibilityLabel={`Credit utilisation ${utilPercent !== null ? `${utilPercent.toFixed(1)} percent` : 'unavailable'}. Open Credit Accounts.`}
              />
              <MetricCard
                href="/health"
                icon="verified"
                label="Payment history"
                value={paymentFactor?.headlineValue ?? '—'}
                badge={paymentStatus ?? { label: 'Not assessed', cls: stitchChipPrimary }}
                sub={paymentFactor?.summary ?? 'Complete the habit self-assessment to assess payment habits.'}
                accessibilityLabel={`Payment history ${paymentFactor?.headlineValue ?? 'not assessed'}. Open Credit Health.`}
              />
              <MetricCard
                href="/accounts"
                icon="credit_card"
                label="Credit accounts"
                value={String(revolvingCount + loanCount)}
                badge={{
                  label: revolvingCount + loanCount > 0 ? 'Tracked accounts' : 'No accounts yet',
                  cls: revolvingCount + loanCount > 0 ? stitchChipSuccess : stitchChipPrimary,
                }}
                sub={`${revolvingCount} revolving ${revolvingCount === 1 ? 'card' : 'cards'} · ${loanCount} ${
                  loanCount === 1 ? 'instalment loan' : 'instalment loans'
                }`}
                accessibilityLabel={`Credit accounts: ${revolvingCount} revolving and ${loanCount} instalment loans. Open Credit Accounts.`}
              />
              <MetricCard
                href="/health"
                icon="manage_search"
                label="Recent enquiries"
                value={enquiryFactor?.headlineValue ?? '—'}
                badge={enquiryStatus ?? { label: 'Not assessed', cls: stitchChipPrimary }}
                sub={enquiryFactor?.summary ?? 'Record recent credit applications in the habit check.'}
                accessibilityLabel={`Recent enquiries ${enquiryFactor?.headlineValue ?? 'not assessed'}. Open Credit Health.`}
              />
            </div>
          </section>

          <div className="grid grid-cols-1 lg:grid-cols-12 gap-lg items-start">
            <div className="lg:col-span-8 flex flex-col gap-lg">
              {/* Top recommended action */}
              {data.recommendations === null ? (
                <PageSection title="Top recommended action">
                  <p className="font-body text-body-md text-on-surface-variant">
                    Recommendations are unavailable right now. Refresh or try again.
                  </p>
                </PageSection>
              ) : topRecommendation ? (
                <section className="glass border border-border rounded-lg p-lg lg:p-xl flex flex-col gap-md">
                  <div className="flex flex-wrap items-center justify-between gap-sm">
                    <span className={stitchChipPrimary}>
                      <Icon name="lightbulb" className="text-[16px]" />
                      Top recommended action
                    </span>
                    <span className={`${PRIORITY_BADGE[topRecommendation.priority].cls} px-sm py-xs rounded-full font-label text-label-md`}>
                      {PRIORITY_BADGE[topRecommendation.priority].label}
                    </span>
                  </div>
                  <div className="flex flex-col gap-xs">
                    <h2 className="font-headline text-headline-sm text-on-surface">
                      {topRecommendation.title}
                    </h2>
                    <p className="font-body text-body-md text-on-surface-variant">
                      {topRecommendation.summary}
                    </p>
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-sm glass-soft border border-border rounded-md p-md">
                    <p className="font-body text-body-sm text-on-surface">
                      <span className="font-label text-label-md">Suggested action:</span>{' '}
                      {topRecommendation.suggestedAction}
                    </p>
                    <p className="font-body text-body-sm text-on-surface-variant">
                      <span className="font-label text-on-surface">Why it matters:</span>{' '}
                      {topRecommendation.whyItMatters}
                    </p>
                  </div>
                  <div className="flex flex-wrap items-center justify-between gap-sm">
                    <div className="flex flex-wrap items-center gap-xs font-label text-label-md text-on-surface-variant">
                      <span>{topRecommendation.effortLabel}</span>
                      <span aria-hidden="true">·</span>
                      <span>{topRecommendation.dataSourceLabel}</span>
                    </div>
                    <Link
                      href={`/recommendations/${topRecommendation.key}`}
                      className="inline-flex items-center gap-xs px-md py-sm min-h-[44px] rounded bg-primary text-white font-label text-label-lg hover:opacity-95"
                    >
                      Review action steps
                      <Icon name="arrow_forward" className="text-[18px]" />
                    </Link>
                  </div>
                </section>
              ) : (
                <PageSection
                  title="Top recommended action"
                  subtitle="No active recommendations right now."
                >
                  <p className="font-body text-body-md text-on-surface-variant">
                    Complete or update your Credit Health habit check to generate fresh,
                    explainable next steps.
                  </p>
                  <Link
                    href="/health/assessment"
                    className="inline-flex items-center gap-xs px-md py-sm min-h-[44px] rounded bg-primary text-white font-label text-label-lg self-start"
                  >
                    Start habit check
                  </Link>
                </PageSection>
              )}

              <div className="grid grid-cols-1 md:grid-cols-2 gap-lg">
                {/* Upcoming reminders */}
                <PageSection
                  title="Upcoming reminders"
                  action={
                    <Link
                      href="/reminders"
                      className="font-label text-label-md text-secondary-text hover:underline"
                    >
                      View all
                    </Link>
                  }
                >
                  {data.reminders === null ? (
                    <p className="font-body text-body-sm text-on-surface-variant">
                      Reminders unavailable right now.
                    </p>
                  ) : upcomingReminders.length === 0 ? (
                    <div className="flex flex-col gap-xs">
                      <p className="font-body text-body-sm text-on-surface-variant">
                        No upcoming reminders scheduled.
                      </p>
                      <Link
                        href="/reminders/new"
                        className="font-label text-label-md text-secondary-text hover:underline self-start"
                      >
                        Create a reminder
                      </Link>
                    </div>
                  ) : (
                    <ul className="list-none p-0 m-0 flex flex-col gap-sm">
                      {upcomingReminders.map((reminder) => (
                        <li key={reminder.id} className="flex items-start gap-sm">
                          <span className="w-8 h-8 rounded-full bg-surface-container-low flex items-center justify-center shrink-0">
                            <Icon name="event" className="text-[18px] text-primary" />
                          </span>
                          <div className="min-w-0 flex-1">
                            <p className="font-label text-label-lg text-on-surface truncate">
                              {reminder.title}
                            </p>
                            <p className="font-body text-body-sm text-on-surface-variant">
                              Due {formatIndianDate(reminder.nextDueDate)}
                              {reminder.amountPaise ? ` · ${formatPaise(reminder.amountPaise)}` : ''}
                            </p>
                          </div>
                        </li>
                      ))}
                    </ul>
                  )}
                </PageSection>

                {/* Credit Academy */}
                <PageSection
                  title="Credit Academy"
                  action={
                    <Link
                      href="/academy"
                      className="font-label text-label-md text-secondary-text hover:underline"
                    >
                      Browse
                    </Link>
                  }
                >
                  {latestArticle ? (
                    <div className="flex flex-col gap-xs">
                      <p className="font-label text-label-md text-secondary-text">
                        {latestArticle.categoryName} · {latestArticle.readTimeMinutes} min read
                      </p>
                      <h3 className="font-title text-title-md text-on-surface">
                        {latestArticle.title}
                      </h3>
                      <p className="font-body text-body-sm text-on-surface-variant">
                        {latestArticle.summary}
                      </p>
                      <Link
                        href={`/academy/${latestArticle.slug}`}
                        className="inline-flex items-center gap-xs font-label text-label-md text-secondary-text hover:underline self-start mt-xs"
                      >
                        Read guide
                        <Icon name="arrow_forward" className="text-[16px]" />
                      </Link>
                    </div>
                  ) : (
                    <p className="font-body text-body-sm text-on-surface-variant">
                      No guides available right now. Open Credit Academy to browse published
                      articles.
                    </p>
                  )}
                </PageSection>
              </div>
            </div>

            <div className="lg:col-span-4 flex flex-col gap-lg">
              {/* Improvement opportunities */}
              <PageSection
                title="Improvement opportunities"
                action={
                  <Link
                    href="/recommendations"
                    className="font-label text-label-md text-secondary-text hover:underline"
                  >
                    All recommendations
                  </Link>
                }
              >
                {data.recommendations === null ? (
                  <p className="font-body text-body-sm text-on-surface-variant">
                    Opportunities unavailable right now.
                  </p>
                ) : activeRecommendations.length === 0 ? (
                  <p className="font-body text-body-sm text-on-surface-variant">
                    No active opportunities. Revisit your habit check to refresh guidance.
                  </p>
                ) : (
                  <ul className="list-none p-0 m-0 flex flex-col gap-md">
                    {activeRecommendations.slice(0, 3).map((rec) => (
                      <li key={rec.key} className="flex items-start gap-sm">
                        <span className="w-8 h-8 rounded-full bg-primary-container flex items-center justify-center shrink-0">
                          <Icon name="trending_up" className="text-[18px] text-primary" />
                        </span>
                        <div className="min-w-0 flex-1 flex flex-col gap-xs">
                          <Link
                            href={`/recommendations/${rec.key}`}
                            className="font-label text-label-lg text-on-surface hover:text-secondary-text"
                          >
                            {rec.title}
                          </Link>
                          <p className="font-body text-body-sm text-on-surface-variant">
                            {rec.summary}
                          </p>
                          <span className={`${stitchChipPrimary} self-start`}>
                            Suggested · {rec.priority} priority
                          </span>
                        </div>
                      </li>
                    ))}
                  </ul>
                )}
                {data.actions ? (
                  <p className="font-body text-body-sm text-on-surface-variant border-t border-border pt-sm m-0">
                    {data.actions.counts.open} open · {data.actions.counts.completed} completed in
                    your Action Tracker.
                  </p>
                ) : null}
              </PageSection>

              {/* Recent activity */}
              <PageSection
                title="Recent activity"
                subtitle="Latest in-app updates from your reminders and account."
              >
                {data.notifications === null ? (
                  <p className="font-body text-body-sm text-on-surface-variant">
                    Activity unavailable right now.
                  </p>
                ) : recentNotifications.length === 0 ? (
                  <p className="font-body text-body-sm text-on-surface-variant">
                    No recent activity yet. Reminder alerts and updates will appear here.
                  </p>
                ) : (
                  <ul className="list-none p-0 m-0 flex flex-col gap-md">
                    {recentNotifications.map((notification) => (
                      <li key={notification.id} className="flex items-start gap-sm">
                        <span className="w-8 h-8 rounded-full bg-surface-container-low flex items-center justify-center shrink-0">
                          <Icon
                            name={notification.isRead ? 'notifications' : 'notifications_active'}
                            className="text-[18px] text-primary"
                          />
                        </span>
                        <div className="min-w-0 flex-1">
                          <p className="font-label text-label-lg text-on-surface">
                            {notification.title}
                          </p>
                          <p className="font-body text-body-sm text-on-surface-variant">
                            {notification.body}
                          </p>
                          <p className="font-mono text-mono-sm text-on-surface-variant mt-xs">
                            {formatIndianDate(notification.createdAt)}
                            {!notification.isRead ? ' · Unread' : ''}
                          </p>
                        </div>
                      </li>
                    ))}
                  </ul>
                )}
                {data.notifications && data.notifications.unreadCount > 0 ? (
                  <Link
                    href="/notifications"
                    className="font-label text-label-md text-secondary-text hover:underline"
                  >
                    {data.notifications.unreadCount} unread — view all notifications
                  </Link>
                ) : null}
              </PageSection>
            </div>
          </div>

          <p className="font-body text-body-sm text-on-surface-variant">
            All scores, bands and estimates shown here are self-reported, app estimates or illustrative samples. CreditCompass is an educational
            tool, not a credit bureau, and does not guarantee score changes.
          </p>
        </>
      )}
    </AppShell>
  );
}
