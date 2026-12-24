import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { BadRequestException } from '@nestjs/common';
import { CreditHealthController, RecommendationsController } from '../dist/credit/credit-health.controller.js';

const MOCK_USER = { userId: '11111111-1111-4111-8111-111111111111', role: 'authenticated' };

describe('Phase 3.2 Controllers — validation & guardrails', () => {
  it('CreditHealthController rejects invalid assessment enum values', async () => {
    const controller = new CreditHealthController({});
    await assert.rejects(
      () =>
        controller.saveAssessment(MOCK_USER, {
          usesCreditCards: true,
          hasActiveLoans: false,
          paysEmisOnTime: 'invalid_value',
          paysCardInFull: 'always',
          approxUtilisationBand: '10_to_30',
          hasOverduePayments: 'no',
          recentCreditApplications: 'none',
          primaryGoal: 'lower_utilisation',
        }),
      (err) => err instanceof BadRequestException,
    );
  });

  it('RecommendationsController rejects invalid status update payload', async () => {
    const controller = new RecommendationsController({});
    await assert.rejects(
      () => controller.updateState(MOCK_USER, 'lower_aggregate_utilisation', { status: 'hacked' }),
      (err) => err instanceof BadRequestException,
    );
  });
});
