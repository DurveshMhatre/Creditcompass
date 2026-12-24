import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { useRouter } from 'expo-router';
import type {
  AcademyArticleSummaryDto,
  AggregateUtilisationDto,
  CreditAccountDto,
  CreditHealthSummaryDto,
  CreditScoreEntryDto,
  NotificationDto,
  RecommendationDto,
  ReminderDto,
} from '@creditcompass/contracts';
import {
  INDIA_DEFAULTS,
  SCORE_RANGE,
  createMoneyPaise,
  formatINR,
  formatIndianDate,
} from '@creditcompass/domain';
import {
  Button,
  Card,
  EmptyState,
  ErrorState,
  Icon,
  IconButton,
  InlineAlert,
  LoadingState,
  Pill,
  Screen,
  SectionHeader,
  Sparkline,
  StitchText,
  type PillTone,
} from '../src/components/stitch';
import { getApiErrorMessage, useMobileApiClient } from '../src/lib/api';
import { useAuth } from '../src/lib/auth-context';
import {
  formatKolkataLongDate,
  formatRelativeTime,
  getInitials,
  getKolkataGreeting,
  getUserDisplayName,
} from '../src/lib/stitch-format';
import { stitchColors, stitchLayout, stitchRadius } from '../src/theme/stitch';

interface DashboardData {
  scores: CreditScoreEntryDto[] | null;
  accounts: CreditAccountDto[] | null;
  utilisation: AggregateUtilisationDto | null;
  health: CreditHealthSummaryDto | null;
  recommendations: RecommendationDto[] | null;
  reminders: ReminderDto[] | null;
  notifications: { items: NotificationDto[]; unreadCount: number } | null;
  articles: AcademyArticleSummaryDto[] | null;
}

const EMPTY_DATA: DashboardData = {
  scores: null,
  accounts: null,
  utilisation: null,
  health: null,
  recommendations: null,
  reminders: null,
  notifications: null,
  articles: null,
};

type Settled<T> = { ok: true; value: T } | { ok: false; reason: unknown };

function settle<T>(promise: Promise<T>): Promise<Settled<T>> {
  return promise.then(
    (value) => ({ ok: true, value }) as const,
    (reason: unknown) => ({ ok: false, reason }) as const,
  );
}

function scoreSourceLabel(entry: CreditScoreEntryDto): string {
  if (entry.isOfficialBureauScore) return 'Bureau-provided';
  switch (entry.source) {
    case 'illustrative':
      return 'Illustrative · not a bureau score';
    case 'app_calculated':
      return 'App-calculated · not a bureau score';
    case 'user_provided':
      return 'Self-reported · not a bureau score';
    case 'bureau_provided':
      return 'Bureau-provided';
    default:
      return 'Self-reported · not a bureau score';
  }
}

function scoreBand(score: number): { label: string; tone: PillTone } {
  if (score >= 750) return { label: 'Strong', tone: 'success' };
  if (score >= 650) return { label: 'Good', tone: 'success' };
  if (score >= 550) return { label: 'Fair', tone: 'warning' };
  return { label: 'Needs attention', tone: 'danger' };
}

const UTILISATION_BAND: Record<AggregateUtilisationDto['band'], { label: string; tone: PillTone }> = {
  unavailable: { label: 'Not enough data', tone: 'neutral' },
  low: { label: 'Healthy range', tone: 'success' },
  moderate_target: { label: 'Target range', tone: 'success' },
  elevated: { label: 'Above 30% target', tone: 'warning' },
  high: { label: 'High — aim under 30%', tone: 'danger' },
  very_high: { label: 'Very high — aim under 30%', tone: 'danger' },
};

const FACTOR_STATUS: Record<string, { label: string; tone: PillTone }> = {
  strong: { label: 'Strong', tone: 'success' },
  moderate: { label: 'Moderate', tone: 'success' },
  attention: { label: 'Needs attention', tone: 'danger' },
  not_assessed: { label: 'Not assessed', tone: 'neutral' },
};

const FACTOR_SOURCE: Record<string, string> = {
  tracked_accounts: 'From tracked accounts',
  self_assessment: 'From self-assessment',
  calculated_combined: 'Combined tracked + self-assessment',
  not_provided: 'Not provided yet',
};

function factorPill(factor: CreditHealthSummaryDto['factors'][number] | null, healthLoaded: boolean) {
  if (!healthLoaded) return { label: 'Unavailable', tone: 'neutral' as PillTone };
  if (!factor) return { label: 'Not assessed', tone: 'neutral' as PillTone };
  return FACTOR_STATUS[factor.status] ?? { label: 'Not assessed', tone: 'neutral' as PillTone };
}

