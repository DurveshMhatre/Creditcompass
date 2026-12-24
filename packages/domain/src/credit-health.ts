/**
 * Phase 3.2: Deterministic Credit Health Assessment & Recommendations Engine.
 *
 * IMPORTANT:
 * - CreditCompass is NOT a credit bureau.
 * - This engine NEVER generates a fake 300-900 bureau score.
 * - It produces transparent, educational readiness bands and rule-backed guidance
 *   from optional Mode 2 self-assessment answers and/or non-sample tracked accounts.
 */

import { createMoneyPaise, formatINR } from './money.js';
import {
  calculateAggregateUtilisation,
  isRevolvingAccount,
  type UtilisationAccountInput,
} from './utilisation.js';

export const CREDIT_HEALTH_RULES_VERSION = '2026.12.1' as const;

export const EMI_PAYMENT_HABITS = [
  'always',
  'mostly',
  'sometimes',
  'missed_recently',
  'not_applicable',
] as const;
export type EmiPaymentHabit = (typeof EMI_PAYMENT_HABITS)[number];

export const CARD_PAYMENT_HABITS = [
  'always',
  'mostly',
  'minimum_only',
  'not_applicable',
] as const;
export type CardPaymentHabit = (typeof CARD_PAYMENT_HABITS)[number];

export const APPROX_UTILISATION_BANDS = [
  'under_10',
  '10_to_30',
  '30_to_50',
  'over_50',
  'unknown',
  'not_applicable',
] as const;
export type ApproxUtilisationBand = (typeof APPROX_UTILISATION_BANDS)[number];

export const OVERDUE_PAYMENT_STATUSES = [
  'no',
  'past_resolved',
  'yes_currently',
  'unsure',
] as const;
export type OverduePaymentStatus = (typeof OVERDUE_PAYMENT_STATUSES)[number];

export const RECENT_APPLICATION_COUNTS = [
  'none',
  'one_to_two',
  'three_plus',
  'unsure',
] as const;
export type RecentApplicationCount = (typeof RECENT_APPLICATION_COUNTS)[number];

export const ASSESSMENT_GOALS = [
  'build_from_scratch',
  'lower_utilisation',
  'stay_on_time',
  'prepare_for_loan',
  'review_errors',
  'general_education',
] as const;
export type AssessmentGoal = (typeof ASSESSMENT_GOALS)[number];

export type CreditHealthBand =
  | 'strong_habits'
  | 'steady_progress'
  | 'needs_attention'
  | 'insufficient_data';

export type FactorStatus = 'strong' | 'moderate' | 'attention' | 'not_assessed';
export type FactorImpact = 'high' | 'medium' | 'low';
export type FactorDataSource = 'tracked_accounts' | 'self_assessment' | 'calculated_combined' | 'not_provided';

export type RecommendationPriority = 'high' | 'medium' | 'low';
export type RecommendationStatus = 'active' | 'completed' | 'dismissed';

export interface SelfAssessmentInput {
  usesCreditCards: boolean;
  hasActiveLoans: boolean;
  paysEmisOnTime: EmiPaymentHabit;
  paysCardInFull: CardPaymentHabit;
  approxUtilisationBand: ApproxUtilisationBand;
  hasOverduePayments: OverduePaymentStatus;
  recentCreditApplications: RecentApplicationCount;
  primaryGoal: AssessmentGoal;
}

export interface CreditHealthFactor {
  key: 'payment_habits' | 'credit_utilisation' | 'overdue_risk' | 'account_mix' | 'enquiry_discipline' | 'report_hygiene';
  title: string;
  impact: FactorImpact;
  status: FactorStatus;
  dataSource: FactorDataSource;
  headlineValue: string;
  summary: string;
  utilisationPercent: number | null;
}

export interface DeterministicRecommendation {
  key: string;
  category: string;
  title: string;
  priority: RecommendationPriority;
  effortLabel: string;
  summary: string;
  suggestedAction: string;
  whyItMatters: string;
  steps: string[];
  dataSourceLabel: string;
  triggerReason: string;
  ruleVersion: string;
  disclaimer: string;
}

