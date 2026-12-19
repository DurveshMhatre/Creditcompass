import assert from 'node:assert/strict';
import path from 'node:path';
import { after, describe, it } from 'node:test';
import dotenv from 'dotenv';
import { eq } from 'drizzle-orm';
import pg from 'pg';
import { DatabaseService } from '../dist/db/database.service.js';
import { creditScores, onboardingResponses, reportIssues, userGoals } from '../dist/db/schema.js';

dotenv.config({ path: path.resolve(import.meta.dirname, '..', '.env'), override: false });

const USER_A = '11111111-1111-4111-8111-111111111111';
const USER_B = '22222222-2222-4222-8222-222222222222';

describe('PostgreSQL Phase 2 RLS isolation (onboarding, credit_scores, report_issues)', () => {
  const dbUrl = process.env.DATABASE_URL;
  assert.ok(dbUrl, 'DATABASE_URL must be set in apps/api/.env');

  const database = new DatabaseService(dbUrl, 3000);
  const rawPool = new pg.Pool({ connectionString: dbUrl, max: 1 });
  let scoreId;
  let issueId;

  after(async () => {
    await database.withUserContext(USER_A, async (tx) => {
      if (scoreId) await tx.delete(creditScores).where(eq(creditScores.id, scoreId));
      if (issueId) await tx.delete(reportIssues).where(eq(reportIssues.id, issueId));
      await tx.delete(userGoals).where(eq(userGoals.userId, USER_A));
      await tx.delete(onboardingResponses).where(eq(onboardingResponses.userId, USER_A));
    }).catch(() => undefined);
    await database.onModuleDestroy();
    await rawPool.end();
  });

  it('isolates credit_scores and report_issues between User A and User B and enforces 300-900 CHECK', async () => {
    // DB CHECK constraint rejects out-of-range score even inside valid user context
    await assert.rejects(() =>
      database.withUserContext(USER_A, async (tx) =>
        tx.insert(creditScores).values({
          userId: USER_A,
          score: 950,
          provider: 'Test',
          scoreSource: 'user_provided',
          recordedAt: new Date(),
        }),
      ),
    );

    const [scoreRow] = await database.withUserContext(USER_A, async (tx) =>
      tx
        .insert(creditScores)
        .values({
          userId: USER_A,
          score: 742,
          provider: 'Self-reported',
          scoreSource: 'user_provided',
          recordedAt: new Date(),
        })
        .returning(),
    );
    scoreId = scoreRow.id;

    const [issueRow] = await database.withUserContext(USER_A, async (tx) =>
      tx
        .insert(reportIssues)
        .values({
          userId: USER_A,
          category: 'wrong_balance',
          title: 'Synthetic issue',
          description: 'Testing RLS isolation',
        })
        .returning(),
    );
    issueId = issueRow.id;

    // User B cannot read User A's score or issue
    const bScores = await database.withUserContext(USER_B, async (tx) =>
      tx.select().from(creditScores).where(eq(creditScores.id, scoreId)),
    );
    const bIssues = await database.withUserContext(USER_B, async (tx) =>
      tx.select().from(reportIssues).where(eq(reportIssues.id, issueId)),
    );
    assert.equal(bScores.length, 0);
    assert.equal(bIssues.length, 0);

    // Unset pool context sees zero rows
    const unsetScores = await rawPool.query('SELECT id FROM credit_scores WHERE id = $1', [scoreId]);
    assert.equal(unsetScores.rows.length, 0);
  });
});
