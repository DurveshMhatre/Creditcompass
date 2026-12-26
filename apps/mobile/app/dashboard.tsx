import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import Svg, { Circle, Defs, LinearGradient, RadialGradient, Rect, Stop } from 'react-native-svg';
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
  BrandMark,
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
import { createThemedStyles, stitchColors, stitchLayout, stitchRadius } from '../src/theme/stitch';
import { useStitchTheme } from '../src/theme/ThemeProvider';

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

// Module-level stale-while-revalidate cache scoped by userId so tab switches render instantly.
const mobileDashboardCache = new Map<string, DashboardData>();

type Settled<T> = { ok: true; value: T } | { ok: false; reason: unknown };

function settle<T>(promise: Promise<T>): Promise<Settled<T>> {
  return promise.then(
    (value) => ({ ok: true, value }) as const,
    (reason: unknown) => ({ ok: false, reason }) as const,
  );
}

function scoreSourceLabel(entry: CreditScoreEntryDto): string {
  if (entry.isOfficialBureauScore) return 'Tracked entry';
  switch (entry.source) {
    case 'illustrative':
      return 'Illustrative · not an official score';
    case 'app_calculated':
      return 'App-calculated · not an official score';
    case 'user_provided':
      return 'Self-reported · not an official score';
    case 'bureau_provided':
      return 'Tracked entry';
    default:
      return 'Self-reported · not an official score';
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
  low: { label: 'Healthy', tone: 'success' },
  moderate_target: { label: 'Target range', tone: 'success' },
  elevated: { label: 'Above 30%', tone: 'warning' },
  high: { label: 'High (>30%)', tone: 'danger' },
  very_high: { label: 'Very high', tone: 'danger' },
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
  const { preference, setPreference } = useStitchTheme();
  const client = useMobileApiClient();
  const userId = session?.user?.id ?? null;
  const cached = userId ? mobileDashboardCache.get(userId) : undefined;
  const [data, setData] = useState<DashboardData>(cached ?? EMPTY_DATA);
  const [failedSections, setFailedSections] = useState<string[]>([]);
  const [loading, setLoading] = useState(!cached);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const loadSeq = useRef(0);

  const load = useCallback(
    async (showSpinner = true) => {
      if (!session || !userId) {
        setLoading(false);
        setRefreshing(false);
        return;
      }
      const seq = ++loadSeq.current;
      const hasCached = mobileDashboardCache.has(userId);
      if (showSpinner && !hasCached) setLoading(true);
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

        setData((prev) => {
          const merged: DashboardData = {
            scores: next.scores ?? prev.scores,
            accounts: next.accounts ?? prev.accounts,
            utilisation: next.utilisation ?? prev.utilisation,
            health: next.health ?? prev.health,
            recommendations: next.recommendations ?? prev.recommendations,
            reminders: next.reminders ?? prev.reminders,
            notifications: next.notifications ?? prev.notifications,
            articles: next.articles ?? prev.articles,
          };
          mobileDashboardCache.set(userId, merged);
          return merged;
        });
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
    [client, session, userId],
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
      <View style={styles.brandEmblem} accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
        <BrandMark size={26} />
      </View>
      <View style={styles.headerText}>
        <StitchText variant="labelMd" color={stitchColors.lightOnSurfaceVariant} numberOfLines={1}>
          {greeting}
        </StitchText>
        <StitchText variant="headlineMd" color={stitchColors.lightOnSurface} accessibilityRole="header" numberOfLines={1}>
          CreditCompass
        </StitchText>
      </View>
      <View style={styles.headerActions}>
        <IconButton
          icon={preference === 'dark' ? 'dark_mode' : preference === 'light' ? 'light_mode' : 'contrast'}
          variant="outline"
          accessibilityLabel={`Theme: ${preference}. Tap to switch theme.`}
          onPress={() => {
            const next = preference === 'system' ? 'light' : preference === 'light' ? 'dark' : 'system';
            void setPreference(next);
          }}
        />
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

            {/* Material A: Signature Ocean Glass Credit Score Hero */}
            <View style={styles.heroCard}>
              <View style={StyleSheet.absoluteFill} pointerEvents="none">
                <Svg width="100%" height="100%" viewBox="0 0 100 100" preserveAspectRatio="none">
                  <Defs>
                    <LinearGradient id="ccHeroGrad" x1="0%" y1="0%" x2="100%" y2="100%">
                      <Stop offset="0%" stopColor="#164E72" stopOpacity={0.97} />
                      <Stop offset="52%" stopColor="#102A43" stopOpacity={0.97} />
                      <Stop offset="100%" stopColor="#2673A6" stopOpacity={0.94} />
                    </LinearGradient>
                    <RadialGradient id="ccHeroOrb" cx="90%" cy="8%" rx="52%" ry="62%">
                      <Stop offset="0%" stopColor="#4C91C8" stopOpacity={0.44} />
                      <Stop offset="60%" stopColor="#4C91C8" stopOpacity={0.14} />
                      <Stop offset="100%" stopColor="#4C91C8" stopOpacity={0} />
                    </RadialGradient>
                  </Defs>
                  <Rect x="0" y="0" width="100" height="100" fill="url(#ccHeroGrad)" />
                  <Rect x="0" y="0" width="100" height="100" fill="url(#ccHeroOrb)" />
                </Svg>
              </View>

              <View style={styles.heroInner}>
              <View style={styles.heroTopRow}>
                <StitchText variant="labelMd" color="#E7F1F8">
                  {latestScore ? `Credit score • ${latestScore.provider}` : 'Credit score'}
                </StitchText>
                <View style={styles.heroSourcePill}>
                  <StitchText variant="labelSm" color="#FFFFFF" numberOfLines={1}>
                    {latestScore
                      ? latestScore.isOfficialBureauScore
                        ? 'Tracked'
                        : latestScore.source === 'illustrative'
                          ? 'Illustrative'
                          : 'Self-reported'
                      : data.scores === null
                        ? 'Unavailable'
                        : 'No score yet'}
                  </StitchText>
                </View>
              </View>

              {data.scores === null ? (
                <>
                  <StitchText variant="displayLgMobile" color="#FFFFFF">
                    —
                  </StitchText>
                  <StitchText variant="bodyMd" color="#E7F1F8">
                    We couldn&apos;t load your score entries right now. Pull to refresh or try again.
                  </StitchText>
                </>
              ) : latestScore && band ? (
                (() => {
                  const pct = Math.max(0, Math.min(100, Math.round(((latestScore.score - SCORE_RANGE.min) / (SCORE_RANGE.max - SCORE_RANGE.min)) * 100)));
                  const ringRadius = 38;
                  const ringCirc = 2 * Math.PI * ringRadius;
                  const ringOffset = ringCirc * (1 - pct / 100);
                  return (
                    <>
                      <View style={styles.heroScoreRow}>
                        <View style={styles.heroScoreBlock}>
                          <View style={styles.scoreLine}>
                            <StitchText
                              variant="displayLgMobile"
                              color="#FFFFFF"
                              tabular
                              accessibilityLabel={`${latestScore.score} out of ${SCORE_RANGE.max}`}
                            >
                              {latestScore.score}
                            </StitchText>
                            <StitchText variant="labelMd" color="#E7F1F8" tabular>
                              / {SCORE_RANGE.max}
                            </StitchText>
                          </View>
                          <View style={styles.deltaRow}>
                            <View style={styles.heroBandPill}>
                              <Icon name="verified" size={14} color="#FFFFFF" />
                              <StitchText variant="labelSm" color="#FFFFFF">
                                {band.label}
                              </StitchText>
                            </View>
                            {scoreDelta !== null ? (
                              <StitchText
                                variant="labelMd"
                                tabular
                                color={scoreDelta > 0 ? '#E7F1F8' : scoreDelta < 0 ? '#FFB4AB' : '#E7F1F8'}
                              >
                                {scoreDelta > 0 ? `+${scoreDelta} pts` : scoreDelta < 0 ? `${scoreDelta} pts` : 'No change'}
                              </StitchText>
                            ) : null}
                          </View>
                          <StitchText variant="bodySm" color="rgba(231, 241, 248, 0.85)" tabular numberOfLines={1}>
                            Recorded {formatIndianDate(latestScore.recordedAt)} · not official
                          </StitchText>
                        </View>

                        {/* Circular Credit Score Range Ring */}
                        <View style={styles.ringWrap} accessible accessibilityLabel={`${pct}% of ${SCORE_RANGE.min} to ${SCORE_RANGE.max} score range`}>
                          <Svg width={92} height={92} viewBox="0 0 100 100">
                            <Circle cx="50" cy="50" r={ringRadius} fill="none" stroke="rgba(231,241,248,0.22)" strokeWidth={8} />
                            <Circle
                              cx="50"
                              cy="50"
                              r={ringRadius}
                              fill="none"
                              stroke="#E7F1F8"
                              strokeWidth={8}
                              strokeLinecap="round"
                              strokeDasharray={`${ringCirc}`}
                              strokeDashoffset={ringOffset}
                              transform="rotate(-90 50 50)"
                            />
                          </Svg>
                          <View style={styles.ringLabel}>
                            <StitchText variant="labelLg" color="#FFFFFF" tabular>
                              {pct}%
                            </StitchText>
                            <StitchText variant="labelSm" color="rgba(231,241,248,0.82)">
                              range
                            </StitchText>
                          </View>
                        </View>
                      </View>

                      <View style={styles.heroTrendRow}>
                        <View style={styles.heroTrendText}>
                          <StitchText variant="labelSm" color="rgba(231,241,248,0.8)">
                            Recorded trend
                          </StitchText>
                          <StitchText variant="labelMd" color="#FFFFFF" tabular numberOfLines={1}>
                            {previousScore && scoreDelta !== null
                              ? `${previousScore.score} → ${latestScore.score} (${scoreDelta >= 0 ? '+' : ''}${scoreDelta} pts)`
                              : '1 entry recorded'}
                          </StitchText>
                        </View>
                        {sparkValues.length > 0 ? (
                          <View style={styles.sparkWrap}>
                            <Sparkline values={sparkValues} width={96} height={32} />
                          </View>
                        ) : null}
                      </View>
                    </>
                  );
                })()
              ) : (
                <>
                  <StitchText variant="headlineMd" color="#FFFFFF">
                    No score recorded yet
                  </StitchText>
                  <StitchText variant="bodyMd" color="#E7F1F8">
                    Add a self-reported score between {SCORE_RANGE.min} and {SCORE_RANGE.max} to track it
                    here. {INDIA_DEFAULTS.country} · {INDIA_DEFAULTS.currency}.
                  </StitchText>
                  <Button
                    label="Add a score"
                    variant="accent"
                    size="sm"
                    icon="add"
                    fullWidth={false}
                    onPress={() => router.push('/health')}
                    accessibilityLabel="Add a self-reported credit score on Credit Health"
                  />
                </>
              )}

              <Pressable
                onPress={() => router.push('/health')}
                accessibilityRole="button"
                accessibilityLabel="View Credit Health"
                style={({ pressed }) => [styles.heroActionBtn, pressed && styles.pressed]}
              >
                <StitchText variant="labelLg" color="#FFFFFF">
                  View Credit Health
                </StitchText>
                <Icon name="arrow_forward" size={18} color="#FFFFFF" />
              </Pressable>
              </View>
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
              Scores and insights are self-reported or illustrative — not official credit scores.
              CreditCompass is educational only and does not access credit reports.
            </StitchText>
          </>
        )}
      </View>
    </Screen>
  );
}