export interface EvaluateCreditHealthInput {
  assessment: SelfAssessmentInput | null;
  accounts: UtilisationAccountInput[];
  openIssueCount: number;
  hasLoggedScore: boolean;
}

export interface CreditHealthEvaluation {
  rulesVersion: string;
  overallBand: CreditHealthBand;
  overallLabel: string;
  overallSummary: string;
  dataSourceSummary: string;
  factors: CreditHealthFactor[];
  attentionItems: string[];
  recommendations: DeterministicRecommendation[];
  trackedRevolvingCount: number;
  trackedLoanCount: number;
  sampleAccountCount: number;
  aggregateUtilisationPercent: number | null;
  totalRevolvingBalancePaise: bigint;
  totalRevolvingLimitPaise: bigint;
  disclaimer: string;
}

const EDUCATION_DISCLAIMER =
  'Educational guidance only. CreditCompass is not a credit bureau and does not calculate an official 300–900 bureau score. Outcomes vary and are never guaranteed.';

function computePaydownTo30Paise(balancePaise: bigint, limitPaise: bigint): bigint {
  if (limitPaise <= 0n || balancePaise <= 0n) return 0n;
  const target = (limitPaise * 30n) / 100n;
  return balancePaise > target ? balancePaise - target : 0n;
}

function getSourceLabel(source: FactorDataSource): string {
  switch (source) {
    case 'tracked_accounts':
      return 'User-tracked accounts (excludes sample data)';
    case 'self_assessment':
      return 'Self-assessment habit response';
    case 'calculated_combined':
      return 'Combined tracked data & self-assessment';
    default:
      return 'General educational guidance';
  }
}

