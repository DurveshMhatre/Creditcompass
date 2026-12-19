import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { ProfileController } from '../dist/profile/profile.controller.js';
import { OnboardingController } from '../dist/onboarding/onboarding.controller.js';
import { CreditScoresController } from '../dist/credit/credit-scores.controller.js';
import { ReportIssuesController } from '../dist/credit/report-issues.controller.js';

const USER_A = { userId: '11111111-1111-4111-8111-111111111111', role: 'authenticated' };

describe('Phase 2 Controllers — validation & ownership enforcement', () => {
  it('ProfileController rejects invalid +91 phone and returns 409 on stale version', async () => {
    const emptyDb = { withUserContext: async (_uid, fn) => fn({ update: () => ({ set: () => ({ where: () => ({ returning: async () => [] }) }) }) }) };
    const ctrl = new ProfileController(emptyDb);

    await assert.rejects(
      () => ctrl.updateProfile(USER_A, { phone: '12345', expectedVersion: '1' }),
      (err) => err.getStatus() === 400,
    );

    await assert.rejects(
      () => ctrl.updateProfile(USER_A, { displayName: 'Valid Name', expectedVersion: '1' }),
      (err) => err.getStatus() === 409,
    );
  });

  it('OnboardingController rejects empty goals array and invalid situation', async () => {
    const ctrl = new OnboardingController({});
    await assert.rejects(() => ctrl.saveGoals(USER_A, { goals: [] }), (err) => err.getStatus() === 400);
    await assert.rejects(
      () => ctrl.saveSituation(USER_A, { creditSituation: 'invalid_option' }),
      (err) => err.getStatus() === 400,
    );
  });

  it('CreditScoresController rejects out-of-range scores (<300 or >900) and invalid UUID params', async () => {
    const ctrl = new CreditScoresController({});
    await assert.rejects(
      () =>
        ctrl.create(USER_A, {
          score: 299,
          provider: 'Self-reported',
          recordedAt: new Date().toISOString(),
        }),
      (err) => err.getStatus() === 400,
    );
    await assert.rejects(
      () =>
        ctrl.create(USER_A, {
          score: 901,
          provider: 'Self-reported',
          recordedAt: new Date().toISOString(),
        }),
      (err) => err.getStatus() === 400,
    );
    await assert.rejects(() => ctrl.remove(USER_A, 'not-a-uuid'), (err) => err.getStatus() === 404);
  });

  it('ReportIssuesController rejects invalid category and invalid UUID params', async () => {
    const ctrl = new ReportIssuesController({});
    await assert.rejects(
      () =>
        ctrl.create(USER_A, {
          category: 'fake_bureau_dispute',
          title: 'Test',
          description: 'Test description',
        }),
      (err) => err.getStatus() === 400,
    );
    await assert.rejects(() => ctrl.remove(USER_A, 'not-a-uuid'), (err) => err.getStatus() === 404);
  });
});
