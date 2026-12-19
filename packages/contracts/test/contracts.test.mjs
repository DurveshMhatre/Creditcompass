import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { CREDIT_SCORE_SOURCES, SCORE_RANGE } from '@creditcompass/domain';
import {
  ApiErrorSchema,
  CreditScoreRecordSchema,
  CreditScoreValueSchema,
  MoneyPaiseDtoSchema,
  PingResponseSchema,
  ScoreSourceSchema,
} from '../dist/index.js';

describe('@creditcompass/contracts — schema & single-source consistency tests', () => {
  it('enforces exact SCORE_RANGE limits imported from @creditcompass/domain', () => {
    assert.equal(CreditScoreValueSchema.safeParse(SCORE_RANGE.min).success, true);
    assert.equal(CreditScoreValueSchema.safeParse(SCORE_RANGE.max).success, true);
    assert.equal(CreditScoreValueSchema.safeParse(SCORE_RANGE.min - 1).success, false);
    assert.equal(CreditScoreValueSchema.safeParse(SCORE_RANGE.max + 1).success, false);
    assert.equal(CreditScoreValueSchema.safeParse(720.5).success, false);
  });

  it('validates score source enum consistency with domain', () => {
    for (const src of CREDIT_SCORE_SOURCES) {
      assert.equal(ScoreSourceSchema.safeParse(src).success, true);
    }
    assert.equal(ScoreSourceSchema.safeParse('cibil_fake').success, false);
  });

  it('validates CreditScoreRecordSchema and MoneyPaiseDtoSchema', () => {
    assert.equal(
      CreditScoreRecordSchema.safeParse({
        score: 745,
        source: 'user_provided',
        recordedAt: '2026-12-19T00:00:00.000Z',
        isOfficialBureauScore: false,
      }).success,
      true,
    );

    assert.equal(
      MoneyPaiseDtoSchema.safeParse({ amountPaise: '125050', currency: 'INR' }).success,
      true,
    );
    // Rejects formatted display strings like "₹1,250.50"
    assert.equal(
      MoneyPaiseDtoSchema.safeParse({ amountPaise: '₹1,250.50', currency: 'INR' }).success,
      false,
    );
    // Rejects invalid currency codes
    assert.equal(
      MoneyPaiseDtoSchema.safeParse({ amountPaise: '100', currency: 'IN' }).success,
      false,
    );
  });

  it('validates PingResponseSchema and ApiErrorSchema', () => {
    assert.equal(
      PingResponseSchema.safeParse({
        status: 'ok',
        service: 'creditcompass-api',
        version: '0.1.0',
        timestamp: '2026-12-19T00:00:00.000Z',
        database: 'unavailable',
        scoreRange: { min: 300, max: 900 },
        defaults: { country: 'IN', currency: 'INR', locale: 'en-IN', timezone: 'Asia/Kolkata' },
      }).success,
      true,
    );

    assert.equal(
      ApiErrorSchema.safeParse({
        error: { code: 'AUTH_INVALID_TOKEN', message: 'Invalid token', requestId: 'req-1' },
      }).success,
      true,
    );
  });
});