interface MetricItem {
  key: string;
  label: string;
  value: string;
  pill?: { label: string; tone: PillTone };
  sub?: string;
  subTone?: string;
  onPress: () => void;
  accessibilityLabel: string;
}

function MetricCard({ label, value, pill, sub, subTone, onPress, accessibilityLabel }: MetricItem) {
  return (
    <Card onPress={onPress} style={styles.metricCard} accessibilityLabel={accessibilityLabel}>
      <StitchText variant="bodySm" color={stitchColors.lightOnSurfaceVariant}>
        {label}
      </StitchText>
      <StitchText
        variant="headlineMd"
        color={stitchColors.lightOnSurface}
        tabular
        numberOfLines={1}
        adjustsFontSizeToFit
        minimumFontScale={0.7}
      >
        {value}
      </StitchText>
      {pill ? <Pill label={pill.label} tone={pill.tone} /> : null}
      {sub ? (
        <StitchText variant="bodySm" color={subTone ?? stitchColors.lightOnSurfaceVariant} numberOfLines={2}>
          {sub}
        </StitchText>
      ) : null}
    </Card>
  );
}

/**
 * Matches Stitch 10._home_dashboard. Composes a fuller dashboard from existing
 * account, score, credit-health, recommendation, reminder, notification and
 * academy APIs. Every score/value is labelled as self-reported, illustrative or
 * unavailable; nothing is fabricated.
 */
