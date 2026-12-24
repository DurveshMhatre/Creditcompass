import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import {
  calculateAccountUtilisation,
  calculateAggregateUtilisation,
  isRevolvingAccount,
} from '../dist/index.js';

describe('@creditcompass/domain — credit utilisation calculations', () => {
  it('distinguishes revolving credit from instalment loans', () => {
    assert.equal(isRevolvingAccount('credit_card'), true);
    assert.equal(isRevolvingAccount('revolving_line'), true);
    assert.equal(isRevolvingAccount('personal_loan'), false);
    assert.equal(isRevolvingAccount('home_loan'), false);
  });

  it('calculates exact single-account utilisation using integer basis points', () => {
    const res = calculateAccountUtilisation({
      accountType: 'credit_card',
      status: 'active',
      outstandingBalancePaise: 3000000n, // ₹30,000
      creditLimitPaise: 10000000n, // ₹1,00,000
    });
    assert.equal(res.eligible, true);
    assert.equal(res.percentage, 30);
    assert.equal(res.availableCreditPaise, 7000000n);
    assert.equal(res.isOverLimit, false);
    assert.equal(res.band, 'elevated');
  });

  it('handles zero balance and over-limit safely', () => {
    const zero = calculateAccountUtilisation({
      accountType: 'credit_card',
      status: 'active',
      outstandingBalancePaise: 0n,
      creditLimitPaise: 5000000n,
    });
    assert.equal(zero.percentage, 0);
    assert.equal(zero.availableCreditPaise, 5000000n);
    assert.equal(zero.band, 'low');

    const over = calculateAccountUtilisation({
      accountType: 'credit_card',
      status: 'active',
      outstandingBalancePaise: 12000000n,
      creditLimitPaise: 10000000n,
    });
    assert.equal(over.eligible, true);
    assert.equal(over.percentage, 120);
    assert.equal(over.isOverLimit, true);
    assert.equal(over.availableCreditPaise, -2000000n);
    assert.equal(over.band, 'very_high');
  });

  it('excludes zero limit, missing limit, negative amounts, inactive, loans, and sample data', () => {
    const cases = [
      { accountType: 'credit_card', status: 'active', outstandingBalancePaise: 100n, creditLimitPaise: 0n, expect: 'zero_credit_limit' },
      { accountType: 'credit_card', status: 'active', outstandingBalancePaise: 100n, creditLimitPaise: null, expect: 'missing_credit_limit' },
      { accountType: 'credit_card', status: 'active', outstandingBalancePaise: -10n, creditLimitPaise: 1000n, expect: 'invalid_amount' },
      { accountType: 'credit_card', status: 'archived', outstandingBalancePaise: 100n, creditLimitPaise: 1000n, expect: 'inactive_account' },
      { accountType: 'personal_loan', status: 'active', outstandingBalancePaise: 500000n, creditLimitPaise: 1000000n, expect: 'not_revolving' },
      { accountType: 'credit_card', status: 'active', isSample: true, outstandingBalancePaise: 100n, creditLimitPaise: 1000n, expect: 'sample_data' },
    ];
    for (const tc of cases) {
      const res = calculateAccountUtilisation(tc);
      assert.equal(res.eligible, false);
      assert.equal(res.reason, tc.expect);
      assert.equal(res.percentage, null);
    }
  });

  it('aggregates only eligible active non-sample revolving accounts', () => {
    const agg = calculateAggregateUtilisation([
      { accountType: 'credit_card', status: 'active', outstandingBalancePaise: 2000000n, creditLimitPaise: 10000000n },
      { accountType: 'credit_card', status: 'active', outstandingBalancePaise: 4000000n, creditLimitPaise: 10000000n },
      // Excluded: sample, loan, missing limit, archived
      { accountType: 'credit_card', status: 'active', isSample: true, outstandingBalancePaise: 9900000n, creditLimitPaise: 10000000n },
      { accountType: 'home_loan', status: 'active', outstandingBalancePaise: 500000000n, creditLimitPaise: null },
      { accountType: 'credit_card', status: 'active', outstandingBalancePaise: 500000n, creditLimitPaise: null },
      { accountType: 'credit_card', status: 'archived', outstandingBalancePaise: 1000000n, creditLimitPaise: 2000000n },
    ]);
    assert.equal(agg.includedCount, 2);
    assert.equal(agg.excludedCount, 4);
    assert.equal(agg.totalBalancePaise, 6000000n);
    assert.equal(agg.totalLimitPaise, 20000000n);
    assert.equal(agg.percentage, 30);
    assert.equal(agg.availableCreditPaise, 14000000n);
    assert.ok(agg.limitationNote?.includes('1 revolving account'));
  });
});
