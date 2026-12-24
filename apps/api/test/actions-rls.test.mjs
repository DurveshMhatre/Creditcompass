import assert from 'node:assert/strict';
import path from 'node:path';
import { after, describe, it } from 'node:test';
import dotenv from 'dotenv';
import { eq } from 'drizzle-orm';
import pg from 'pg';
import { DatabaseService } from '../dist/db/database.service.js';
import { creditActionHistory, creditActions } from '../dist/db/schema.js';

dotenv.config({ path: path.resolve(import.meta.dirname, '..', '.env'), override: false });

const USER_A = '11111111-1111-4111-8111-111111111111';
const USER_B = '22222222-2222-4222-8222-222222222222';

describe('PostgreSQL credit_actions & history RLS isolation', () => {
  const dbUrl = process.env.DATABASE_URL;
  assert.ok(dbUrl, 'DATABASE_URL must be set in apps/api/.env');

  const database = new DatabaseService(dbUrl, 3000);
  const rawPool = new pg.Pool({ connectionString: dbUrl, max: 1 });
  let actionId;

  after(async () => {
    if (actionId) {
      await database
        .withUserContext(USER_A, async (tx) => {
          await tx.delete(creditActions).where(eq(creditActions.id, actionId));
        })
        .catch(() => undefined);
    }
    await database.onModuleDestroy();
    await rawPool.end();
  });

  it('isolates actions and blocks cross-account history insertion', async () => {
    await assert.rejects(() =>
      database.withUserContext(USER_A, async (tx) =>
        tx.insert(creditActions).values({
          userId: USER_A,
          title: 'Invalid status',
          status: 'bogus_status',
        }),
      ),
    );

    const [created] = await database.withUserContext(USER_A, async (tx) =>
      tx
        .insert(creditActions)
        .values({
          userId: USER_A,
          title: 'RLS Action Probe',
          category: 'payment_habits',
          priority: 'medium',
          status: 'todo',
        })
        .returning(),
    );
    actionId = created.id;

    // User B cannot read User A's action
    const bRows = await database.withUserContext(USER_B, async (tx) =>
      tx.select().from(creditActions).where(eq(creditActions.id, actionId)),
    );
    assert.equal(bRows.length, 0);

    // User B cannot append history onto User A's action (EXISTS check in WITH CHECK)
    await assert.rejects(() =>
      database.withUserContext(USER_B, async (tx) =>
        tx.insert(creditActionHistory).values({
          userId: USER_B,
          actionId,
          fromStatus: 'todo',
          toStatus: 'completed',
        }),
      ),
    );

    // Unset pool context sees zero rows
    const unset = await rawPool.query('SELECT id FROM credit_actions WHERE id = $1', [actionId]);
    assert.equal(unset.rows.length, 0);
  });
});
