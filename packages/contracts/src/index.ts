import { z } from 'zod';
import {
  APPROX_UTILISATION_BANDS,
  ASSESSMENT_GOALS,
  CARD_PAYMENT_HABITS,
  CREDIT_ACCOUNT_STATUSES,
  CREDIT_ACCOUNT_TYPES,
  CREDIT_SCORE_SOURCES,
  EMI_PAYMENT_HABITS,
  OVERDUE_PAYMENT_STATUSES,
  RECENT_APPLICATION_COUNTS,
  SCORE_RANGE,
} from '@creditcompass/domain';

export const ScoreSourceSchema = z.enum(CREDIT_SCORE_SOURCES);

export type ScoreSource = z.infer<typeof ScoreSourceSchema>;

export const CreditScoreValueSchema = z
  .number()
  .int()
  .min(SCORE_RANGE.min)
  .max(SCORE_RANGE.max);

export const CreditScoreRecordSchema = z.object({
  score: CreditScoreValueSchema,
  source: ScoreSourceSchema,
  recordedAt: z.string().datetime(),
  isOfficialBureauScore: z.boolean(),
  note: z.string().max(280).optional(),
});

export type CreditScoreRecordDto = z.infer<typeof CreditScoreRecordSchema>;

export const MoneyPaiseDtoSchema = z.object({
  amountPaise: z.string().regex(/^-?\d+$/, 'amountPaise must be an integer string'),
  currency: z.string().regex(/^[A-Z]{3}$/, 'currency must be an ISO-4217 code'),
});

export type MoneyPaiseDto = z.infer<typeof MoneyPaiseDtoSchema>;

export const PingResponseSchema = z.object({
  status: z.literal('ok'),
  service: z.literal('creditcompass-api'),
  version: z.string(),
  timestamp: z.string().datetime(),
  database: z.enum(['ready', 'unavailable']),
  scoreRange: z.object({
    min: z.number().int(),
    max: z.number().int(),
  }),
  defaults: z.object({
    country: z.string(),
    currency: z.string(),
    locale: z.string(),
    timezone: z.string(),
  }),
});

export type PingResponse = z.infer<typeof PingResponseSchema>;

export const ApiErrorSchema = z.object({
  error: z.object({
    code: z.string(),
    message: z.string(),
    requestId: z.string(),
  }),
});

export type ApiError = z.infer<typeof ApiErrorSchema>;

export const UserProfileDtoSchema = z.object({
  id: z.string().uuid(),
  displayName: z.string().min(1).max(100),
  phone: z.string().nullable(),
  country: z.string(),
  currency: z.string(),
  locale: z.string(),
  timezone: z.string(),
  onboardingCompletedAt: z.string().datetime().nullable(),
  version: z.string().regex(/^\d+$/),
  createdAt: z.string().datetime(),
  updatedAt: z.string().datetime(),
});

export type UserProfileDto = z.infer<typeof UserProfileDtoSchema>;

export const BootstrapProfileSchema = z.object({
  displayName: z.string().trim().min(1).max(100).optional(),
});

export const UpdateProfileSchema = z.object({
  displayName: z.string().trim().min(2).max(100).optional(),
  phone: z
    .string()
    .trim()
    .regex(/^\+91[6-9]\d{9}$/, 'Phone must be a valid Indian number (+91 followed by 10 digits)')
    .nullable()
    .optional(),
  expectedVersion: z.string().regex(/^\d+$/, 'expectedVersion must be an integer string'),
});

export type UpdateProfileInput = z.infer<typeof UpdateProfileSchema>;

export const ONBOARDING_GOAL_CODES = [
  'understand_scores',
  'improve_credit_health',
  'track_score_changes',
  'learn_responsible_usage',
  'understand_credit_reports',
  'explore_education',
] as const;

export const OnboardingGoalCodeSchema = z.enum(ONBOARDING_GOAL_CODES);
export type OnboardingGoalCode = z.infer<typeof OnboardingGoalCodeSchema>;

export const CREDIT_SITUATION_OPTIONS = [
  'know_score',
  'dont_know_score',
  'never_checked',
  'add_later',
] as const;

export const CreditSituationSchema = z.enum(CREDIT_SITUATION_OPTIONS);
export type CreditSituation = z.infer<typeof CreditSituationSchema>;

export const SaveOnboardingGoalsSchema = z.object({
  goals: z.array(OnboardingGoalCodeSchema).min(1).max(6),
});

export const SaveOnboardingSituationSchema = z.object({
  creditSituation: CreditSituationSchema,
});

export const OnboardingStateDtoSchema = z.object({
  goals: z.array(OnboardingGoalCodeSchema),
  creditSituation: CreditSituationSchema.nullable(),
  completedAt: z.string().datetime().nullable(),
});