export default function DashboardScreen() {
  const router = useRouter();
  const { user, session } = useAuth();
  const client = useMobileApiClient();
  const [data, setData] = useState<DashboardData>(EMPTY_DATA);
  const [failedSections, setFailedSections] = useState<string[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const loadSeq = useRef(0);

  const load = useCallback(
    async (showSpinner = true) => {
      if (!session) {
        setLoading(false);
        setRefreshing(false);
        return;
      }
      const seq = ++loadSeq.current;
      if (showSpinner) setLoading(true);
      else setRefreshing(true);
      setError(null);
      try {
        const [
          scoresR,
          accountsR,
          utilR,
          healthR,
          recR,
          remR,
          notifR,
          articlesR,
        ] = await Promise.all([
          settle(client.listCreditScores()),
          settle(client.listCreditAccounts()),
          settle(client.getAggregateUtilisation()),
          settle(client.getCreditHealth()),
          settle(client.listRecommendations()),
          settle(client.listReminders()),
          settle(client.listNotifications()),
          settle(client.listAcademyArticles()),
        ]);
        if (seq !== loadSeq.current) return;

        const failures: string[] = [];
        const pick = <T,>(label: string, result: Settled<T>): T | null => {
          if (result.ok) return result.value;
          failures.push(label);
          return null;
        };

        const next = {
          scores: pick('scores', scoresR),
          accounts: pick('accounts', accountsR),
          utilisation: pick('utilisation', utilR),
          health: pick('credit health', healthR),
          recommendations: pick('recommendations', recR),
          reminders: pick('reminders', remR),
          notifications: pick('notifications', notifR),
          articles: pick('Credit Academy', articlesR),
        };

        setData((prev) => ({
          scores: next.scores ?? prev.scores,
          accounts: next.accounts ?? prev.accounts,
          utilisation: next.utilisation ?? prev.utilisation,
          health: next.health ?? prev.health,
          recommendations: next.recommendations ?? prev.recommendations,
          reminders: next.reminders ?? prev.reminders,
          notifications: next.notifications ?? prev.notifications,
          articles: next.articles ?? prev.articles,
        }));
        setFailedSections(failures);

        if (failures.length === 8) {
          const firstFailure = [
            scoresR,
            accountsR,
            utilR,
            healthR,
            recR,
            remR,
            notifR,
            articlesR,
          ].find((result) => !result.ok);
          setError(
            firstFailure && !firstFailure.ok
              ? getApiErrorMessage(firstFailure.reason, 'Unable to load your dashboard.')
              : 'Unable to load your dashboard.',
          );
        }
      } finally {
        if (seq === loadSeq.current) {
          setLoading(false);
          setRefreshing(false);
        }
      }
    },
    [client, session],
  );

  useEffect(() => {
    void load();
  }, [load]);

  const hasAnyData = Boolean(
    data.scores ||
      data.accounts ||
      data.utilisation ||
      data.health ||
      data.recommendations ||
      data.reminders ||
      data.notifications ||
      data.articles,
  );

  const sortedScores = useMemo(
    () =>
      [...(data.scores ?? [])].sort(
        (a, b) => new Date(b.recordedAt).getTime() - new Date(a.recordedAt).getTime(),
      ),
    [data.scores],
  );
  const latestScore = sortedScores[0] ?? null;
  const previousScore = sortedScores[1] ?? null;
  const scoreDelta = latestScore && previousScore ? latestScore.score - previousScore.score : null;
  const sparkValues = sortedScores.slice(0, 6).reverse().map((entry) => entry.score);

  const activeAccounts = data.accounts
    ? data.accounts.filter((account) => account.accountStatus === 'active').length
    : null;
  const sampleCount = data.accounts ? data.accounts.filter((account) => account.isSample).length : 0;

  const paymentFactor = data.health?.factors.find((factor) => factor.key === 'payment_habits') ?? null;
  const enquiryFactor =
    data.health?.factors.find((factor) => factor.key === 'enquiry_discipline') ?? null;

  const topRecommendation = useMemo(() => {
    const active = (data.recommendations ?? []).filter((rec) => rec.status === 'active');
    const rank: Record<RecommendationDto['priority'], number> = { high: 0, medium: 1, low: 2 };
    return [...active].sort((a, b) => rank[a.priority] - rank[b.priority])[0] ?? null;
  }, [data.recommendations]);

  const upcomingReminders = useMemo(
    () =>
      [...(data.reminders ?? [])]
        .filter((reminder) => reminder.status === 'active')
        .sort((a, b) => a.nextDueDate.localeCompare(b.nextDueDate))
        .slice(0, 3),
    [data.reminders],
  );

  const recentActivity = useMemo(
    () =>
      [...(data.notifications?.items ?? [])]
        .sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime())
        .slice(0, 3),
    [data.notifications],
  );

  const pickArticle = useMemo(() => {
    const list = data.articles ?? [];
    return list.find((article) => article.bookmarked) ?? list[0] ?? null;
  }, [data.articles]);

  const unreadCount = data.notifications?.unreadCount ?? null;
  const hasUnread = unreadCount !== null && unreadCount > 0;

  const displayName = user ? getUserDisplayName(user, 'there') : 'there';
  const meta = user?.user_metadata;
  const fullName =
    [meta?.full_name, meta?.name, meta?.display_name].find(
      (value): value is string => typeof value === 'string' && value.trim().length > 0,
    ) ??
    user?.email ??
    'CreditCompass Member';
  const initials = getInitials(fullName);
  const greeting = `${getKolkataGreeting()}, ${displayName}.`;
  const dateLabel = formatKolkataLongDate();

  const utilisation = data.utilisation;
  const utilisationPill = utilisation
    ? UTILISATION_BAND[utilisation.band]
    : { label: 'Unavailable', tone: 'neutral' as PillTone };
  const utilisationSub =
    utilisation && utilisation.percentage !== null
      ? `${formatINR(createMoneyPaise(BigInt(utilisation.totalBalancePaise)))} of ${formatINR(
          createMoneyPaise(BigInt(utilisation.totalLimitPaise)),
        )} limit`
      : utilisation
        ? 'Add a revolving account'
        : 'Could not load utilisation';

  const metrics: MetricItem[] = [
    {
      key: 'utilisation',
      label: 'Credit utilisation',
      value: utilisation && utilisation.percentage !== null ? `${utilisation.percentage}%` : 'N/A',
      pill: utilisationPill,
      sub: utilisationSub,
      onPress: () => router.push('/health'),
      accessibilityLabel:
        utilisation && utilisation.percentage !== null
          ? `Credit utilisation ${utilisation.percentage} percent, ${utilisationPill.label}. Open Credit Health.`
          : 'Credit utilisation unavailable. Open Credit Health.',
    },
    {
      key: 'payment-history',
      label: 'Payment history',
      value: paymentFactor?.headlineValue ?? 'N/A',
      pill: factorPill(paymentFactor, data.health !== null),
      sub: paymentFactor
        ? 'View details'
        : data.health
          ? 'Complete assessment'
          : 'Unavailable',
      onPress: () => router.push('/health'),
      accessibilityLabel: `Payment history: ${
        paymentFactor?.headlineValue ?? 'not available'
      }. Open Credit Health.`,
    },
    {
      key: 'active-accounts',
      label: 'Active accounts',
      value: activeAccounts !== null ? String(activeAccounts) : 'N/A',
      sub:
        data.accounts === null
          ? 'Could not load accounts'
          : sampleCount > 0
            ? `View accounts · ${sampleCount} sample included`
            : 'View accounts',
      subTone: data.accounts === null ? stitchColors.lightOnSurfaceVariant : stitchColors.tealText,
      onPress: () => router.push('/accounts'),
      accessibilityLabel:
        activeAccounts !== null
          ? `Active accounts: ${activeAccounts}. View credit accounts.`
          : 'Active accounts unavailable. Open credit accounts.',
    },
    {
      key: 'recent-enquiries',
      label: 'Recent enquiries',
      value: enquiryFactor?.headlineValue ?? 'N/A',
      pill: factorPill(enquiryFactor, data.health !== null),
      sub: enquiryFactor
        ? 'View details'
        : data.health
          ? 'Complete assessment'
          : 'Unavailable',
      onPress: () => router.push('/health'),
      accessibilityLabel: `Recent enquiries: ${
        enquiryFactor?.headlineValue ?? 'not available'
      }. Open Credit Health.`,
    },
  ];

  const band = latestScore ? scoreBand(latestScore.score) : null;
  const reminderDateLabel = (date: string) => formatIndianDate(`${date}T00:00:00.000Z`);

  const header = (
    <View style={styles.header}>
      <View style={styles.headerText}>
        <StitchText variant="bodySm" color={stitchColors.lightOnSurfaceVariant}>
          {dateLabel}
        </StitchText>
        <StitchText variant="headlineMd" color={stitchColors.lightOnSurface} accessibilityRole="header" numberOfLines={1}>
          {greeting}
        </StitchText>
      </View>
      <View style={styles.headerActions}>
        <View style={styles.bellWrap}>
          <IconButton
            icon="notifications"
            variant="outline"
            accessibilityLabel={
              unreadCount !== null && unreadCount > 0
                ? `Notifications, ${unreadCount} unread`
                : 'Notifications'
            }
            onPress={() => router.push('/notifications')}
          />
          {hasUnread && unreadCount !== null ? (
            <View style={styles.badge} pointerEvents="none">
              <StitchText variant="labelSm" color={stitchColors.onSecondary} style={styles.badgeText}>
                {unreadCount > 99 ? '99+' : unreadCount}
              </StitchText>
            </View>
          ) : null}
        </View>
        <Pressable
          onPress={() => router.push('/profile')}
          accessibilityRole="button"
          accessibilityLabel={`${fullName} profile`}
          hitSlop={4}
          style={({ pressed }) => [styles.avatar, pressed && styles.pressed]}
        >
          <StitchText variant="labelMd" color={stitchColors.lightPrimary}>
            {initials}
          </StitchText>
        </Pressable>
      </View>
    </View>
  );

  return (
    <Screen
      bottomTab="home"
      padded={false}
      refreshing={refreshing}
      onRefresh={session ? () => void load(false) : undefined}
      contentStyle={styles.scrollContent}
    >
      {header}

      <View style={styles.body}>
        {!session ? (
          <EmptyState
            icon="lock"
            title="Sign in to view your dashboard"
            description="Your tracked accounts, scores and reminders are private to your account."
            actionLabel="Sign in"
            onAction={() => router.replace('/sign-in')}
          />
        ) : loading && !hasAnyData ? (
          <LoadingState label="Loading your dashboard..." rows={4} />
        ) : error && !hasAnyData ? (
          <ErrorState
            title="Unable to load your dashboard"
            message={error}
            actionLabel="Try again"
            onAction={() => void load()}
          />
        ) : (
          <>
            {error ? (
              <InlineAlert
                tone="danger"
                message={error}
                actionLabel="Retry"
                onAction={() => void load(false)}
              />
            ) : failedSections.length > 0 ? (
              <InlineAlert
                tone="warning"
                message={`Some dashboard sections are unavailable right now: ${failedSections.join(', ')}.`}
                actionLabel="Retry"
                onAction={() => void load(false)}
              />
            ) : null}

            {/* Hero credit score card */}
            <View style={styles.heroCard}>
              <View style={styles.heroTopRow}>
                <StitchText variant="labelMd" color={stitchColors.primary90}>
                  Credit Score
                </StitchText>
                {latestScore ? (
                  <Pill label={scoreSourceLabel(latestScore)} tone="primary" />
                ) : data.scores === null ? (
                  <Pill label="Score unavailable" tone="primary" />
                ) : (
                  <Pill label="No score recorded" tone="primary" />
                )}
              </View>

              {data.scores === null ? (
                <>
                  <StitchText variant="displayLgMobile" color={stitchColors.lightOnPrimary}>
                    —
                  </StitchText>
                  <StitchText variant="bodyMd" color={stitchColors.primary90}>
                    We couldn&apos;t load your score entries right now. Pull to refresh or try again.
                  </StitchText>
                </>
              ) : latestScore && band ? (
                <>
                  <View style={styles.heroScoreRow}>
                    <View style={styles.heroScoreBlock}>
                      <View style={styles.scoreLine}>
                        <StitchText
                          variant="displayLgMobile"
                          color={stitchColors.lightOnPrimary}
                          tabular
                          accessibilityLabel={`${latestScore.score} out of ${SCORE_RANGE.max}`}
                        >
                          {latestScore.score}
                        </StitchText>
                        <Pill label={band.label} tone={band.tone} />
                      </View>
                      <View style={styles.deltaRow}>
                        {scoreDelta !== null && previousScore ? (
                          <>
                            <StitchText
                              variant="labelMd"
                              tabular
                              color={
                                scoreDelta > 0
                                  ? stitchColors.accent
                                  : scoreDelta < 0
                                    ? '#FFB4AB'
                                    : stitchColors.primary90
                              }
                            >
                              {scoreDelta > 0
                                ? `+${scoreDelta} pts`
                                : scoreDelta < 0
                                  ? `${scoreDelta} pts`
                                  : 'No change'}
                            </StitchText>
                            <StitchText variant="bodySm" color={stitchColors.primary90} tabular numberOfLines={1}>
                              from {previousScore.score} on {formatIndianDate(previousScore.recordedAt)}
                            </StitchText>
                          </>
                        ) : (
                          <StitchText variant="bodySm" color={stitchColors.primary90}>
                            Only one entry recorded — no trend yet
                          </StitchText>
                        )}
                      </View>
                    </View>
                    {sparkValues.length > 0 ? (
                      <View
                        style={styles.sparkWrap}
                        accessible
                        accessibilityLabel={`Score trend from ${sparkValues.length} self-reported entr${
                          sparkValues.length === 1 ? 'y' : 'ies'
                        }`}
                      >
                        <Sparkline values={sparkValues} width={96} height={44} />
                      </View>
                    ) : null}
                  </View>
                  <StitchText variant="bodySm" color={stitchColors.primary90} numberOfLines={1}>
                    {latestScore.provider} · {SCORE_RANGE.min}–{SCORE_RANGE.max} · Recorded{' '}{formatIndianDate(latestScore.recordedAt)}
                  </StitchText>
                  {!latestScore.isOfficialBureauScore ? (
                    <StitchText variant="bodySm" color={stitchColors.primary90} numberOfLines={1}>
                      {latestScore.source === 'illustrative'
                        ? 'Illustrative score · not official'
                        : latestScore.source === 'app_calculated'
                          ? 'App estimate · not official'
                          : 'Self-reported · not official'}
                    </StitchText>
                  ) : null}
                </>
              ) : (
                <>
                  <StitchText variant="headlineMd" color={stitchColors.lightOnPrimary}>
                    No score recorded yet
                  </StitchText>
                  <StitchText variant="bodyMd" color={stitchColors.primary90}>
                    Add a self-reported score between {SCORE_RANGE.min} and {SCORE_RANGE.max} to track it
                    here. {INDIA_DEFAULTS.country} · {INDIA_DEFAULTS.currency}.
                  </StitchText>
                  <Button
                    label="Add a score"
                    variant="accent"
                    size="sm"
                    icon="add"
                    fullWidth={false}
                    onPress={() => router.push('/scores')}
                    accessibilityLabel="Add a self-reported credit score"
                  />
                </>
              )}

              <Button
                label="View Credit Health"
                variant="secondary"
                iconRight="arrow_forward"
                onPress={() => router.push('/health')}
                accessibilityLabel="View Credit Health"
              />
            </View>

            {/* 2x2 key metrics grid */}
            <View style={styles.metricsGrid} accessibilityLabel="Key credit metrics">
              {[metrics.slice(0, 2), metrics.slice(2, 4)].map((row, rowIndex) => (
                <View key={rowIndex} style={styles.metricsRow}>
                  {row.map((metric) => (
                    <MetricCard
                      key={metric.key}
                      label={metric.label}
                      value={metric.value}
                      pill={metric.pill}
                      sub={metric.sub}
                      subTone={metric.subTone}
                      onPress={metric.onPress}
                      accessibilityLabel={metric.accessibilityLabel}
                    />
                  ))}
                </View>
              ))}
            </View>

            {/* Top recommendation */}
            {data.recommendations === null ? (
              <Card style={styles.placeholderCard}>
                <Pill label="Top recommendation" tone="accent" />
                <StitchText variant="headlineSm">Recommendation unavailable</StitchText>
                <StitchText variant="bodyMd" color={stitchColors.lightOnSurfaceVariant}>
                  We couldn&apos;t load your recommendations right now. Pull to refresh or try again.
                </StitchText>
              </Card>
            ) : topRecommendation ? (
              <Card style={styles.recommendationCard}>
                <View style={styles.cardTopRow}>
                  <Pill label="Top recommendation" tone="accent" />
                  {topRecommendation.effortLabel ? (
                    <StitchText variant="bodySm" color={stitchColors.lightOnSurfaceVariant}>
                      {topRecommendation.effortLabel}
                    </StitchText>
                  ) : null}
                </View>
                <View style={styles.recommendationText}>
                  <StitchText variant="titleMd" color={stitchColors.lightOnSurface}>
                    {topRecommendation.title}
                  </StitchText>
                  <StitchText variant="bodyMd" color={stitchColors.lightOnSurfaceVariant}>
                    {topRecommendation.summary}
                  </StitchText>
                </View>
                <Button
                  label="Review action steps"
                  variant="accent"
                  iconRight="chevron_right"
                  onPress={() =>
                    router.push({
                      pathname: '/recommendation-details',
                      params: { key: topRecommendation.key },
                    })
                  }
                  accessibilityLabel={`Review action steps for ${topRecommendation.title}`}
                />
              </Card>
            ) : (
              <Card
                style={styles.compactRowCard}
                onPress={() => router.push('/recommendations')}
                accessibilityLabel="No new recommendations. View all recommendations."
              >
                <View style={[styles.iconBox, { backgroundColor: stitchColors.successContainer }]}>
                  <Icon name="verified" size={24} color={stitchColors.success} />
                </View>
                <View style={styles.flexText}>
                  <StitchText variant="titleMd">No new recommendations</StitchText>
                  <StitchText variant="bodySm" color={stitchColors.lightOnSurfaceVariant}>
                    You&apos;re all caught up on your current credit action plan.
                  </StitchText>
                </View>
                <Icon name="chevron_right" size={20} color={stitchColors.lightOnSurfaceVariant} />
              </Card>
            )}

            {/* Upcoming reminders */}
            <View style={styles.section}>
              <SectionHeader
                title="Upcoming reminders"
                actionLabel="See all"
                onAction={() => router.push('/reminders')}
              />
              {data.reminders === null ? (
                <Card style={styles.placeholderCard}>
                  <StitchText variant="titleMd">Reminders unavailable</StitchText>
                  <StitchText variant="bodySm" color={stitchColors.lightOnSurfaceVariant}>
                    We couldn&apos;t load your reminders right now.
                  </StitchText>
                </Card>
              ) : upcomingReminders.length === 0 ? (
                <Card
                  style={styles.compactRowCard}
                  onPress={() => router.push('/create-reminder')}
                  accessibilityLabel="No upcoming reminders. Add a reminder."
                >
                  <View style={[styles.iconBox, { backgroundColor: stitchColors.lightSurfaceVariant }]}>
                    <Icon name="notifications_off" size={24} color={stitchColors.lightOnSurfaceVariant} />
                  </View>
                  <View style={styles.flexText}>
                    <StitchText variant="titleMd">No upcoming reminders</StitchText>
                    <StitchText variant="bodySm" color={stitchColors.lightOnSurfaceVariant}>
                      Schedule alerts so you never miss a due date.
                    </StitchText>
                  </View>
                  <StitchText variant="labelMd" color={stitchColors.tealText}>
                    Add
                  </StitchText>
                </Card>
              ) : (
                <View style={styles.stack}>
                  {upcomingReminders.map((reminder) => (
                    <Card
                      key={reminder.id}
                      style={styles.listCard}
                      onPress={() => router.push('/reminders')}
                      accessibilityLabel={`Reminder: ${reminder.title}, due ${reminderDateLabel(
                        reminder.nextDueDate,
                      )}`}
                    >
                      <View style={styles.listRow}>
                        <View style={[styles.iconBox, { backgroundColor: stitchColors.warningContainer }]}>
                          <Icon name="event" size={20} color={stitchColors.onWarningContainer} />
                        </View>
                        <View style={styles.flexText}>
                          <StitchText variant="titleMd" numberOfLines={1}>
                            {reminder.title}
                          </StitchText>
                          <StitchText
                            variant="bodySm"
                            color={stitchColors.lightOnSurfaceVariant}
                            tabular
                            numberOfLines={1}
                          >
                            Due {reminderDateLabel(reminder.nextDueDate)}
                            {reminder.amountPaise !== null
                              ? ` · ${formatINR(createMoneyPaise(BigInt(reminder.amountPaise)))}`
                              : ''}
                          </StitchText>
                        </View>
                        <Icon name="chevron_right" size={20} color={stitchColors.lightOnSurfaceVariant} />
                      </View>
                    </Card>
                  ))}
                </View>
              )}
            </View>

            {/* Recent activity from in-app notifications */}
            <View style={styles.section}>
              <SectionHeader
                title="Recent activity"
                actionLabel="Notifications"
                onAction={() => router.push('/notifications')}
              />
              {data.notifications === null ? (
                <Card style={styles.placeholderCard}>
                  <StitchText variant="titleMd">Recent activity unavailable</StitchText>
                  <StitchText variant="bodySm" color={stitchColors.lightOnSurfaceVariant}>
                    We couldn&apos;t load your notifications right now.
                  </StitchText>
                </Card>
              ) : recentActivity.length === 0 ? (
                <Card style={styles.compactRowCard}>
                  <View style={[styles.iconBox, { backgroundColor: stitchColors.lightSurfaceVariant }]}>
                    <Icon name="inbox" size={24} color={stitchColors.lightOnSurfaceVariant} />
                  </View>
                  <View style={styles.flexText}>
                    <StitchText variant="titleMd">No recent activity yet</StitchText>
                    <StitchText variant="bodySm" color={stitchColors.lightOnSurfaceVariant}>
                      Score updates and payment reminders will appear here.
                    </StitchText>
                  </View>
                </Card>
              ) : (
                <Card padded={false} style={styles.activityCard}>
                  {recentActivity.map((notification, index) => (
                    <Pressable
                      key={notification.id}
                      onPress={() => router.push('/notifications')}
                      accessibilityRole="button"
                      accessibilityLabel={`${notification.title}. ${formatRelativeTime(
                        notification.createdAt,
                      )}. Open notifications.`}
                      style={({ pressed }) => [
                        styles.activityRow,
                        index > 0 && styles.rowDivider,
                        pressed && styles.pressed,
                      ]}
                    >
                      <Icon
                        name={
                          notification.category === 'system'
                            ? 'info'
                            : notification.category === 'reminder_due'
                              ? 'alarm_on'
                              : 'event'
                        }
                        size={20}
                        color={
                          notification.category === 'reminder_due'
                            ? stitchColors.warning
                            : stitchColors.tealText
                        }
                      />
                      <View style={styles.flexText}>
                        <StitchText variant="bodyMd" weight="semibold" numberOfLines={1}>
                          {notification.title}
                        </StitchText>
                        <StitchText
                          variant="bodySm"
                          color={stitchColors.lightOnSurfaceVariant}
                          numberOfLines={2}
                        >
                          {notification.body}
                        </StitchText>
                      </View>
                      <StitchText variant="labelSm" color={stitchColors.secondaryText} tabular>
                        {formatRelativeTime(notification.createdAt)}
                      </StitchText>
                    </Pressable>
                  ))}
                </Card>
              )}
            </View>

            {/* Credit Academy article */}
            <View style={styles.section}>
              <SectionHeader
                title="Credit Academy"
                actionLabel="Browse"
                onAction={() => router.push('/academy')}
              />
              {data.articles === null ? (
                <Card style={styles.placeholderCard}>
                  <StitchText variant="titleMd">Credit Academy unavailable</StitchText>
                  <StitchText variant="bodySm" color={stitchColors.lightOnSurfaceVariant}>
                    We couldn&apos;t load educational guides right now.
                  </StitchText>
                </Card>
              ) : pickArticle ? (
                <Card
                  style={styles.articleCard}
                  onPress={() =>
                    router.push({
                      pathname: '/article-details',
                      params: { slug: pickArticle.slug },
                    })
                  }
                  accessibilityLabel={`Read guide: ${pickArticle.title}`}
                >
                  <View style={styles.flexText}>
                    <StitchText variant="labelSm" color={stitchColors.tealText}>
                      {pickArticle.categoryName}
                    </StitchText>
                    <StitchText variant="titleMd" numberOfLines={2}>
                      {pickArticle.title}
                    </StitchText>
                    <StitchText variant="bodySm" color={stitchColors.lightOnSurfaceVariant}>
                      {pickArticle.readTimeMinutes} min read
                      {pickArticle.completed ? ' · Completed' : ''}
                    </StitchText>
                  </View>
                  <Icon name="menu_book" size={20} color={stitchColors.lightOnSurfaceVariant} />
                </Card>
              ) : (
                <Card
                  style={styles.compactRowCard}
                  onPress={() => router.push('/academy')}
                  accessibilityLabel="No guides available yet. Browse Credit Academy."
                >
                  <View style={[styles.iconBox, { backgroundColor: stitchColors.lightSurfaceVariant }]}>
                    <Icon name="menu_book" size={24} color={stitchColors.lightOnSurfaceVariant} />
                  </View>
                  <View style={styles.flexText}>
                    <StitchText variant="titleMd">No guides available yet</StitchText>
                    <StitchText variant="bodySm" color={stitchColors.lightOnSurfaceVariant}>
                      Browse Credit Academy for plain-language credit education.
                    </StitchText>
                  </View>
                  <StitchText variant="labelMd" color={stitchColors.tealText}>
                    Browse
                  </StitchText>
                </Card>
              )}
            </View>

            <StitchText
              variant="bodySm"
              color={stitchColors.secondaryText}
              align="center"
              style={styles.disclaimer}
            >
              Scores and insights are self-reported or illustrative — not official bureau scores.
              CreditCompass is educational only, not a credit bureau.
            </StitchText>
          </>
        )}
      </View>
    </Screen>
  );
}

