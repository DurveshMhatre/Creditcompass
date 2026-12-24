export const CREDIT_ACCOUNT_TYPES = [
  'credit_card',
  'revolving_line',
  'personal_loan',
  'home_loan',
  'vehicle_loan',
  'education_loan',
  'other_loan',
] as const;

export type CreditAccountType = (typeof CREDIT_ACCOUNT_TYPES)[number];

export const REVOLVING_ACCOUNT_TYPES: readonly CreditAccountType[] = [
  'credit_card',
  'revolving_line',
];

export const CREDIT_ACCOUNT_STATUSES = ['active', 'closed', 'archived'] as const;
export type CreditAccountStatus = (typeof CREDIT_ACCOUNT_STATUSES)[number];

export type UtilisationExclusionReason =
  | 'not_revolving'
  | 'inactive_account'
  | 'sample_data'
  | 'missing_credit_limit'
  | 'zero_credit_limit'
  | 'invalid_amount';

export type UtilisationBand =
  | 'unavailable'
  | 'low'
  | 'moderate_target'
  | 'elevated'
  | 'high'
  | 'very_high';

export interface UtilisationAccountInput {
  readonly accountType: CreditAccountType;
  readonly status: CreditAccountStatus;
  readonly isSample?: boolean;
  readonly outstandingBalancePaise: bigint;
  readonly creditLimitPaise: bigint | null;
}

export interface AccountUtilisationResult {
  readonly eligible: boolean;
  readonly reason: UtilisationExclusionReason | null;
  /** Integer basis points (10000 = 100.00%). Null when ineligible. */
  readonly basisPoints: bigint | null;
  /** Rounded to 1 decimal place for display only (derived from integer basisPoints). */
  readonly percentage: number | null;
  readonly availableCreditPaise: bigint | null;
  readonly isOverLimit: boolean;
  readonly band: UtilisationBand;
}

export interface AggregateUtilisationResult {
  readonly includedCount: number;
  readonly excludedCount: number;
  readonly totalBalancePaise: bigint;
  readonly totalLimitPaise: bigint;
  readonly availableCreditPaise: bigint | null;
  readonly basisPoints: bigint | null;
  readonly percentage: number | null;
  readonly isOverLimit: boolean;
  readonly band: UtilisationBand;
  readonly limitationNote: string | null;
}

export function isRevolvingAccount(type: CreditAccountType): boolean {
  return REVOLVING_ACCOUNT_TYPES.includes(type);
}

function classifyBand(basisPoints: bigint): UtilisationBand {
  if (basisPoints < 1000n) return 'low'; // < 10%
  if (basisPoints < 3000n) return 'moderate_target'; // 10% - 29.99%
  if (basisPoints < 5000n) return 'elevated'; // 30% - 49.99%
  if (basisPoints < 7500n) return 'high'; // 50% - 74.99%
  return 'very_high'; // >= 75%
}

function basisPointsToDisplayPercent(basisPoints: bigint): number {
  // Integer half-up to 1 decimal place (basisPoints / 100)
  const tenths = (basisPoints + 5n) / 10n;
  return Number(tenths) / 10;
}

/**
 * Deterministic single-account revolving credit utilisation using pure integer paise math.
 * Never divides by zero, never treats missing limits as zero, and never includes loans or sample data.
 */
export function calculateAccountUtilisation(
  input: UtilisationAccountInput,
): AccountUtilisationResult {
  if (input.isSample) {
    return { eligible: false, reason: 'sample_data', basisPoints: null, percentage: null, availableCreditPaise: null, isOverLimit: false, band: 'unavailable' };
  }
  if (!isRevolvingAccount(input.accountType)) {
    return { eligible: false, reason: 'not_revolving', basisPoints: null, percentage: null, availableCreditPaise: null, isOverLimit: false, band: 'unavailable' };
  }
  if (input.status !== 'active') {
    return { eligible: false, reason: 'inactive_account', basisPoints: null, percentage: null, availableCreditPaise: null, isOverLimit: false, band: 'unavailable' };
  }
  if (input.creditLimitPaise === null) {
    return { eligible: false, reason: 'missing_credit_limit', basisPoints: null, percentage: null, availableCreditPaise: null, isOverLimit: false, band: 'unavailable' };
  }
  if (input.creditLimitPaise === 0n) {
    return { eligible: false, reason: 'zero_credit_limit', basisPoints: null, percentage: null, availableCreditPaise: null, isOverLimit: false, band: 'unavailable' };
  }
  if (input.outstandingBalancePaise < 0n || input.creditLimitPaise < 0n) {
    return { eligible: false, reason: 'invalid_amount', basisPoints: null, percentage: null, availableCreditPaise: null, isOverLimit: false, band: 'unavailable' };
  }

  const basisPoints = (input.outstandingBalancePaise * 10000n) / input.creditLimitPaise;
  const isOverLimit = input.outstandingBalancePaise > input.creditLimitPaise;
  const availableCreditPaise = input.creditLimitPaise - input.outstandingBalancePaise;

  return {
    eligible: true,
    reason: null,
    basisPoints,
    percentage: basisPointsToDisplayPercent(basisPoints),
    availableCreditPaise,
    isOverLimit,
    band: classifyBand(basisPoints),
  };
}

/**
 * Aggregate revolving credit utilisation across eligible active non-sample accounts only.
 */
export function calculateAggregateUtilisation(
  accounts: readonly UtilisationAccountInput[],
): AggregateUtilisationResult {
  let includedCount = 0;
  let excludedCount = 0;
  const eligibleBalances: bigint[] = [];
  const eligibleLimits: bigint[] = [];
  let missingLimitCount = 0;

  for (const account of accounts) {
    const res = calculateAccountUtilisation(account);
    if (!res.eligible) {
      excludedCount++;
      if (res.reason === 'missing_credit_limit' || res.reason === 'zero_credit_limit') {
        missingLimitCount++;
      }
      continue;
    }
    includedCount++;
    eligibleBalances.push(account.outstandingBalancePaise);
    eligibleLimits.push(account.creditLimitPaise ?? 0n);
  }

  const totalBalancePaise = eligibleBalances.reduce((acc, v) => acc + v, 0n);
  const totalLimitPaise = eligibleLimits.reduce((acc, v) => acc + v, 0n);

  if (includedCount === 0 || totalLimitPaise <= 0n) {
    return {
      includedCount: 0,
      excludedCount,
      totalBalancePaise: 0n,
      totalLimitPaise: 0n,
      availableCreditPaise: null,
      basisPoints: null,
      percentage: null,
      isOverLimit: false,
      band: 'unavailable',
      limitationNote:
        missingLimitCount > 0
          ? 'Add a positive credit limit on active revolving accounts to calculate utilisation.'
          : 'No active revolving credit accounts with a valid credit limit are tracked yet.',
    };
  }

  const basisPoints = (totalBalancePaise * 10000n) / totalLimitPaise;
  const isOverLimit = totalBalancePaise > totalLimitPaise;

  return {
    includedCount,
    excludedCount,
    totalBalancePaise,
    totalLimitPaise,
    availableCreditPaise: totalLimitPaise - totalBalancePaise,
    basisPoints,
    percentage: basisPointsToDisplayPercent(basisPoints),
    isOverLimit,
    band: classifyBand(basisPoints),
    limitationNote:
      missingLimitCount > 0
        ? `${missingLimitCount} revolving account(s) excluded due to missing or zero credit limit.`
        : null,
  };
}