export type OnboardingStateDto = z.infer<typeof OnboardingStateDtoSchema>;

export const CreditScoreEntryDtoSchema = z.object({
  id: z.string().uuid(),
  score: CreditScoreValueSchema,
  provider: z.string().min(1).max(80),
  source: ScoreSourceSchema,
  isOfficialBureauScore: z.boolean(),
  recordedAt: z.string().datetime(),
  note: z.string().nullable(),
  version: z.string().regex(/^\d+$/),
  createdAt: z.string().datetime(),
  updatedAt: z.string().datetime(),
});

export type CreditScoreEntryDto = z.infer<typeof CreditScoreEntryDtoSchema>;

export const CreateCreditScoreSchema = z.object({
  score: CreditScoreValueSchema,
  provider: z.string().trim().min(1).max(80),
  recordedAt: z.string().datetime(),
  note: z.string().trim().max(280).optional(),
});

export type CreateCreditScoreInput = z.infer<typeof CreateCreditScoreSchema>;

export const UpdateCreditScoreSchema = z.object({
  score: CreditScoreValueSchema.optional(),
  provider: z.string().trim().min(1).max(80).optional(),
  recordedAt: z.string().datetime().optional(),
  note: z.string().trim().max(280).nullable().optional(),
  expectedVersion: z.string().regex(/^\d+$/),
});

export type UpdateCreditScoreInput = z.infer<typeof UpdateCreditScoreSchema>;

export const REPORT_ISSUE_STATUSES = ['open', 'under_review', 'resolved'] as const;
export const ReportIssueStatusSchema = z.enum(REPORT_ISSUE_STATUSES);
export type ReportIssueStatus = z.infer<typeof ReportIssueStatusSchema>;

export const REPORT_ISSUE_CATEGORIES = [
  'wrong_balance',
  'unknown_account',
  'late_payment_error',
  'personal_info_error',
  'duplicate_entry',
  'other',
] as const;
export const ReportIssueCategorySchema = z.enum(REPORT_ISSUE_CATEGORIES);
export type ReportIssueCategory = z.infer<typeof ReportIssueCategorySchema>;

export const ReportIssueDtoSchema = z.object({
  id: z.string().uuid(),
  category: ReportIssueCategorySchema,
  title: z.string().min(1).max(120),
  description: z.string().max(1000),
  evidenceRef: z.string().nullable(),
  status: ReportIssueStatusSchema,
  version: z.string().regex(/^\d+$/),
  createdAt: z.string().datetime(),
  updatedAt: z.string().datetime(),
});

export type ReportIssueDto = z.infer<typeof ReportIssueDtoSchema>;

export const CreateReportIssueSchema = z.object({
  category: ReportIssueCategorySchema,
  title: z.string().trim().min(2).max(120),
  description: z.string().trim().min(2).max(1000),
  evidenceRef: z.string().trim().max(200).optional(),
});

export type CreateReportIssueInput = z.infer<typeof CreateReportIssueSchema>;

export const UpdateReportIssueSchema = z.object({
  status: ReportIssueStatusSchema.optional(),
  title: z.string().trim().min(2).max(120).optional(),
  description: z.string().trim().min(2).max(1000).optional(),
  evidenceRef: z.string().trim().max(200).nullable().optional(),
  expectedVersion: z.string().regex(/^\d+$/),
});

export type UpdateReportIssueInput = z.infer<typeof UpdateReportIssueSchema>;

export const CreditAccountTypeSchema = z.enum(CREDIT_ACCOUNT_TYPES);
export const CreditAccountStatusSchema = z.enum(CREDIT_ACCOUNT_STATUSES);

const NonNegativePaiseStringSchema = z
  .string()
  .regex(/^\d+$/, 'Amount must be a non-negative integer paise string');

const IsoDateStringSchema = z
  .string()
  .regex(/^\d{4}-\d{2}-\d{2}$/, 'Date must be formatted as YYYY-MM-DD');

export const CreditAccountDtoSchema = z.object({
  id: z.string().uuid(),
  accountType: CreditAccountTypeSchema,
  providerName: z.string().nullable(),
  displayName: z.string().min(1).max(80),
  creditLimitPaise: NonNegativePaiseStringSchema.nullable(),
  outstandingBalancePaise: NonNegativePaiseStringSchema,
  minimumDuePaise: NonNegativePaiseStringSchema.nullable(),
  emiAmountPaise: NonNegativePaiseStringSchema.nullable(),
  currency: z.string().length(3),
  dueDay: z.number().int().min(1).max(31).nullable(),
  accountStatus: CreditAccountStatusSchema,
  isSample: z.boolean(),
  note: z.string().nullable(),
  utilisationPercent: z.number().nullable(),
  availableCreditPaise: z.string().nullable(),
  isOverLimit: z.boolean(),
  version: z.string().regex(/^\d+$/),
  createdAt: z.string().datetime(),
  updatedAt: z.string().datetime(),
});

