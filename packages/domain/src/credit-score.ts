/**
 * Single source of truth for the India credit-score range (300–900).
 * Imported by contracts, API validation, domain logic, and DB constraint checks.
 */
export const SCORE_RANGE = {
  min: 300,
  max: 900,
} as const;

export const CREDIT_SCORE_SOURCES = [
  'user_provided',
  'illustrative',
  'app_calculated',
  'bureau_provided',
] as const;

export type CreditScoreSource = (typeof CREDIT_SCORE_SOURCES)[number];

export interface CreditScoreRecord {
  readonly score: number;
  readonly source: CreditScoreSource;
  readonly recordedAt: string;
  readonly isOfficialBureauScore: boolean;
  readonly note?: string;
}

export function isValidCreditScore(value: number): boolean {
  return Number.isInteger(value) && value >= SCORE_RANGE.min && value <= SCORE_RANGE.max;
}

export function assertValidCreditScore(value: number): number {
  if (!isValidCreditScore(value)) {
    throw new Error(
      `Credit score must be an integer between ${SCORE_RANGE.min} and ${SCORE_RANGE.max} (received ${value})`,
    );
  }
  return value;
}

export function createCreditScoreRecord(input: {
  readonly score: number;
  readonly source: CreditScoreSource;
  readonly recordedAt: Date | string;
  readonly note?: string;
}): CreditScoreRecord {
  const score = assertValidCreditScore(input.score);
  const date = input.recordedAt instanceof Date ? input.recordedAt : new Date(input.recordedAt);
  if (Number.isNaN(date.getTime())) {
    throw new Error('Credit score recordedAt must be a valid date');
  }

  return {
    score,
    source: input.source,
    recordedAt: date.toISOString(),
    isOfficialBureauScore: input.source === 'bureau_provided',
    ...(input.note !== undefined ? { note: input.note } : {}),
  };
}
