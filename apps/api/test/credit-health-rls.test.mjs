import assert from 'node:assert/strict';
import path from 'node:path';
import { after, describe, it } from 'node:test';
import dotenv from 'dotenv';
import { eq } from 'drizzle-orm';
import pg from 'pg';
import { DatabaseService } from '../dist/db/database.service.js';
import { creditHealthAssessments, recommendationStates } from '../dist/db/schema.js';

dotenv.config({ path: path.resolve(import.meta.dirname, '..', '.env'), override: false });

const USER_A = '11111111-1111-4111-8111-111111111111';
const USER_B = '22222222-2222-4222-8222-222222222222';

describe('PostgreSQL credit_health_assessments & recommendation_states RLS isolation', () => {
  const dbUrl = process.env.DATABASE_URL;
  assert.ok(dbUrl, 'DATABASE_URL must be set in apps/api/.env');

  const database = new DatabaseService(dbUrl, 3000);
  const rawPool = new pg.Pool({ connectionString: dbUrl, max: 1 });

  after(async () => {
    await database
      .withUserContext(USER_A, async (tx) => {
        await tx.delete(creditHealthAssessments).where(eq(creditHealthAssessments.userId, USER_A));
        await tx.delete(recommendationStates).where(eq(recommendationStates.userId, USER_A));
      })
      .catch(() => undefined);
    await database.onModuleDestroy();
    await rawPool.end();
  });

  it('isolates assessments and recommendation states between User A and User B and enforces CHECK constraints', async () => {
    // Invalid status rejected by DB CHECK constraint
    await assert.rejects(() =>
      database.withUserContext(USER_A, async (tx) =>
        tx.insert(recommendationStates).values({
          userId: USER_A,
          recommendationKey: 'rls_check_test',
          status: 'invalid_status',
          completedSteps: [],
        }),
      ),
    );

    await database.withUserContext(USER_A, async (tx) => {
      await tx
        .insert(creditHealthAssessments)
        .values({
          userId: USER_A,
          usesCreditCards: true,
          hasActiveLoans: false,
          paysEmisOnTime: 'not_applicable',
          paysCardInFull: 'always',
          approxUtilisationBand: '10_to_30',
          hasOverduePayments: 'no',
          recentCreditApplications: 'none',
          primaryGoal: 'stay_on_time',
          rulesVersion: '2026.12.1',
          overallBand: 'strong_habits',
        })
        .onConflictDoNothing();

      await tx
        .insert(recommendationStates)
        .values({
          userId: USER_A,
          recommendationKey: 'rls_probe_rec',
          status: 'completed',
          completedSteps: [0, 1],
        })
        .onConflictDoNothing();
    });

    // User B cannot see User A's assessment or recommendation state
    const bAssess = await database.withUserContext(USER_B, async (tx) =>
      tx.select().from(creditHealthAssessments).where(eq(creditHealthAssessments.userId, USER_A)),
    );
    const bRecs = await database.withUserContext(USER_B, async (tx) =>
      tx.select().from(recommendationStates).where(eq(recommendationStates.userId, USER_A)),
    );
    assert.equal(bAssess.length, 0);
    assert.equal(bRecs.length, 0);

    // User B cannot spoof User A's userId on insert
    await assert.rejects(() =>
      database.withUserContext(USER_B, async (tx) =>
        tx.insert(recommendationStates).values({
          userId: USER_A,
          recommendationKey: 'spoofed_rec',
          status: 'active',
          completedSteps: [],
        }),
      ),
    );

    // Unset pool context sees zero rows
    const unset = await rawPool.query('SELECT id FROM credit_health_assessments WHERE user_id = $1', [USER_A]);
    assert.equal(unset.rows.length, 0);
  });
});