export type CreditAccountDto = z.infer<typeof CreditAccountDtoSchema>;

export const CreateCreditAccountSchema = z.object({
  accountType: CreditAccountTypeSchema,
  providerName: z.string().trim().max(80).optional(),
  displayName: z.string().trim().min(1).max(80),
  creditLimitPaise: NonNegativePaiseStringSchema.nullable().optional(),
  outstandingBalancePaise: NonNegativePaiseStringSchema,
  minimumDuePaise: NonNegativePaiseStringSchema.nullable().optional(),
  emiAmountPaise: NonNegativePaiseStringSchema.nullable().optional(),
  dueDay: z.number().int().min(1).max(31).nullable().optional(),
  effectiveDate: IsoDateStringSchema.optional(),
  note: z.string().trim().max(280).optional(),
  isSample: z.boolean().optional(),
});

export type CreateCreditAccountInput = z.infer<typeof CreateCreditAccountSchema>;

export const UpdateCreditAccountSchema = z.object({
  providerName: z.string().trim().max(80).nullable().optional(),
  displayName: z.string().trim().min(1).max(80).optional(),
  creditLimitPaise: NonNegativePaiseStringSchema.nullable().optional(),
  outstandingBalancePaise: NonNegativePaiseStringSchema.optional(),
  minimumDuePaise: NonNegativePaiseStringSchema.nullable().optional(),
  emiAmountPaise: NonNegativePaiseStringSchema.nullable().optional(),
  dueDay: z.number().int().min(1).max(31).nullable().optional(),
  accountStatus: CreditAccountStatusSchema.optional(),
  effectiveDate: IsoDateStringSchema.optional(),
  note: z.string().trim().max(280).nullable().optional(),
  expectedVersion: z.string().regex(/^\d+$/),
});

export type UpdateCreditAccountInput = z.infer<typeof UpdateCreditAccountSchema>;

export const BalanceSnapshotDtoSchema = z.object({
  id: z.string().uuid(),
  creditAccountId: z.string().uuid(),
  balancePaise: NonNegativePaiseStringSchema,
  effectiveDate: IsoDateStringSchema,
  source: z.enum(['user_provided', 'sample']),
  createdAt: z.string().datetime(),
});

export type BalanceSnapshotDto = z.infer<typeof BalanceSnapshotDtoSchema>;

export const CreateBalanceSnapshotSchema = z.object({
  balancePaise: NonNegativePaiseStringSchema,
  effectiveDate: IsoDateStringSchema,
});

export type CreateBalanceSnapshotInput = z.infer<typeof CreateBalanceSnapshotSchema>;

export const AggregateUtilisationDtoSchema = z.object({
  includedCount: z.number().int().min(0),
  excludedCount: z.number().int().min(0),
  totalBalancePaise: NonNegativePaiseStringSchema,
  totalLimitPaise: NonNegativePaiseStringSchema,
  availableCreditPaise: z.string().nullable(),
  percentage: z.number().nullable(),
  isOverLimit: z.boolean(),
  band: z.enum(['unavailable', 'low', 'moderate_target', 'elevated', 'high', 'very_high']),
  limitationNote: z.string().nullable(),
});

export type AggregateUtilisationDto = z.infer<typeof AggregateUtilisationDtoSchema>;

// Phase 3.2: Credit Health Self-Assessment & Deterministic Recommendations
export const EmiPaymentHabitSchema = z.enum(EMI_PAYMENT_HABITS);
export const CardPaymentHabitSchema = z.enum(CARD_PAYMENT_HABITS);
export const ApproxUtilisationBandSchema = z.enum(APPROX_UTILISATION_BANDS);
export const OverduePaymentStatusSchema = z.enum(OVERDUE_PAYMENT_STATUSES);
export const RecentApplicationCountSchema = z.enum(RECENT_APPLICATION_COUNTS);
export const AssessmentGoalSchema = z.enum(ASSESSMENT_GOALS);

export const SaveSelfAssessmentSchema = z.object({
  usesCreditCards: z.boolean(),
  hasActiveLoans: z.boolean(),
  paysEmisOnTime: EmiPaymentHabitSchema,
  paysCardInFull: CardPaymentHabitSchema,
  approxUtilisationBand: ApproxUtilisationBandSchema,
  hasOverduePayments: OverduePaymentStatusSchema,
  recentCreditApplications: RecentApplicationCountSchema,
  primaryGoal: AssessmentGoalSchema,
});

export type SaveSelfAssessmentInput = z.infer<typeof SaveSelfAssessmentSchema>;

