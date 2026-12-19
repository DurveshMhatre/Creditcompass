import { bigint, pgTable, text, timestamp, uuid } from 'drizzle-orm/pg-core';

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