export function evaluateCreditHealth(input: EvaluateCreditHealthInput): CreditHealthEvaluation {
  const realActiveAccounts = input.accounts.filter((a) => !a.isSample && a.status === 'active');
  const sampleAccountCount = input.accounts.filter((a) => a.isSample).length;
  const trackedRevolvingCount = realActiveAccounts.filter((a) => isRevolvingAccount(a.accountType)).length;
  const trackedLoanCount = realActiveAccounts.filter((a) => !isRevolvingAccount(a.accountType)).length;

  const agg = calculateAggregateUtilisation(input.accounts);
  const hasTrackedUtil = agg.includedCount > 0 && agg.totalLimitPaise > 0n;
  const assessment = input.assessment;

  const factors: CreditHealthFactor[] = [];
  const attentionItems: string[] = [];
  const recommendations: DeterministicRecommendation[] = [];

  // 1. Payment habits factor
  let paymentStatus: FactorStatus = 'not_assessed';
  let paymentHeadline = 'Not assessed';
  let paymentSummary = 'Complete the short habit check to evaluate your EMI and card repayment consistency.';
  let paymentSource: FactorDataSource = 'not_provided';

  if (assessment) {
    paymentSource = 'self_assessment';
    if (assessment.paysEmisOnTime === 'missed_recently' || assessment.paysCardInFull === 'minimum_only') {
      paymentStatus = 'attention';
      paymentHeadline = assessment.paysEmisOnTime === 'missed_recently' ? 'Missed recently' : 'Minimum due only';
      paymentSummary =
        assessment.paysEmisOnTime === 'missed_recently'
          ? 'A recent missed EMI can weigh heavily on credit health; prioritising upcoming due dates helps rebuild consistency.'
          : 'Paying only the minimum due leaves revolving balances high and attracts interest charges.';
      attentionItems.push('Prioritise full, on-time payments for upcoming card bills and EMIs.');
    } else if (assessment.paysEmisOnTime === 'sometimes' || assessment.paysCardInFull === 'mostly') {
      paymentStatus = 'moderate';
      paymentHeadline = 'Mostly consistent';
      paymentSummary = 'Your repayment habits are mostly steady. Setting automated due-date reminders can close remaining gaps.';
    } else if (assessment.paysEmisOnTime === 'always' || assessment.paysCardInFull === 'always') {
      paymentStatus = 'strong';
      paymentHeadline = 'Consistent';
      paymentSummary = 'Paying EMIs on time and clearing credit card bills in full supports long-term credit stability.';
    } else {
      paymentStatus = 'not_assessed';
      paymentHeadline = 'No active repayments';
      paymentSummary = 'You indicated you are not currently managing active EMIs or credit card statements.';
    }
  }
  factors.push({
    key: 'payment_habits',
    title: 'Payment behaviour',
    impact: 'high',
    status: paymentStatus,
    dataSource: paymentSource,
    headlineValue: paymentHeadline,
    summary: paymentSummary,
    utilisationPercent: null,
  });

  // 2. Credit utilisation factor (prefers real non-sample tracked accounts, else self-assessment)
  let utilStatus: FactorStatus = 'not_assessed';
  let utilSource: FactorDataSource = 'not_provided';
  let utilHeadline = 'Not assessed';
  let utilSummary = 'Add an optional revolving card or complete the self-assessment to review utilisation habits.';
  let utilPercent: number | null = null;
  let paydownNeededPaise = 0n;

  if (hasTrackedUtil && agg.percentage !== null) {
    utilSource = 'tracked_accounts';
    utilPercent = agg.percentage;
    utilHeadline = `${utilPercent.toFixed(1)}%`;
    const balFormatted = formatINR(createMoneyPaise(agg.totalBalancePaise));
    const limFormatted = formatINR(createMoneyPaise(agg.totalLimitPaise));
    utilSummary = `${balFormatted} used of ${limFormatted} total active limit across ${agg.includedCount} tracked revolving account${agg.includedCount === 1 ? '' : 's'}.`;
    if (utilPercent > 30) {
      utilStatus = 'attention';
      paydownNeededPaise = computePaydownTo30Paise(agg.totalBalancePaise, agg.totalLimitPaise);
      attentionItems.push(`Tracked revolving utilisation is ${utilPercent.toFixed(1)}% (above the 30% guideline).`);
    } else if (utilPercent > 10) {
      utilStatus = 'moderate';
    } else {
      utilStatus = 'strong';
    }
  } else if (assessment && assessment.approxUtilisationBand !== 'not_applicable' && assessment.approxUtilisationBand !== 'unknown') {
    utilSource = 'self_assessment';
    const bandMap: Record<Exclude<ApproxUtilisationBand, 'not_applicable' | 'unknown'>, { status: FactorStatus; label: string; text: string }> = {
      under_10: {
        status: 'strong',
        label: 'Under 10%',
        text: 'Low revolving utilisation is generally a healthy habit and leaves plenty of breathing room.',
      },
      '10_to_30': {
        status: 'moderate',
        label: '10%–30%',
        text: 'Within the common 30% educational guideline. Keeping statement balances steady supports healthy credit usage.',
      },
      '30_to_50': {
        status: 'attention',
        label: '30%–50%',
        text: 'Moderately elevated usage. Bringing revolving balances below 30% reduces pressure on credit limits.',
      },
      over_50: {
        status: 'attention',
        label: 'Over 50%',
        text: 'High revolving usage. Reducing card balances below 30% is typically a high-impact habit improvement.',
      },
    };
    const info = bandMap[assessment.approxUtilisationBand];
    utilStatus = info.status;
    utilHeadline = info.label;
    utilSummary = info.text;
    if (info.status === 'attention') {
      attentionItems.push(`Self-reported utilisation is ${info.label} (above the 30% guideline).`);
    }
  }
  factors.push({
    key: 'credit_utilisation',
    title: 'Credit utilisation',
    impact: 'high',
    status: utilStatus,
    dataSource: utilSource,
    headlineValue: utilHeadline,
    summary: utilSummary,
    utilisationPercent: utilPercent,
  });

  // 3. Overdue payments factor
  let overdueStatus: FactorStatus = 'not_assessed';
  let overdueSource: FactorDataSource = 'not_provided';
  let overdueHeadline = 'Not assessed';
  let overdueSummary = 'Share whether any payments are currently overdue during the self-assessment.';

  if (assessment) {
    overdueSource = 'self_assessment';
    if (assessment.hasOverduePayments === 'yes_currently') {
      overdueStatus = 'attention';
      overdueHeadline = 'Currently overdue';
      overdueSummary = 'Active overdue amounts should be addressed before applying for new credit or focusing on secondary optimisations.';
      attentionItems.push('Resolve currently overdue balances with your lender directly.');
    } else if (assessment.hasOverduePayments === 'past_resolved') {
      overdueStatus = 'moderate';
      overdueHeadline = 'Past (resolved)';
      overdueSummary = 'Resolved past dues improve over time as you maintain consistent on-time payments going forward.';
    } else if (assessment.hasOverduePayments === 'no') {
      overdueStatus = 'strong';
      overdueHeadline = 'None reported';
      overdueSummary = 'No current overdue payments reported in your self-assessment.';
    } else {
      overdueStatus = 'not_assessed';
      overdueHeadline = 'Unsure';
      overdueSummary = 'Review your recent bank statements or authorised bureau report to confirm zero overdue accounts.';
    }
  }
  factors.push({
    key: 'overdue_risk',
    title: 'Overdue status',
    impact: 'high',
    status: overdueStatus,
    dataSource: overdueSource,
    headlineValue: overdueHeadline,
    summary: overdueSummary,
    utilisationPercent: null,
  });

  // 4. Account mix factor
  let mixStatus: FactorStatus = 'not_assessed';
  let mixSource: FactorDataSource = 'not_provided';
  let mixHeadline = 'Not tracked';
  let mixSummary = 'Optional account tracking helps visualize revolving cards vs instalment loans.';

  if (realActiveAccounts.length > 0) {
    mixSource = 'tracked_accounts';
    mixHeadline = `${realActiveAccounts.length} active`;
    mixSummary = `${trackedRevolvingCount} revolving · ${trackedLoanCount} instalment loan${trackedLoanCount === 1 ? '' : 's'} (non-sample).`;
    mixStatus = trackedRevolvingCount > 0 && trackedLoanCount > 0 ? 'strong' : 'moderate';
  } else if (assessment) {
    mixSource = 'self_assessment';
    if (assessment.usesCreditCards && assessment.hasActiveLoans) {
      mixStatus = 'strong';
      mixHeadline = 'Cards + Loans';
      mixSummary = 'You manage both revolving credit and instalment loans. Only keep accounts that serve a real financial need.';
    } else if (assessment.usesCreditCards || assessment.hasActiveLoans) {
      mixStatus = 'moderate';
      mixHeadline = assessment.usesCreditCards ? 'Cards only' : 'Loans only';
      mixSummary = 'Single-type credit profiles can still build strong health through consistent on-time payments.';
    } else {
      mixStatus = 'not_assessed';
      mixHeadline = 'New to credit';
      mixSummary = 'No active cards or loans reported. Focus on credit education before choosing your first credit product.';
    }
  }
  factors.push({
    key: 'account_mix',
    title: 'Credit account mix',
    impact: 'low',
    status: mixStatus,
    dataSource: mixSource,
    headlineValue: mixHeadline,
    summary: mixSummary,
    utilisationPercent: null,
  });

  // 5. Recent credit enquiries / applications
  let enqStatus: FactorStatus = 'not_assessed';
  let enqSource: FactorDataSource = 'not_provided';
  let enqHeadline = 'Not assessed';
  let enqSummary = 'Spacing out new card or loan applications helps keep your profile steady.';

  if (assessment) {
    enqSource = 'self_assessment';
    if (assessment.recentCreditApplications === 'three_plus') {
      enqStatus = 'attention';
      enqHeadline = '3+ recent';
      enqSummary = 'Multiple recent credit applications can signal elevated credit demand. Consider pausing new applications for 6 months.';
      attentionItems.push('Avoid applying for new cards or loans over the next 6 months.');
    } else if (assessment.recentCreditApplications === 'one_to_two') {
      enqStatus = 'moderate';
      enqHeadline = '1–2 recent';
      enqSummary = 'Moderate application activity. Compare eligibility carefully before submitting another request.';
    } else if (assessment.recentCreditApplications === 'none') {
      enqStatus = 'strong';
      enqHeadline = 'None recent';
      enqSummary = 'Zero recent applications keeps unnecessary hard-enquiry pressure low.';
    } else {
      enqHeadline = 'Unsure';
      enqSummary = 'Check your authorised credit report periodically to confirm all enquiries were authorised by you.';
    }
  }
  factors.push({
    key: 'enquiry_discipline',
    title: 'Recent applications',
    impact: 'medium',
    status: enqStatus,
    dataSource: enqSource,
    headlineValue: enqHeadline,
    summary: enqSummary,
    utilisationPercent: null,
  });

  // 6. Report & Tracking hygiene
  let hygieneStatus: FactorStatus = 'moderate';
  let hygieneHeadline = `${input.openIssueCount} open issue${input.openIssueCount === 1 ? '' : 's'}`;
  let hygieneSummary =
    input.openIssueCount > 0
      ? 'You have open discrepancies logged in your internal Report Issue Tracker. Follow up with documented evidence.'
      : input.hasLoggedScore
        ? 'Baseline score logged with no open report discrepancies.'
        : 'No open discrepancies logged. Optionally record a baseline score from an authorised source.';
  if (input.openIssueCount > 0) {
    hygieneStatus = 'attention';
    attentionItems.push(`Review ${input.openIssueCount} open discrepancy item${input.openIssueCount === 1 ? '' : 's'} in Report Issue Tracker.`);
  } else if (input.hasLoggedScore && realActiveAccounts.length > 0) {
    hygieneStatus = 'strong';
  }
  factors.push({
    key: 'report_hygiene',
    title: 'Report & tracking hygiene',
    impact: 'low',
    status: hygieneStatus,
    dataSource: input.openIssueCount > 0 || input.hasLoggedScore ? 'calculated_combined' : 'not_provided',
    headlineValue: hygieneHeadline,
    summary: hygieneSummary,
    utilisationPercent: null,
  });

  // Build deterministic, explainable recommendations
  if (assessment?.hasOverduePayments === 'yes_currently') {
    recommendations.push({
      key: 'resolve_overdue_payments',
      category: 'Overdue Payments',
      title: 'Address currently overdue balances first',
      priority: 'high',
      effortLabel: '15–30 min effort',
      summary: 'You reported having a currently overdue payment. Clearing overdue amounts protects long-term repayment history.',
      suggestedAction: 'Contact your lender to confirm the exact overdue amount and agree on a repayment schedule.',
      whyItMatters: 'Active delinquencies have the largest negative impact on creditworthiness and should be stabilised before new borrowing.',
      steps: [
        'List any overdue accounts using your official lender statements or app (keep sensitive numbers out of CreditCompass).',
        'Confirm minimum overdue amount, late fees, and written confirmation options with the lender.',
        'Schedule the repayment and keep the payment receipt for your personal records.',
      ],
      dataSourceLabel: getSourceLabel('self_assessment'),
      triggerReason: 'Triggered because self-assessment indicated currently overdue payments.',
      ruleVersion: CREDIT_HEALTH_RULES_VERSION,
      disclaimer: EDUCATION_DISCLAIMER,
    });
  }

  if (utilStatus === 'attention') {
    const paydownText =
      paydownNeededPaise > 0n
        ? `Pay ${formatINR(createMoneyPaise(paydownNeededPaise))} before your next statement closing date to bring aggregate revolving utilisation toward 30%.`
        : 'Reduce revolving card balances before statement closing so reported utilisation moves below 30%.';
    recommendations.push({
      key: 'lower_aggregate_utilisation',
      category: 'Credit Utilisation',
      title: 'Bring revolving credit utilisation below 30%',
      priority: 'high',
      effortLabel: '10 min effort',
      summary:
        utilSource === 'tracked_accounts' && utilPercent !== null
          ? `Your tracked active revolving accounts are at ${utilPercent.toFixed(1)}% utilisation, above the 30% educational guideline.`
          : `Your self-reported utilisation (${utilHeadline}) is above the 30% educational guideline.`,
      suggestedAction: paydownText,
      whyItMatters: 'Unlike past missed payments, utilisation updates as lenders report new statement balances, making it a practical habit lever.',
      steps: [
        'Check each active credit card’s current unbilled balance before the statement closing date.',
        paydownNeededPaise > 0n
          ? `Plan a payment of roughly ${formatINR(createMoneyPaise(paydownNeededPaise))} across your highest-utilisation card first.`
          : 'Direct extra payments toward the card with the highest percentage of its limit used.',
        'Avoid adding non-essential spending to revolving cards until balances settle below 30%.',
      ],
      dataSourceLabel: getSourceLabel(utilSource),
      triggerReason:
        utilSource === 'tracked_accounts'
          ? 'Triggered because aggregate non-sample revolving utilisation exceeded 30%.'
          : 'Triggered because self-reported utilisation band was 30% or higher.',
      ruleVersion: CREDIT_HEALTH_RULES_VERSION,
      disclaimer: EDUCATION_DISCLAIMER,
    });
  }

  if (assessment?.paysCardInFull === 'minimum_only') {
    recommendations.push({
      key: 'pay_card_in_full',
      category: 'Payment Habits',
      title: 'Transition from minimum due to full statement payment',
      priority: 'high',
      effortLabel: '10 min effort',
      summary: 'Paying only the minimum due prevents late fees but keeps revolving balances elevated and triggers high interest.',
      suggestedAction: 'Set a goal to pay more than the minimum due each cycle until you can clear the full Total Amount Due.',
      whyItMatters: 'Clearing full statement balances avoids compounding credit card interest and keeps reported utilisation healthier.',
      steps: [
        'Review your latest statement to separate essential recurring spends from discretionary purchases.',
        'Pause non-essential spends on the card while paying down the carried balance.',
        'Enable autopay for at least the minimum as a safety net, then schedule manual top-ups toward the full balance.',
      ],
      dataSourceLabel: getSourceLabel('self_assessment'),
      triggerReason: 'Triggered because self-assessment indicated paying only the minimum due on cards.',
      ruleVersion: CREDIT_HEALTH_RULES_VERSION,
      disclaimer: EDUCATION_DISCLAIMER,
    });
  }

  if (assessment?.paysEmisOnTime === 'missed_recently' || assessment?.paysEmisOnTime === 'sometimes') {
    recommendations.push({
      key: 'protect_payment_streak',
      category: 'Payment Habits',
      title: 'Build a reliable EMI and bill payment buffer',
      priority: assessment.paysEmisOnTime === 'missed_recently' ? 'high' : 'medium',
      effortLabel: '5 min effort',
      summary: 'Inconsistent repayment timing puts unnecessary strain on credit health and triggers avoidable late charges.',
      suggestedAction: 'Enable bank auto-debit (e-NACH/autopay) and set a personal reminder 5 days before each due date.',
      whyItMatters: 'Consistent, on-time payments over consecutive months are one of the strongest long-term signals of credit reliability.',
      steps: [
        'Note the monthly due day for every active card and loan (optional inside Credit Accounts).',
        'Ensure your linked bank account holds a buffer at least 3 days before each auto-debit date.',
        'Verify payment confirmation messages after each due date passes.',
      ],
      dataSourceLabel: getSourceLabel('self_assessment'),
      triggerReason: 'Triggered because self-assessment indicated occasional or recent missed EMI payments.',
      ruleVersion: CREDIT_HEALTH_RULES_VERSION,
      disclaimer: EDUCATION_DISCLAIMER,
    });
  }

  if (assessment?.recentCreditApplications === 'three_plus') {
    recommendations.push({
      key: 'pause_new_applications',
      category: 'Credit Enquiries',
      title: 'Space out new credit applications for 6 months',
      priority: 'medium',
      effortLabel: 'Ongoing habit',
      summary: 'You reported 3 or more recent credit applications. Multiple rapid checks can weaken short-term approval odds.',
      suggestedAction: 'Pause new credit card or loan applications for the next 6 months unless genuinely necessary.',
      whyItMatters: 'Hard enquiries remain visible on credit reports for a period, and spacing applications shows measured credit demand.',
      steps: [
        'Hold off on promotional card offers or instant-loan pop-ups for the next two quarters.',
        'Before any future application, compare eligibility criteria and total cost (APR/fees) first.',
        'Keep your existing accounts healthy so future lenders see steady repayment behaviour.',
      ],
      dataSourceLabel: getSourceLabel('self_assessment'),
      triggerReason: 'Triggered because self-assessment indicated 3+ recent credit applications.',
      ruleVersion: CREDIT_HEALTH_RULES_VERSION,
      disclaimer: EDUCATION_DISCLAIMER,
    });
  }

  if (input.openIssueCount > 0) {
    recommendations.push({
      key: 'review_report_discrepancies',
      category: 'Credit Report',
      title: 'Follow up on logged credit report discrepancies',
      priority: 'medium',
      effortLabel: '15 min effort',
      summary: `You have ${input.openIssueCount} open item${input.openIssueCount === 1 ? '' : 's'} tracked in your internal Report Issue Tracker.`,
      suggestedAction: 'Gather supporting statements and submit any confirmed error directly through the relevant bureau or lender portal.',
      whyItMatters: 'CreditCompass tracks discrepancies internally for your organisation; resolving confirmed inaccuracies must happen with the lender or authorised bureau.',
      steps: [
        'Open your Report Issue Tracker and verify each note against your official lender statements.',
        'Collect supporting proof (NOC, closure letter, payment receipt) before raising an official dispute.',
        'Update the status inside CreditCompass once you receive a lender or bureau response.',
      ],
      dataSourceLabel: 'Internal Report Issue Tracker',
      triggerReason: `Triggered because ${input.openIssueCount} open report issue(s) exist in your workspace.`,
      ruleVersion: CREDIT_HEALTH_RULES_VERSION,
      disclaimer: EDUCATION_DISCLAIMER,
    });
  }

  if (!assessment || (!assessment.usesCreditCards && !assessment.hasActiveLoans && realActiveAccounts.length === 0)) {
    recommendations.push({
      key: 'learn_credit_fundamentals',
      category: 'Credit Education',
      title: 'Start with credit fundamentals before borrowing',
      priority: 'low',
      effortLabel: '10 min reading',
      summary: 'You can build confidence in credit management without entering any sensitive account numbers or applying prematurely.',
      suggestedAction: 'Complete the Credit Health self-assessment and review how utilisation, due dates, and enquiries work in India.',
      whyItMatters: 'Understanding how Indian lenders evaluate repayment habits helps you avoid costly early mistakes.',
      steps: [
        'Review the difference between statement date and payment due date.',
        'Learn why keeping revolving balances under 30% of the limit helps over time.',
        'Complete the short Mode 2 habit check whenever your credit situation changes.',
      ],
      dataSourceLabel: getSourceLabel('not_provided'),
      triggerReason: 'Shown as an educational baseline when limited self-assessment or account data is present.',
      ruleVersion: CREDIT_HEALTH_RULES_VERSION,
      disclaimer: EDUCATION_DISCLAIMER,
    });
  }

  if (recommendations.length === 0) {
    recommendations.push({
      key: 'maintain_strong_habits',
      category: 'Credit Health Habits',
      title: 'Maintain your steady credit habits',
      priority: 'low',
      effortLabel: 'Monthly 5-min check',
      summary: 'No urgent risk signals appeared in your current self-assessment or non-sample tracked accounts.',
      suggestedAction: 'Continue paying in full and on time, and review your credit report periodically for unexpected changes.',
      whyItMatters: 'Consistent boring habits over time are more effective than short-term tweaks.',
      steps: [
        'Keep due-date reminders active for cards and EMIs you actively use.',
        'Verify your official credit report periodically to ensure no unauthorised accounts appear.',
        'Re-run your self-assessment whenever your balances, loans, or goals change.',
      ],
      dataSourceLabel: getSourceLabel(assessment ? 'calculated_combined' : 'not_provided'),
      triggerReason: 'Default guidance when assessed factors show no high-priority risk signals.',
      ruleVersion: CREDIT_HEALTH_RULES_VERSION,
      disclaimer: EDUCATION_DISCLAIMER,
    });
  }

  // Sort high -> medium -> low
  const priorityWeight: Record<RecommendationPriority, number> = { high: 0, medium: 1, low: 2 };
  recommendations.sort((a, b) => priorityWeight[a.priority] - priorityWeight[b.priority]);

  // Overall educational readiness band (NOT a 300-900 score)
  const assessedFactors = factors.filter((f) => f.key !== 'report_hygiene' && f.status !== 'not_assessed');
  const attentionCount = assessedFactors.filter((f) => f.status === 'attention').length;
  const strongCount = assessedFactors.filter((f) => f.status === 'strong').length;

  let overallBand: CreditHealthBand = 'insufficient_data';
  let overallLabel = 'Not yet assessed';
  let overallSummary = 'Complete the short habit check (no sensitive account numbers needed) or optionally track active accounts to see factor-by-factor guidance.';

  if (assessedFactors.length >= 2) {
    if (attentionCount >= 1) {
      overallBand = 'needs_attention';
      overallLabel = 'Needs attention';
      overallSummary = `${attentionCount} factor${attentionCount === 1 ? '' : 's'} flagged for improvement. Focus on the highest-priority recommendation first.`;
    } else if (strongCount >= Math.ceil(assessedFactors.length * 0.6)) {
      overallBand = 'strong_habits';
      overallLabel = 'Strong habits';
      overallSummary = 'Your assessed habits and tracked data indicate steady, disciplined credit practices.';
    } else {
      overallBand = 'steady_progress';
      overallLabel = 'Steady progress';
      overallSummary = 'You have a solid baseline with room to refine consistency across a few credit habits.';
    }
  } else if (hasTrackedUtil) {
    overallBand = utilStatus === 'attention' ? 'needs_attention' : 'steady_progress';
    overallLabel = utilStatus === 'attention' ? 'Utilisation needs attention' : 'Utilisation on track';
    overallSummary = 'Based on your non-sample tracked revolving accounts. Add the short habit check for a fuller picture.';
  }

  const dataSourceSummary =
    assessment && hasTrackedUtil
      ? 'Based on self-assessment + tracked non-sample accounts'
      : assessment
        ? 'Based on Mode 2 self-assessment'
        : hasTrackedUtil
          ? 'Based on tracked non-sample accounts'
          : 'No personal assessment or real accounts entered yet';

  return {
    rulesVersion: CREDIT_HEALTH_RULES_VERSION,
    overallBand,
    overallLabel,
    overallSummary,
    dataSourceSummary,
    factors,
    attentionItems,
    recommendations,
    trackedRevolvingCount,
    trackedLoanCount,
    sampleAccountCount,
    aggregateUtilisationPercent: agg.percentage,
    totalRevolvingBalancePaise: agg.totalBalancePaise,
    totalRevolvingLimitPaise: agg.totalLimitPaise,
    disclaimer: EDUCATION_DISCLAIMER,
  };
}