export const SelfAssessmentDtoSchema = SaveSelfAssessmentSchema.extend({
  id: z.string().uuid(),
  rulesVersion: z.string(),
  overallBand: z.enum(['strong_habits', 'steady_progress', 'needs_attention', 'insufficient_data']),
  createdAt: z.string().datetime(),
  updatedAt: z.string().datetime(),
});

export type SelfAssessmentDto = z.infer<typeof SelfAssessmentDtoSchema>;

export const CreditHealthFactorDtoSchema = z.object({
  key: z.enum([
    'payment_habits',
    'credit_utilisation',
    'overdue_risk',
    'account_mix',
    'enquiry_discipline',
    'report_hygiene',
  ]),
  title: z.string(),
  impact: z.enum(['high', 'medium', 'low']),
  status: z.enum(['strong', 'moderate', 'attention', 'not_assessed']),
  dataSource: z.enum(['tracked_accounts', 'self_assessment', 'calculated_combined', 'not_provided']),
  headlineValue: z.string(),
  summary: z.string(),
  utilisationPercent: z.number().nullable(),
});

export type CreditHealthFactorDto = z.infer<typeof CreditHealthFactorDtoSchema>;

export const RecommendationStatusSchema = z.enum(['active', 'completed', 'dismissed']);

export const RecommendationDtoSchema = z.object({
  key: z.string().min(1).max(80),
  category: z.string(),
  title: z.string(),
  priority: z.enum(['high', 'medium', 'low']),
  effortLabel: z.string(),
  summary: z.string(),
  suggestedAction: z.string(),
  whyItMatters: z.string(),
  steps: z.array(z.string()),
  dataSourceLabel: z.string(),
  triggerReason: z.string(),
  ruleVersion: z.string(),
  disclaimer: z.string(),
  status: RecommendationStatusSchema,
  completedSteps: z.array(z.number().int().min(0).max(20)),
  updatedAt: z.string().datetime().nullable(),
});

export type RecommendationDto = z.infer<typeof RecommendationDtoSchema>;

export const UpdateRecommendationStateSchema = z.object({
  status: RecommendationStatusSchema.optional(),
  completedSteps: z.array(z.number().int().min(0).max(20)).max(20).optional(),
});

export type UpdateRecommendationStateInput = z.infer<typeof UpdateRecommendationStateSchema>;

export const CreditHealthSummaryDtoSchema = z.object({
  rulesVersion: z.string(),
  overallBand: z.enum(['strong_habits', 'steady_progress', 'needs_attention', 'insufficient_data']),
  overallLabel: z.string(),
  overallSummary: z.string(),
  dataSourceSummary: z.string(),
  factors: z.array(CreditHealthFactorDtoSchema),
  attentionItems: z.array(z.string()),
  trackedRevolvingCount: z.number().int().min(0),
  trackedLoanCount: z.number().int().min(0),
  sampleAccountCount: z.number().int().min(0),
  openIssueCount: z.number().int().min(0),
  latestScore: z.number().int().min(SCORE_RANGE.min).max(SCORE_RANGE.max).nullable(),
  latestScoreSource: z.string().nullable(),
  aggregateUtilisationPercent: z.number().nullable(),
  totalRevolvingBalancePaise: NonNegativePaiseStringSchema,
  totalRevolvingLimitPaise: NonNegativePaiseStringSchema,
  assessment: SelfAssessmentDtoSchema.nullable(),
  disclaimer: z.string(),
  recommendationsCount: z.number().int().min(0),
  highPriorityCount: z.number().int().min(0),
});

export type CreditHealthSummaryDto = z.infer<typeof CreditHealthSummaryDtoSchema>;

// Phase 3.3: Action Tracker
export const ACTION_CATEGORIES = [
  'credit_utilisation',
  'payment_habits',
  'credit_report',
  'credit_enquiries',
  'overdue_payments',
  'credit_education',
  'general',
] as const;

export const ACTION_STATUSES = ['todo', 'in_progress', 'completed', 'skipped'] as const;
export const ACTION_PRIORITIES = ['high', 'medium', 'low'] as const;

export const ActionCategorySchema = z.enum(ACTION_CATEGORIES);
export const ActionStatusSchema = z.enum(ACTION_STATUSES);
export const ActionPrioritySchema = z.enum(ACTION_PRIORITIES);

export const CreditActionDtoSchema = z.object({
  id: z.string().uuid(),
  title: z.string().min(1).max(160),
  category: ActionCategorySchema,
  priority: ActionPrioritySchema,
  status: ActionStatusSchema,
  targetDate: IsoDateStringSchema.nullable(),
  recommendationKey: z.string().max(80).nullable(),
  note: z.string().max(500).nullable(),
  completedAt: z.string().datetime().nullable(),
  version: z.string().regex(/^\d+$/),
  createdAt: z.string().datetime(),
  updatedAt: z.string().datetime(),
});