const styles = StyleSheet.create({
  scrollContent: { gap: 0, paddingBottom: 16 },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 12,
    paddingHorizontal: stitchLayout.pageMargin,
    paddingTop: 4,
    paddingBottom: 4,
  },
  headerText: { flex: 1, gap: 2, minWidth: 0 },
  headerActions: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  bellWrap: { position: 'relative' },
  badge: {
    position: 'absolute',
    top: -4,
    right: -4,
    minWidth: 20,
    height: 20,
    paddingHorizontal: 4,
    borderRadius: stitchRadius.full,
    backgroundColor: stitchColors.secondary,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1,
    borderColor: stitchColors.lightBackground,
  },
  badgeText: { fontSize: 10, lineHeight: 12 },
  avatar: {
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: stitchColors.accent,
    borderWidth: 1,
    borderColor: stitchColors.lightOutlineVariant,
    alignItems: 'center',
    justifyContent: 'center',
  },
  pressed: { opacity: 0.78 },
  body: { gap: 12, paddingHorizontal: stitchLayout.pageMargin },
  flexText: { flex: 1, gap: 2, minWidth: 0 },
  heroCard: {
    backgroundColor: stitchColors.lightPrimary,
    borderRadius: stitchRadius.lg,
    padding: 16,
    gap: 6,
  },
  heroTopRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
  },
  heroScoreRow: {
    flexDirection: 'row',
    alignItems: 'flex-end',
    justifyContent: 'space-between',
    gap: 12,
  },
  heroScoreBlock: { flex: 1, gap: 4, minWidth: 0 },
  scoreLine: { flexDirection: 'row', alignItems: 'baseline', flexWrap: 'wrap', gap: 8 },
  deltaRow: { flexDirection: 'row', alignItems: 'center', flexWrap: 'wrap', gap: 6 },
  sparkWrap: { width: 96, height: 44, flexShrink: 0 },
  metricsGrid: { gap: 12 },
  metricsRow: { flexDirection: 'row', gap: 12, alignItems: 'stretch' },
  metricCard: { flex: 1, gap: 3, minWidth: 0 },
  section: { gap: 8 },
  stack: { gap: 8 },
  placeholderCard: { gap: 6 },
  recommendationCard: { gap: 12 },
  recommendationText: { gap: 4 },
  cardTopRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
  },
  compactRowCard: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  listCard: {},
  listRow: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  articleCard: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  iconBox: {
    width: 44,
    height: 44,
    borderRadius: stitchRadius.md,
    alignItems: 'center',
    justifyContent: 'center',
    flexShrink: 0,
  },
  activityCard: { overflow: 'hidden' },
  activityRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    paddingHorizontal: 12,
    paddingVertical: 8,
  },
  rowDivider: { borderTopWidth: 1, borderTopColor: stitchColors.lightOutlineVariant },
  disclaimer: { paddingHorizontal: 8, paddingTop: 4, lineHeight: 17 },
});