const styles = createThemedStyles((colors) => StyleSheet.create({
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
  brandEmblem: {
    width: 42,
    height: 42,
    borderRadius: stitchRadius.full,
    borderWidth: 1,
    borderColor: colors.glassBorder,
    backgroundColor: colors.glassSurface,
    alignItems: 'center',
    justifyContent: 'center',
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
    backgroundColor: colors.secondary,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1,
    borderColor: colors.lightBackground,
  },
  badgeText: { fontSize: 10, lineHeight: 12 },
  avatar: {
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: colors.accent,
    borderWidth: 1,
    borderColor: colors.lightOutlineVariant,
    alignItems: 'center',
    justifyContent: 'center',
  },
  pressed: { opacity: 0.78 },
  body: { gap: 12, paddingHorizontal: stitchLayout.pageMargin },
  flexText: { flex: 1, gap: 2, minWidth: 0 },
  heroCard: {
    borderRadius: stitchRadius.xl,
    borderTopWidth: 1,
    borderLeftWidth: 1,
    borderRightWidth: 1,
    borderBottomWidth: 1,
    borderTopColor: 'rgba(255, 255, 255, 0.45)',
    borderLeftColor: 'rgba(255, 255, 255, 0.40)',
    borderRightColor: 'rgba(255, 255, 255, 0.16)',
    borderBottomColor: 'rgba(255, 255, 255, 0.16)',
    backgroundColor: '#102A43',
    overflow: 'hidden',
    position: 'relative',
    shadowColor: '#102A43',
    shadowOffset: { width: 0, height: 14 },
    shadowOpacity: 0.24,
    shadowRadius: 24,
    elevation: 6,
  },
  heroInner: {
    padding: 18,
    gap: 10,
    position: 'relative',
    zIndex: 1,
  },
  heroSourcePill: {
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: stitchRadius.full,
    backgroundColor: 'rgba(255, 255, 255, 0.16)',
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.26)',
  },
  heroBandPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: stitchRadius.full,
    backgroundColor: 'rgba(255, 255, 255, 0.16)',
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.25)',
  },
  heroTopRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
  },
  heroScoreRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 12,
  },
  heroScoreBlock: { flex: 1, gap: 6, minWidth: 0 },
  scoreLine: { flexDirection: 'row', alignItems: 'baseline', flexWrap: 'wrap', gap: 6 },
  deltaRow: { flexDirection: 'row', alignItems: 'center', flexWrap: 'wrap', gap: 8 },
  ringWrap: {
    width: 92,
    height: 92,
    alignItems: 'center',
    justifyContent: 'center',
    position: 'relative',
    flexShrink: 0,
  },
  ringLabel: {
    position: 'absolute',
    alignItems: 'center',
    justifyContent: 'center',
  },
  heroTrendRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 12,
    paddingTop: 10,
    borderTopWidth: 1,
    borderTopColor: 'rgba(255, 255, 255, 0.16)',
  },
  heroTrendText: { flex: 1, gap: 2, minWidth: 0 },
  sparkWrap: { width: 96, height: 32, flexShrink: 0 },
  heroActionBtn: {
    minHeight: 44,
    borderRadius: stitchRadius.full,
    backgroundColor: 'rgba(255, 255, 255, 0.16)',
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.28)',
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    marginTop: 2,
  },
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
  rowDivider: { borderTopWidth: 1, borderTopColor: colors.lightOutlineVariant },
  disclaimer: { paddingHorizontal: 8, paddingTop: 4, lineHeight: 17 },
}));
