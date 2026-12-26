import { bigint, boolean, integer, jsonb, pgTable, text, timestamp, uuid } from 'drizzle-orm/pg-core';

/**
 * Minimal Phase 1 fixture table used to verify Drizzle queries, integer paise storage,
 * and PostgreSQL RLS isolation (Phase 1.7). Full product schema begins in Phase 2+.
 */
export const rlsProbeNotes = pgTable('rls_probe_notes', {
  id: uuid('id').defaultRandom().primaryKey(),
  userId: uuid('user_id').notNull(),
  label: text('label').notNull(),
  amountPaise: bigint('amount_paise', { mode: 'bigint' }).notNull().default(0n),
  currency: text('currency').notNull().default('INR'),
  version: bigint('version', { mode: 'bigint' }).notNull().default(1n),
  createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
  updatedAt: timestamp('updated_at', { withTimezone: true }).notNull().defaultNow(),
});

export type RlsProbeNote = typeof rlsProbeNotes.$inferSelect;
export type NewRlsProbeNote = typeof rlsProbeNotes.$inferInsert;

/**
 * Application user profile linked 1:1 to Supabase Auth user id (`sub`).
 * Enforces unique identity per Auth user and India-first defaults.
 */
export const userProfiles = pgTable('user_profiles', {
  id: uuid('id').primaryKey(),
  displayName: text('display_name').notNull(),
  phone: text('phone'),
  country: text('country').notNull().default('IN'),
  currency: text('currency').notNull().default('INR'),
  locale: text('locale').notNull().default('en-IN'),
  timezone: text('timezone').notNull().default('Asia/Kolkata'),
  appRole: text('app_role').notNull().default('user'),
  onboardingCompletedAt: timestamp('onboarding_completed_at', { withTimezone: true }),
  version: bigint('version', { mode: 'bigint' }).notNull().default(1n),
  createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
  updatedAt: timestamp('updated_at', { withTimezone: true }).notNull().defaultNow(),
});

export type UserProfile = typeof userProfiles.$inferSelect;
export type NewUserProfile = typeof userProfiles.$inferInsert;

/**
 * User-selected onboarding credit goals (Phase 2.3).
 */
export const userGoals = pgTable('user_goals', {
  id: uuid('id').defaultRandom().primaryKey(),
  userId: uuid('user_id').notNull(),
  goalCode: text('goal_code').notNull(),
  createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
});

/**
 * Persisted onboarding credit-situation response per user (Phase 2.3).
 */
export const onboardingResponses = pgTable('onboarding_responses', {
  userId: uuid('user_id').primaryKey(),
  creditSituation: text('credit_situation').notNull(),
  createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
  updatedAt: timestamp('updated_at', { withTimezone: true }).notNull().defaultNow(),
});

/**
 * User-provided (and future source-labelled) credit score history (Phase 2.4).
 * Uses central 300-900 range constraint in DB migration.
 */
export const creditScores = pgTable('credit_scores', {
  id: uuid('id').defaultRandom().primaryKey(),
  userId: uuid('user_id').notNull(),
  score: bigint('score', { mode: 'number' }).notNull(),
  provider: text('provider').notNull(),
  scoreSource: text('score_source').notNull().default('user_provided'),
  recordedAt: timestamp('recorded_at', { withTimezone: true }).notNull(),
  note: text('note'),
  version: bigint('version', { mode: 'bigint' }).notNull().default(1n),
  createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
  updatedAt: timestamp('updated_at', { withTimezone: true }).notNull().defaultNow(),
});

export type CreditScoreRow = typeof creditScores.$inferSelect;

/**
 * Internal report discrepancy tracker (Phase 2.4).
 * Tracks issues inside CreditCompass only — never claims external bureau submission.
 */
export const reportIssues = pgTable('report_issues', {
  id: uuid('id').defaultRandom().primaryKey(),
  userId: uuid('user_id').notNull(),
  category: text('category').notNull(),
  title: text('title').notNull(),
  description: text('description').notNull(),
  evidenceRef: text('evidence_ref'),
  status: text('status').notNull().default('open'),
  version: bigint('version', { mode: 'bigint' }).notNull().default(1n),
  createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
  updatedAt: timestamp('updated_at', { withTimezone: true }).notNull().defaultNow(),
});

