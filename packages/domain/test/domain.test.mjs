import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import {
  CREDIT_SCORE_SOURCES,
  INDIA_DEFAULTS,
  SCORE_RANGE,
  assertValidCreditScore,
  createCreditScoreRecord,
  createMoneyPaise,
  formatINR,
  formatIndianDate,
  formatIndianDateTime,
  formatIndianNumber,
  getLocaleConfig,
  isValidCreditScore,
} from '../dist/index.js';

describe('@creditcompass/domain — India localisation & credit-score foundation', () => {
  it('defines India defaults and rejects unsupported countries', () => {
    assert.equal(INDIA_DEFAULTS.country, 'IN');
    assert.equal(INDIA_DEFAULTS.currency, 'INR');
    assert.equal(INDIA_DEFAULTS.currencySymbol, '₹');
    assert.equal(INDIA_DEFAULTS.locale, 'en-IN');
    assert.equal(INDIA_DEFAULTS.timezone, 'Asia/Kolkata');
    assert.equal(INDIA_DEFAULTS.dateFormat, 'DD/MM/YYYY');
    assert.equal(INDIA_DEFAULTS.dialCode, '+91');
    assert.equal(INDIA_DEFAULTS.phoneDigits, 10);

    assert.deepEqual(getLocaleConfig('IN'), INDIA_DEFAULTS);
    assert.deepEqual(getLocaleConfig('in'), INDIA_DEFAULTS);
    assert.throws(() => getLocaleConfig('US'), /Unsupported country locale/);
  });

  it('formats INR integer paise using Indian numbering grouping', () => {
    assert.equal(formatINR(createMoneyPaise(0n)), '₹0');
    assert.equal(formatINR(createMoneyPaise(125050n)), '₹1,250.50');
    assert.equal(formatINR(createMoneyPaise(10000000n)), '₹1,00,000');
    assert.equal(formatINR(createMoneyPaise(123456789n)), '₹12,34,567.89');
    assert.equal(formatINR(createMoneyPaise(-50025n)), '-₹500.25');
    assert.equal(formatINR(createMoneyPaise(10000000n), { showPaise: true }), '₹1,00,000.00');
  });

  it('rejects invalid currency codes and non-integer paise', () => {
    assert.throws(() => createMoneyPaise(100, 'IN'), /Invalid ISO-4217/);
    assert.throws(() => createMoneyPaise(12.5), /safe integer/);
    assert.throws(() => formatINR(createMoneyPaise(100n, 'USD')), /Expected INR/);
  });

  it('formats numbers using the Indian numbering system', () => {
    assert.equal(formatIndianNumber(1000), '1,000');
    assert.equal(formatIndianNumber(100000), '1,00,000');
    assert.equal(formatIndianNumber(1234567), '12,34,567');
  });

  it('formats UTC timestamps in Asia/Kolkata (DD/MM/YYYY)', () => {
    // 2026-12-18T20:00:00Z is 2026-12-19 01:30 AM IST (+05:30)
    const utcRollover = '2026-12-18T20:00:00.000Z';
    assert.equal(formatIndianDate(utcRollover), '19/12/2026');
    const dateTime = formatIndianDateTime(utcRollover);
    assert.match(dateTime, /19\/12\/2026/);
    assert.match(dateTime, /01:30/);
    assert.throws(() => formatIndianDate('not-a-date'), /Invalid date/);
  });

  it('validates credit scores against the central 300-900 range', () => {
    assert.deepEqual(SCORE_RANGE, { min: 300, max: 900 });
    assert.equal(isValidCreditScore(300), true);
    assert.equal(isValidCreditScore(750), true);
    assert.equal(isValidCreditScore(900), true);
    assert.equal(isValidCreditScore(299), false);
    assert.equal(isValidCreditScore(901), false);
    assert.equal(isValidCreditScore(750.5), false);
    assert.equal(isValidCreditScore(Number.NaN), false);
    assert.equal(assertValidCreditScore(780), 780);
    assert.throws(() => assertValidCreditScore(950), /300 and 900/);
  });

  it('creates source-aware credit score records honestly', () => {
    assert.deepEqual(CREDIT_SCORE_SOURCES, [
      'user_provided',
      'illustrative',
      'app_calculated',
      'bureau_provided',
    ]);

    const userRec = createCreditScoreRecord({
      score: 742,
      source: 'user_provided',
      recordedAt: '2026-12-19T00:00:00.000Z',
      note: 'Self-reported',
    });
    assert.equal(userRec.isOfficialBureauScore, false);
    assert.equal(userRec.source, 'user_provided');

    const bureauRec = createCreditScoreRecord({
      score: 785,
      source: 'bureau_provided',
      recordedAt: '2026-12-19T00:00:00.000Z',
    });
    assert.equal(bureauRec.isOfficialBureauScore, true);
    assert.equal(bureauRec.source, 'bureau_provided');
  });
});