export type CreditActionDto = z.infer<typeof CreditActionDtoSchema>;

export const ActionHistoryEntryDtoSchema = z.object({
  id: z.string().uuid(),
  actionId: z.string().uuid(),
  fromStatus: z.string().nullable(),
  toStatus: ActionStatusSchema,
  note: z.string().nullable(),
  createdAt: z.string().datetime(),
});

export type ActionHistoryEntryDto = z.infer<typeof ActionHistoryEntryDtoSchema>;

export const ActionCountsDtoSchema = z.object({
  all: z.number().int().min(0),
  open: z.number().int().min(0),
  completed: z.number().int().min(0),
  skipped: z.number().int().min(0),
  overdue: z.number().int().min(0),
});

export type ActionCountsDto = z.infer<typeof ActionCountsDtoSchema>;

export const CreateActionSchema = z.object({
  title: z.string().trim().min(2).max(160),
  category: ActionCategorySchema.default('general'),
  priority: ActionPrioritySchema.default('medium'),
  targetDate: IsoDateStringSchema.nullable().optional(),
  recommendationKey: z.string().trim().max(80).nullable().optional(),
  note: z.string().trim().max(500).nullable().optional(),
});

export type CreateActionInput = z.infer<typeof CreateActionSchema>;

export const UpdateActionSchema = z.object({
  title: z.string().trim().min(2).max(160).optional(),
  category: ActionCategorySchema.optional(),
  priority: ActionPrioritySchema.optional(),
  status: ActionStatusSchema.optional(),
  targetDate: IsoDateStringSchema.nullable().optional(),
  note: z.string().trim().max(500).nullable().optional(),
  historyNote: z.string().trim().max(240).optional(),
  expectedVersion: z.string().regex(/^\d+$/),
});

export type UpdateActionInput = z.infer<typeof UpdateActionSchema>;

// Phase 3.4: Reminders & In-App Notifications
export const REMINDER_TYPES = [
  'statement_closing',
  'payment_due',
  'emi_due',
  'credit_check_in',
  'custom',
] as const;

export const REMINDER_RECURRENCES = ['once', 'weekly', 'monthly'] as const;
export const REMINDER_STATUSES = ['active', 'completed', 'paused'] as const;

export const ReminderTypeSchema = z.enum(REMINDER_TYPES);
export const ReminderRecurrenceSchema = z.enum(REMINDER_RECURRENCES);
export const ReminderStatusSchema = z.enum(REMINDER_STATUSES);

export const ReminderDtoSchema = z.object({
  id: z.string().uuid(),
  title: z.string().min(1).max(160),
  reminderType: ReminderTypeSchema,
  nextDueDate: IsoDateStringSchema,
  recurrence: ReminderRecurrenceSchema,
  remindDaysBefore: z.number().int().min(0).max(30),
  amountPaise: NonNegativePaiseStringSchema.nullable(),
  currency: z.string().length(3),
  autopayEnabled: z.boolean(),
  status: ReminderStatusSchema,
  note: z.string().max(400).nullable(),
  lastCompletedAt: z.string().datetime().nullable(),
  version: z.string().regex(/^\d+$/),
  createdAt: z.string().datetime(),
  updatedAt: z.string().datetime(),
});

export type ReminderDto = z.infer<typeof ReminderDtoSchema>;

export const CreateReminderSchema = z.object({
  title: z.string().trim().min(2).max(160),
  reminderType: ReminderTypeSchema.default('payment_due'),
  nextDueDate: IsoDateStringSchema,
  recurrence: ReminderRecurrenceSchema.default('monthly'),
  remindDaysBefore: z.number().int().min(0).max(30).default(5),
  amountPaise: NonNegativePaiseStringSchema.nullable().optional(),
  autopayEnabled: z.boolean().default(false),
  note: z.string().trim().max(400).nullable().optional(),
});

export type CreateReminderInput = z.infer<typeof CreateReminderSchema>;

export const UpdateReminderSchema = z.object({
  title: z.string().trim().min(2).max(160).optional(),
  nextDueDate: IsoDateStringSchema.optional(),
  recurrence: ReminderRecurrenceSchema.optional(),
  remindDaysBefore: z.number().int().min(0).max(30).optional(),
  amountPaise: NonNegativePaiseStringSchema.nullable().optional(),
  autopayEnabled: z.boolean().optional(),
  status: ReminderStatusSchema.optional(),
  markPaid: z.boolean().optional(),
  note: z.string().trim().max(400).nullable().optional(),
  expectedVersion: z.string().regex(/^\d+$/),
});