export type ReportIssueRow = typeof reportIssues.$inferSelect;

/**
 * Optional user-maintained credit accounts (revolving cards/lines and instalment loans).
 * All monetary fields stored strictly as integer paise (BIGINT). Never stores card numbers or credentials.
 */
export const creditAccounts = pgTable('credit_accounts', {
  id: uuid('id').defaultRandom().primaryKey(),
  userId: uuid('user_id').notNull(),
  accountType: text('account_type').notNull(),
  providerName: text('provider_name'),
  displayName: text('display_name').notNull(),
  creditLimitPaise: bigint('credit_limit_paise', { mode: 'bigint' }),
  outstandingBalancePaise: bigint('outstanding_balance_paise', { mode: 'bigint' }).notNull().default(0n),
  minimumDuePaise: bigint('minimum_due_paise', { mode: 'bigint' }),
  emiAmountPaise: bigint('emi_amount_paise', { mode: 'bigint' }),
  currency: text('currency').notNull().default('INR'),
  dueDay: integer('due_day'),
  accountStatus: text('account_status').notNull().default('active'),
  isSample: boolean('is_sample').notNull().default(false),
  note: text('note'),
  version: bigint('version', { mode: 'bigint' }).notNull().default(1n),
  createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
  updatedAt: timestamp('updated_at', { withTimezone: true }).notNull().defaultNow(),
});

export type CreditAccountRow = typeof creditAccounts.$inferSelect;

/**
 * Dated balance snapshots preserving historical account balances.
 * Same-day updates upsert cleanly via UNIQUE(credit_account_id, effective_date).
 */
export const creditAccountBalanceSnapshots = pgTable('credit_account_balance_snapshots', {
  id: uuid('id').defaultRandom().primaryKey(),
  userId: uuid('user_id').notNull(),
  creditAccountId: uuid('credit_account_id').notNull(),
  balancePaise: bigint('balance_paise', { mode: 'bigint' }).notNull(),
  effectiveDate: text('effective_date').notNull(),
  source: text('source').notNull().default('user_provided'),
  createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
});

export type BalanceSnapshotRow = typeof creditAccountBalanceSnapshots.$inferSelect;

/**
 * Mode 2 self-assessment habit answers (Phase 3.2).
 * Never stores card numbers, bank numbers, CVVs, passwords, or bureau credentials.
 * One active row per user (upserted on submit via user_id unique constraint).
 */
export const creditHealthAssessments = pgTable('credit_health_assessments', {
  id: uuid('id').defaultRandom().primaryKey(),
  userId: uuid('user_id').notNull().unique(),
  usesCreditCards: boolean('uses_credit_cards').notNull(),
  hasActiveLoans: boolean('has_active_loans').notNull(),
  paysEmisOnTime: text('pays_emis_on_time').notNull(),
  paysCardInFull: text('pays_card_in_full').notNull(),
  approxUtilisationBand: text('approx_utilisation_band').notNull(),
  hasOverduePayments: text('has_overdue_payments').notNull(),
  recentCreditApplications: text('recent_credit_applications').notNull(),
  primaryGoal: text('primary_goal').notNull(),
  rulesVersion: text('rules_version').notNull(),
  overallBand: text('overall_band').notNull(),
  version: bigint('version', { mode: 'bigint' }).notNull().default(1n),
  createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
  updatedAt: timestamp('updated_at', { withTimezone: true }).notNull().defaultNow(),
});

export type CreditHealthAssessmentRow = typeof creditHealthAssessments.$inferSelect;

/**
 * Per-user persisted status & completed checklist steps for deterministic recommendations.
 */
