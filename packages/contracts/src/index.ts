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