export type UpdateReminderInput = z.infer<typeof UpdateReminderSchema>;

export const NotificationDtoSchema = z.object({
  id: z.string().uuid(),
  category: z.enum(['reminder_due', 'reminder_upcoming', 'system']),
  title: z.string(),
  body: z.string(),
  linkHref: z.string().nullable(),
  isRead: z.boolean(),
  createdAt: z.string().datetime(),
});

export type NotificationDto = z.infer<typeof NotificationDtoSchema>;

// Phase 5.2: delivery channels, outbox status, and push token registration
export const NOTIFICATION_CATEGORIES = ['reminder_due', 'reminder_upcoming', 'system'] as const;
export const NotificationCategorySchema = z.enum(NOTIFICATION_CATEGORIES);

export const NOTIFICATION_CHANNELS = ['in_app', 'email', 'push'] as const;
export const NotificationChannelSchema = z.enum(NOTIFICATION_CHANNELS);

export const NOTIFICATION_DELIVERY_STATUSES = ['pending', 'claimed', 'sent', 'failed', 'skipped'] as const;
export const NotificationDeliveryStatusSchema = z.enum(NOTIFICATION_DELIVERY_STATUSES);

export const NotificationCategoryPreferenceSchema = z
  .object({
    inApp: z.boolean().optional(),
    email: z.boolean().optional(),
    push: z.boolean().optional(),
  })
  .strict();

export const NotificationCategoryPreferencesSchema = z.record(
  NotificationCategorySchema,
  NotificationCategoryPreferenceSchema,
);

export type NotificationCategoryPreferences = z.infer<typeof NotificationCategoryPreferencesSchema>;

export const NotificationDeliveryDtoSchema = z.object({
  id: z.string().uuid(),
  channel: NotificationChannelSchema,
  status: NotificationDeliveryStatusSchema,
  attempts: z.number().int().min(0).max(10),
  maxAttempts: z.number().int().min(1).max(10),
  lastError: z.string().max(500).nullable(),
  nextAttemptAt: z.string().datetime(),
  sentAt: z.string().datetime().nullable(),
  createdAt: z.string().datetime(),
});

export type NotificationDeliveryDto = z.infer<typeof NotificationDeliveryDtoSchema>;

export const PUSH_TOKEN_PLATFORMS = ['android', 'ios', 'web'] as const;
export const PushTokenPlatformSchema = z.enum(PUSH_TOKEN_PLATFORMS);

export const RegisterPushTokenSchema = z.object({
  token: z
    .string()
    .trim()
    .min(8)
    .max(512)
    .regex(/^[A-Za-z0-9:_\-.[\]]+$/, 'Push token contains unsupported characters'),
  platform: PushTokenPlatformSchema,
  deviceLabel: z.string().trim().max(80).nullable().optional(),
});

export type RegisterPushTokenInput = z.infer<typeof RegisterPushTokenSchema>;

export const UnregisterPushTokenSchema = z.object({
  token: z.string().trim().min(8).max(512),
});

export type UnregisterPushTokenInput = z.infer<typeof UnregisterPushTokenSchema>;

export const DevicePushTokenDtoSchema = z.object({
  id: z.string().uuid(),
  platform: PushTokenPlatformSchema,
  deviceLabel: z.string().nullable(),
  isActive: z.boolean(),
  lastSeenAt: z.string().datetime(),
  createdAt: z.string().datetime(),
});

export type DevicePushTokenDto = z.infer<typeof DevicePushTokenDtoSchema>;

export const NotificationPreferencesDtoSchema = z.object({
  inAppEnabled: z.boolean(),
  emailEnabled: z.boolean(),
  pushEnabled: z.boolean(),
  defaultDaysBefore: z.number().int().min(0).max(30),
  // Optional so the pre-5.2 preferences endpoint stays backward compatible.
  categoryPreferences: NotificationCategoryPreferencesSchema.optional(),
  updatedAt: z.string().datetime().nullable(),
});

export type NotificationPreferencesDto = z.infer<typeof NotificationPreferencesDtoSchema>;

export const NotificationCategoryPreferencesDtoSchema = z.object({
  categoryPreferences: NotificationCategoryPreferencesSchema,
});

export type NotificationCategoryPreferencesDto = z.infer<typeof NotificationCategoryPreferencesDtoSchema>;

export const UpdateNotificationCategoryPreferencesSchema = z.object({
  categoryPreferences: NotificationCategoryPreferencesSchema,
});

export type UpdateNotificationCategoryPreferencesInput = z.infer<
  typeof UpdateNotificationCategoryPreferencesSchema
>;

export const UpdateNotificationPreferencesSchema = z.object({
  inAppEnabled: z.boolean().optional(),
  emailEnabled: z.boolean().optional(),
  pushEnabled: z.boolean().optional(),
  defaultDaysBefore: z.number().int().min(0).max(30).optional(),
});