export const recommendationStates = pgTable('recommendation_states', {
  id: uuid('id').defaultRandom().primaryKey(),
  userId: uuid('user_id').notNull(),
  recommendationKey: text('recommendation_key').notNull(),
  status: text('status').notNull().default('active'),
  completedSteps: jsonb('completed_steps').$type<number[]>().notNull().default([]),
  version: bigint('version', { mode: 'bigint' }).notNull().default(1n),
  createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
  updatedAt: timestamp('updated_at', { withTimezone: true }).notNull().defaultNow(),
});

export type RecommendationStateRow = typeof recommendationStates.$inferSelect;

/**
 * User-owned habit and credit-improvement actions (Phase 3.3).
 */
export const creditActions = pgTable('credit_actions', {
  id: uuid('id').defaultRandom().primaryKey(),
  userId: uuid('user_id').notNull(),
  title: text('title').notNull(),
  category: text('category').notNull().default('general'),
  priority: text('priority').notNull().default('medium'),
  status: text('status').notNull().default('todo'),
  targetDate: text('target_date'),
  recommendationKey: text('recommendation_key'),
  note: text('note'),
  completedAt: timestamp('completed_at', { withTimezone: true }),
  version: bigint('version', { mode: 'bigint' }).notNull().default(1n),
  createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
  updatedAt: timestamp('updated_at', { withTimezone: true }).notNull().defaultNow(),
});

export type CreditActionRow = typeof creditActions.$inferSelect;

/**
 * Append-only status transition audit log for credit_actions (Phase 3.3).
 */
export const creditActionHistory = pgTable('credit_action_history', {
  id: uuid('id').defaultRandom().primaryKey(),
  userId: uuid('user_id').notNull(),
  actionId: uuid('action_id').notNull(),
  fromStatus: text('from_status'),
  toStatus: text('to_status').notNull(),
  note: text('note'),
  createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
});

export type CreditActionHistoryRow = typeof creditActionHistory.$inferSelect;

/**
 * Persistent payment & credit check-in reminders (Phase 3.4).
 * Uses date-based persistence rather than fragile in-memory timers.
 */
export const reminders = pgTable('reminders', {
  id: uuid('id').defaultRandom().primaryKey(),
  userId: uuid('user_id').notNull(),
  title: text('title').notNull(),
  reminderType: text('reminder_type').notNull().default('payment_due'),
  nextDueDate: text('next_due_date').notNull(),
  recurrence: text('recurrence').notNull().default('monthly'),
  remindDaysBefore: integer('remind_days_before').notNull().default(5),
  amountPaise: bigint('amount_paise', { mode: 'bigint' }),
  currency: text('currency').notNull().default('INR'),
  autopayEnabled: boolean('autopay_enabled').notNull().default(false),
  status: text('status').notNull().default('active'),
  note: text('note'),
  lastCompletedAt: timestamp('last_completed_at', { withTimezone: true }),
  version: bigint('version', { mode: 'bigint' }).notNull().default(1n),
  createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
  updatedAt: timestamp('updated_at', { withTimezone: true }).notNull().defaultNow(),
});

export type ReminderRow = typeof reminders.$inferSelect;

/**
 * In-app notifications generated idempotently via dedupe_key (Phase 3.4).
 */
export const notifications = pgTable('notifications', {
  id: uuid('id').defaultRandom().primaryKey(),
  userId: uuid('user_id').notNull(),
  dedupeKey: text('dedupe_key').notNull(),
  category: text('category').notNull(),
  title: text('title').notNull(),
  body: text('body').notNull(),
  linkHref: text('link_href'),
  isRead: boolean('is_read').notNull().default(false),
  createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
});

export type NotificationRow = typeof notifications.$inferSelect;

/**
 * Per-user notification channel preferences (Phase 3.4).
 * Email/push delivery providers are deferred; flags persist user intent honestly.
 */
export const notificationPreferences = pgTable('notification_preferences', {
  userId: uuid('user_id').primaryKey(),
  inAppEnabled: boolean('in_app_enabled').notNull().default(true),
  emailEnabled: boolean('email_enabled').notNull().default(false),
  pushEnabled: boolean('push_enabled').notNull().default(false),
  defaultDaysBefore: integer('default_days_before').notNull().default(5),
  categoryPreferences: jsonb('category_preferences')
    .$type<Record<string, { inApp?: boolean; email?: boolean; push?: boolean }>>()
    .notNull()
    .default({}),
  updatedAt: timestamp('updated_at', { withTimezone: true }).notNull().defaultNow(),
});

