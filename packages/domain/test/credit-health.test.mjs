import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { CREDIT_HEALTH_RULES_VERSION, evaluateCreditHealth } from '../dist/index.js';

describe('@creditcompass/domain — deterministic credit health engine', () => {
  it('handles empty user data gracefully without fabricating a score', () => {
    const res = evaluateCreditHealth({
      assessment: null,
      accounts: [],
      openIssueCount: 0,
      hasLoggedScore: false,
    });

    assert.equal(res.rulesVersion, CREDIT_HEALTH_RULES_VERSION);
    assert.equal(res.overallBand, 'insufficient_data');
    assert.equal(res.aggregateUtilisationPercent, null);
    assert.ok(res.recommendations.some((r) => r.key === 'learn_credit_fundamentals'));
    assert.ok(!('score' in res), 'Must never fabricate a 300-900 bureau score');
  });

  it('prefers real non-sample tracked accounts and ignores sample accounts', () => {
    const res = evaluateCreditHealth({
      assessment: {
        usesCreditCards: true,
        hasActiveLoans: false,
        paysEmisOnTime: 'not_applicable',
        paysCardInFull: 'always',
        approxUtilisationBand: 'under_10',
        hasOverduePayments: 'no',
        recentCreditApplications: 'none',
        primaryGoal: 'lower_utilisation',
      },
      accounts: [
        {
          accountType: 'credit_card',
          status: 'active',
          isSample: false,
          outstandingBalancePaise: 4500000n,
          creditLimitPaise: 10000000n,
        },
        {
          accountType: 'credit_card',
          status: 'active',
          isSample: true,
          outstandingBalancePaise: 100000n,
          creditLimitPaise: 50000000n,
        },
      ],
      openIssueCount: 0,
      hasLoggedScore: false,
    });

    assert.equal(res.aggregateUtilisationPercent, 45);
    assert.equal(res.sampleAccountCount, 1);
    assert.equal(res.overallBand, 'needs_attention');
    const utilFactor = res.factors.find((f) => f.key === 'credit_utilisation');
    assert.equal(utilFactor?.dataSource, 'tracked_accounts');
    assert.equal(utilFactor?.status, 'attention');

    const utilRec = res.recommendations.find((r) => r.key === 'lower_aggregate_utilisation');
    assert.ok(utilRec, 'Should generate utilisation recommendation');
    assert.equal(utilRec.priority, 'high');
    // 45,000 used of 1,00,000 limit => pay ₹15,000 to reach 30%
    assert.ok(utilRec.suggestedAction.includes('15,000'), `Expected INR paydown in: ${utilRec.suggestedAction}`);
  });

  it('flags overdue payments and minimum-only card payments as high priority', () => {
    const res = evaluateCreditHealth({
      assessment: {
        usesCreditCards: true,
        hasActiveLoans: true,
        paysEmisOnTime: 'missed_recently',
        paysCardInFull: 'minimum_only',
        approxUtilisationBand: 'over_50',
        hasOverduePayments: 'yes_currently',
        recentCreditApplications: 'three_plus',
        primaryGoal: 'stay_on_time',
      },
      accounts: [],
      openIssueCount: 2,
      hasLoggedScore: true,
    });

    assert.equal(res.overallBand, 'needs_attention');
    const keys = res.recommendations.map((r) => r.key);
    assert.ok(keys.includes('resolve_overdue_payments'));
    assert.ok(keys.includes('pay_card_in_full'));
    assert.ok(keys.includes('protect_payment_streak'));
    assert.ok(keys.includes('lower_aggregate_utilisation'));
    assert.ok(keys.includes('pause_new_applications'));
    assert.ok(keys.includes('review_report_discrepancies'));
    assert.equal(res.recommendations[0]?.priority, 'high');
  });

  it('reports strong_habits when all assessed factors are disciplined', () => {
    const res = evaluateCreditHealth({
      assessment: {
        usesCreditCards: true,
        hasActiveLoans: true,
        paysEmisOnTime: 'always',
        paysCardInFull: 'always',
        approxUtilisationBand: 'under_10',
        hasOverduePayments: 'no',
        recentCreditApplications: 'none',
        primaryGoal: 'stay_on_time',
      },
      accounts: [],
      openIssueCount: 0,
      hasLoggedScore: true,
    });

    assert.equal(res.overallBand, 'strong_habits');
    assert.ok(res.recommendations.some((r) => r.key === 'maintain_strong_habits'));
  });
});