export type UpdateNotificationPreferencesInput = z.infer<typeof UpdateNotificationPreferencesSchema>;

// Phase 3.5: Credit Academy CMS
export const ACADEMY_ARTICLE_STATUSES = ['draft', 'published', 'archived'] as const;
export const AcademyArticleStatusSchema = z.enum(ACADEMY_ARTICLE_STATUSES);

export const AcademyCategoryDtoSchema = z.object({
  id: z.string().uuid(),
  slug: z.string(),
  name: z.string(),
  description: z.string().nullable(),
  sortOrder: z.number().int(),
});
export type AcademyCategoryDto = z.infer<typeof AcademyCategoryDtoSchema>;

export const AcademyArticleSummaryDtoSchema = z.object({
  id: z.string().uuid(),
  slug: z.string(),
  title: z.string(),
  summary: z.string(),
  categorySlug: z.string(),
  categoryName: z.string(),
  readTimeMinutes: z.number().int().min(1),
  status: AcademyArticleStatusSchema,
  publishedAt: z.string().datetime().nullable(),
  updatedAt: z.string().datetime(),
  bookmarked: z.boolean(),
  completed: z.boolean(),
});
export type AcademyArticleSummaryDto = z.infer<typeof AcademyArticleSummaryDtoSchema>;

export const AcademyArticleDetailDtoSchema = AcademyArticleSummaryDtoSchema.extend({
  bodyMarkdown: z.string(),
});
export type AcademyArticleDetailDto = z.infer<typeof AcademyArticleDetailDtoSchema>;

export const CreateAcademyArticleSchema = z.object({
  slug: z
    .string()
    .trim()
    .min(2)
    .max(100)
    .regex(/^[a-z0-9-]+$/, 'Slug may only contain lowercase letters, numbers, and hyphens'),
  title: z.string().trim().min(3).max(160),
  summary: z.string().trim().min(5).max(320),
  categorySlug: z.string().trim().min(2).max(60),
  readTimeMinutes: z.number().int().min(1).max(60).default(5),
  bodyMarkdown: z.string().trim().min(10).max(20_000),
  status: AcademyArticleStatusSchema.default('draft'),
});
export type CreateAcademyArticleInput = z.infer<typeof CreateAcademyArticleSchema>;

export const UpdateAcademyArticleSchema = z.object({
  title: z.string().trim().min(3).max(160).optional(),
  summary: z.string().trim().min(5).max(320).optional(),
  categorySlug: z.string().trim().min(2).max(60).optional(),
  readTimeMinutes: z.number().int().min(1).max(60).optional(),
  bodyMarkdown: z.string().trim().min(10).max(20_000).optional(),
  status: AcademyArticleStatusSchema.optional(),
});
export type UpdateAcademyArticleInput = z.infer<typeof UpdateAcademyArticleSchema>;

// Phase 4: AI Credit Coach, Consent, Personalised Context & Improvement Plans
export const AI_CONVERSATION_MODES = ['educational', 'personalized'] as const;
export const AiConversationModeSchema = z.enum(AI_CONVERSATION_MODES);

export const AiAvailabilityDtoSchema = z.object({
  available: z.boolean(),
  personalizedAvailable: z.boolean(),
  primaryProvider: z.enum(['groq', 'openrouter']),
  fallbackProvider: z.enum(['groq', 'openrouter', 'none']),
  consentEnabled: z.boolean(),
  consentUpdatedAt: z.string().datetime().nullable(),
  dailyLimit: z.number().int().min(1),
  dailyUsed: z.number().int().min(0),
});
export type AiAvailabilityDto = z.infer<typeof AiAvailabilityDtoSchema>;

export const UpdateAiConsentSchema = z.object({
  personalizedContextEnabled: z.boolean(),
});
export type UpdateAiConsentInput = z.infer<typeof UpdateAiConsentSchema>;

export const AiAcademyReferenceSchema = z.object({
  slug: z.string(),
  title: z.string(),
  categoryName: z.string(),
});
export type AiAcademyReferenceDto = z.infer<typeof AiAcademyReferenceSchema>;

export const AiConversationDtoSchema = z.object({
  id: z.string().uuid(),
  title: z.string(),
  mode: AiConversationModeSchema,
  createdAt: z.string().datetime(),
  updatedAt: z.string().datetime(),
});
export type AiConversationDto = z.infer<typeof AiConversationDtoSchema>;

export const CreateAiConversationSchema = z.object({
  title: z.string().trim().min(1).max(120).optional(),
  mode: AiConversationModeSchema.default('educational'),
});
export type CreateAiConversationInput = z.infer<typeof CreateAiConversationSchema>;