export type NotificationPreferencesRow = typeof notificationPreferences.$inferSelect;

/**
 * Expo/push routing tokens per device (Phase 5.2). Routing only — never an
 * authorization credential. Deactivated on logout or provider rejection.
 */
export const devicePushTokens = pgTable('device_push_tokens', {
  id: uuid('id').defaultRandom().primaryKey(),
  userId: uuid('user_id').notNull(),
  platform: text('platform').notNull(),
  token: text('token').notNull(),
  deviceLabel: text('device_label'),
  isActive: boolean('is_active').notNull().default(true),
  lastSeenAt: timestamp('last_seen_at', { withTimezone: true }).notNull().defaultNow(),
  createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
  updatedAt: timestamp('updated_at', { withTimezone: true }).notNull().defaultNow(),
});

export type DevicePushTokenRow = typeof devicePushTokens.$inferSelect;

/**
 * DB-backed notification delivery outbox (Phase 5.2). Claimed with a lease,
 * retried with bounded attempts; one row per (notification, channel).
 */
export const notificationDeliveries = pgTable('notification_deliveries', {
  id: uuid('id').defaultRandom().primaryKey(),
  userId: uuid('user_id').notNull(),
  notificationId: uuid('notification_id').notNull(),
  channel: text('channel').notNull(),
  status: text('status').notNull().default('pending'),
  attempts: integer('attempts').notNull().default(0),
  maxAttempts: integer('max_attempts').notNull().default(3),
  nextAttemptAt: timestamp('next_attempt_at', { withTimezone: true }).notNull().defaultNow(),
  claimedAt: timestamp('claimed_at', { withTimezone: true }),
  claimedBy: text('claimed_by'),
  leaseExpiresAt: timestamp('lease_expires_at', { withTimezone: true }),
  lastError: text('last_error'),
  sentAt: timestamp('sent_at', { withTimezone: true }),
  createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
  updatedAt: timestamp('updated_at', { withTimezone: true }).notNull().defaultNow(),
});

export type NotificationDeliveryRow = typeof notificationDeliveries.$inferSelect;

/**
 * Credit Academy CMS categories & articles (Phase 3.5).
 * Published articles are publicly readable; writes require app_role = 'admin'.
 */
export const academyCategories = pgTable('academy_categories', {
  id: uuid('id').defaultRandom().primaryKey(),
  slug: text('slug').notNull().unique(),
  name: text('name').notNull(),
  description: text('description'),
  sortOrder: integer('sort_order').notNull().default(0),
});

export const academyArticles = pgTable('academy_articles', {
  id: uuid('id').defaultRandom().primaryKey(),
  slug: text('slug').notNull().unique(),
  title: text('title').notNull(),
  summary: text('summary').notNull(),
  categorySlug: text('category_slug').notNull(),
  readTimeMinutes: integer('read_time_minutes').notNull().default(5),
  bodyMarkdown: text('body_markdown').notNull(),
  status: text('status').notNull().default('draft'),
  publishedAt: timestamp('published_at', { withTimezone: true }),
  authorUserId: uuid('author_user_id'),
  createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
  updatedAt: timestamp('updated_at', { withTimezone: true }).notNull().defaultNow(),
});

export type AcademyArticleRow = typeof academyArticles.$inferSelect;

export const academyBookmarks = pgTable('academy_bookmarks', {
  id: uuid('id').defaultRandom().primaryKey(),
  userId: uuid('user_id').notNull(),
  articleId: uuid('article_id').notNull(),
  createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
});

export const academyProgress = pgTable('academy_progress', {
  id: uuid('id').defaultRandom().primaryKey(),
  userId: uuid('user_id').notNull(),
  articleId: uuid('article_id').notNull(),
  completedAt: timestamp('completed_at', { withTimezone: true }).notNull().defaultNow(),
});

