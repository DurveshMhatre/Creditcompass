import { z } from 'zod';
import { CREDIT_SCORE_SOURCES, SCORE_RANGE } from '@creditcompass/domain';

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
