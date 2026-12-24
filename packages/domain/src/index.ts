export {
  INDIA_DEFAULTS,
  SUPPORTED_LOCALE_CONFIGS,
  getLocaleConfig,
  type CountryLocaleConfig,
} from './locale-config.js';

export {
  createMoneyPaise,
  formatINR,
  formatIndianNumber,
  type MoneyPaise,
} from './money.js';

export {
  formatIndianDate,
  formatIndianDateTime,
} from './date-time.js';

export {
  CREDIT_SCORE_SOURCES,
  SCORE_RANGE,
  assertValidCreditScore,
  createCreditScoreRecord,
  isValidCreditScore,
  type CreditScoreRecord,
  type CreditScoreSource,
} from './credit-score.js';

export {
  CREDIT_ACCOUNT_STATUSES,
  CREDIT_ACCOUNT_TYPES,
  REVOLVING_ACCOUNT_TYPES,
  calculateAccountUtilisation,
  calculateAggregateUtilisation,
  isRevolvingAccount,
  type AccountUtilisationResult,
  type AggregateUtilisationResult,
  type CreditAccountStatus,
  type CreditAccountType,
  type UtilisationAccountInput,
  type UtilisationBand,
  type UtilisationExclusionReason,
} from './utilisation.js';

export {
  APPROX_UTILISATION_BANDS,
  ASSESSMENT_GOALS,
  CARD_PAYMENT_HABITS,
  CREDIT_HEALTH_RULES_VERSION,
  EMI_PAYMENT_HABITS,
  OVERDUE_PAYMENT_STATUSES,
  RECENT_APPLICATION_COUNTS,
  evaluateCreditHealth,
  type ApproxUtilisationBand,
  type AssessmentGoal,
  type CardPaymentHabit,
  type CreditHealthBand,
  type CreditHealthEvaluation,
  type CreditHealthFactor,
  type DeterministicRecommendation,
  type EmiPaymentHabit,
  type EvaluateCreditHealthInput,
  type FactorDataSource,
  type FactorImpact,
  type FactorStatus,
  type OverduePaymentStatus,
  type RecentApplicationCount,
  type RecommendationPriority,
  type RecommendationStatus,
  type SelfAssessmentInput,
} from './credit-health.js';