/**
 * Phase 4: AI personalisation consent (explicit opt-in; never auto-enabled).
 */
export const aiConsents = pgTable('ai_consents', {
  userId: uuid('user_id').primaryKey(),
  personalizedContextEnabled: boolean('personalized_context_enabled').notNull().default(false),
  updatedAt: timestamp('updated_at', { withTimezone: true }).notNull().defaultNow(),
});

export const aiConversations = pgTable('ai_conversations', {
  id: uuid('id').defaultRandom().primaryKey(),
  userId: uuid('user_id').notNull(),
  title: text('title').notNull().default('New conversation'),
  mode: text('mode').notNull().default('educational'),
  createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
  updatedAt: timestamp('updated_at', { withTimezone: true }).notNull().defaultNow(),
});

export type AiConversationRow = typeof aiConversations.$inferSelect;

export const aiMessages = pgTable('ai_messages', {
  id: uuid('id').defaultRandom().primaryKey(),
  conversationId: uuid('conversation_id').notNull(),
  userId: uuid('user_id').notNull(),
  role: text('role').notNull(),
  content: text('content').notNull(),
  status: text('status').notNull().default('completed'),
  provider: text('provider'),
  model: text('model'),
  contextSummary: text('context_summary'),
  academyRefs: jsonb('academy_refs').$type<Array<{ slug: string; title: string; categoryName: string }>>().notNull().default([]),
  promptVersion: text('prompt_version'),
  createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
});

export type AiMessageRow = typeof aiMessages.$inferSelect;

export const aiMessageFeedback = pgTable('ai_message_feedback', {
  id: uuid('id').defaultRandom().primaryKey(),
  userId: uuid('user_id').notNull(),
  messageId: uuid('message_id').notNull(),
  rating: text('rating').notNull(),
  comment: text('comment'),
  createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
});

export const aiPlans = pgTable('ai_plans', {
  id: uuid('id').defaultRandom().primaryKey(),
  userId: uuid('user_id').notNull(),
  title: text('title').notNull(),
  goal: text('goal').notNull(),
  summary: text('summary').notNull(),
  observations: jsonb('observations').$type<string[]>().notNull().default([]),
  proposedActions: jsonb('proposed_actions')
    .$type<Array<{
      title: string;
      description: string;
      priority: 'high' | 'medium' | 'low';
      timeframe: string;
      category: string;
      accepted: boolean;
      actionId: string | null;
    }>>()
    .notNull()
    .default([]),
  status: text('status').notNull().default('draft'),
  provider: text('provider'),
  model: text('model'),
  createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
  updatedAt: timestamp('updated_at', { withTimezone: true }).notNull().defaultNow(),
});

export type AiPlanRow = typeof aiPlans.$inferSelect;

/**
 * Privacy-safe AI operational usage logs (NO raw prompts or financial context).
 */
export const aiUsageLogs = pgTable('ai_usage_logs', {
  id: uuid('id').defaultRandom().primaryKey(),
  userId: uuid('user_id').notNull(),
  feature: text('feature').notNull(),
  provider: text('provider').notNull(),
  model: text('model').notNull(),
  status: text('status').notNull(),
  errorCategory: text('error_category'),
  fallbackUsed: boolean('fallback_used').notNull().default(false),
  latencyMs: integer('latency_ms').notNull().default(0),
  promptTokens: integer('prompt_tokens'),
  completionTokens: integer('completion_tokens'),
  promptVersion: text('prompt_version').notNull(),
  createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
});

/**
 * Synced active device sessions across Web, Android, and iOS.
 * Stores no IP addresses or auth tokens — only a random per-device key and display label.
 */
export const userSessions = pgTable('user_sessions', {
  id: uuid('id').defaultRandom().primaryKey(),
  userId: uuid('user_id').notNull(),
  deviceKey: text('device_key').notNull(),
  platform: text('platform').notNull(),
  deviceLabel: text('device_label').notNull(),
  lastActiveAt: timestamp('last_active_at', { withTimezone: true }).notNull().defaultNow(),
  createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
});

export type UserSessionRow = typeof userSessions.$inferSelect;