export const RenameAiConversationSchema = z.object({
  title: z.string().trim().min(1).max(120),
});
export type RenameAiConversationInput = z.infer<typeof RenameAiConversationSchema>;

export const AiMessageDtoSchema = z.object({
  id: z.string().uuid(),
  conversationId: z.string().uuid(),
  role: z.enum(['user', 'assistant']),
  content: z.string(),
  status: z.enum(['completed', 'failed', 'safety_blocked']),
  provider: z.string().nullable(),
  model: z.string().nullable(),
  contextSummary: z.string().nullable(),
  academyRefs: z.array(AiAcademyReferenceSchema),
  createdAt: z.string().datetime(),
});
export type AiMessageDto = z.infer<typeof AiMessageDtoSchema>;

export const SendAiMessageSchema = z.object({
  content: z.string().trim().min(1).max(2000),
  mode: AiConversationModeSchema.optional(),
});
export type SendAiMessageInput = z.infer<typeof SendAiMessageSchema>;

export const AiMessageFeedbackSchema = z.object({
  rating: z.enum(['helpful', 'not_helpful']),
  comment: z.string().trim().max(400).optional(),
});
export type AiMessageFeedbackInput = z.infer<typeof AiMessageFeedbackSchema>;

export const AiPlanActionProposalSchema = z.object({
  title: z.string().min(2).max(160),
  description: z.string().min(2).max(500),
  priority: z.enum(['high', 'medium', 'low']),
  timeframe: z.string().min(2).max(60),
  category: ActionCategorySchema,
  accepted: z.boolean().default(false),
  actionId: z.string().uuid().nullable().default(null),
});
export type AiPlanActionProposalDto = z.infer<typeof AiPlanActionProposalSchema>;

export const AiPlanDtoSchema = z.object({
  id: z.string().uuid(),
  title: z.string(),
  goal: z.string(),
  summary: z.string(),
  observations: z.array(z.string()),
  proposedActions: z.array(AiPlanActionProposalSchema),
  status: z.enum(['draft', 'active', 'paused', 'completed']),
  provider: z.string().nullable(),
  model: z.string().nullable(),
  createdAt: z.string().datetime(),
  updatedAt: z.string().datetime(),
});
export type AiPlanDto = z.infer<typeof AiPlanDtoSchema>;

export const GenerateAiPlanSchema = z.object({
  goal: z.string().trim().min(3).max(200),
  usePersonalizedContext: z.boolean().default(false),
});
export type GenerateAiPlanInput = z.infer<typeof GenerateAiPlanSchema>;

export const AcceptAiPlanActionsSchema = z.object({
  actionIndexes: z.array(z.number().int().min(0).max(10)).min(1).max(10),
});
export type AcceptAiPlanActionsInput = z.infer<typeof AcceptAiPlanActionsSchema>;

// Phase 5.3: self-service account deletion and privacy-safe admin audit records.
export const AccountDeletionResponseDtoSchema = z.object({
  deleted: z.literal(true),
  deletedTables: z.array(z.string().min(1).max(80)),
  authIdentityRemoval: z.enum(['removed', 'founder_run_required']),
});
export type AccountDeletionResponseDto = z.infer<typeof AccountDeletionResponseDtoSchema>;

export const SessionPlatformSchema = z.enum(['web', 'android', 'ios']);
export const SessionHeartbeatInputSchema = z.object({
  deviceKey: z.string().trim().min(8).max(128),
  platform: SessionPlatformSchema,
  deviceLabel: z.string().trim().min(1).max(120),
});
export type SessionHeartbeatInput = z.infer<typeof SessionHeartbeatInputSchema>;

export const ActiveSessionDtoSchema = z.object({
  id: z.string().uuid(),
  deviceKey: z.string().min(1).max(128),
  platform: SessionPlatformSchema,
  deviceLabel: z.string().min(1).max(120),
  lastActiveAt: z.string().datetime(),
  createdAt: z.string().datetime(),
});
export type ActiveSessionDto = z.infer<typeof ActiveSessionDtoSchema>;

export const AdminAuditActionSchema = z.enum(['create', 'update', 'delete', 'publish', 'archive']);
export const AdminAuditLogEntryDtoSchema = z.object({
  id: z.string().uuid(),
  adminUserId: z.string().uuid(),
  action: AdminAuditActionSchema,
  targetTable: z.enum(['academy_articles', 'academy_categories']),
  targetId: z.string().uuid().nullable(),
  metadata: z.record(z.string(), z.unknown()),
  requestId: z.string().max(128).nullable(),
  createdAt: z.string().datetime(),
});
export type AdminAuditLogEntryDto = z.infer<typeof AdminAuditLogEntryDtoSchema>;
