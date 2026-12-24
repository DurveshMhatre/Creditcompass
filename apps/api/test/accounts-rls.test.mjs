import assert from 'node:assert/strict';
import path from 'node:path';
import { after, describe, it } from 'node:test';
import dotenv from 'dotenv';
import { eq } from 'drizzle-orm';
import pg from 'pg';
import { DatabaseService } from '../dist/db/database.service.js';
import { creditAccountBalanceSnapshots, creditAccounts } from '../dist/db/schema.js';

dotenv.config({ path: path.resolve(import.meta.dirname, '..', '.env'), override: false });

const USER_A = '11111111-1111-4111-8111-111111111111';
const USER_B = '22222222-2222-4222-8222-222222222222';

describe('PostgreSQL credit_accounts & snapshots RLS isolation', () => {
  const dbUrl = process.env.DATABASE_URL;
  assert.ok(dbUrl, 'DATABASE_URL must be set in apps/api/.env');

  const database = new DatabaseService(dbUrl, 3000);
  const rawPool = new pg.Pool({ connectionString: dbUrl, max: 1 });
  let accountId;

  after(async () => {
    if (accountId) {
      await database.withUserContext(USER_A, async (tx) => {
        await tx.delete(creditAccounts).where(eq(creditAccounts.id, accountId));
      }).catch(() => undefined);
    }
    await database.onModuleDestroy();
    await rawPool.end();
  });

  it('isolates accounts and snapshots between User A and User B and enforces non-negative CHECK', async () => {
    // Negative balance rejected by DB CHECK constraint
    await assert.rejects(() =>
      database.withUserContext(USER_A, async (tx) =>
        tx.insert(creditAccounts).values({
          userId: USER_A,
          accountType: 'credit_card',
          displayName: 'Invalid Negative',
          outstandingBalancePaise: -100n,
        }),
      ),
    );

    const [acct] = await database.withUserContext(USER_A, async (tx) =>
      tx
        .insert(creditAccounts)
        .values({
          userId: USER_A,
          accountType: 'credit_card',
          displayName: 'RLS Test Card',
          creditLimitPaise: 10000000n,
          outstandingBalancePaise: 2500000n,
        })
        .returning(),
    );
    accountId = acct.id;

    await database.withUserContext(USER_A, async (tx) => {
      await tx.insert(creditAccountBalanceSnapshots).values({
        userId: USER_A,
        creditAccountId: accountId,
        balancePaise: 2500000n,
        effectiveDate: '2026-12-19',
      });
    });

    // User B cannot read User A's account or snapshot
    const bAccts = await database.withUserContext(USER_B, async (tx) =>
      tx.select().from(creditAccounts).where(eq(creditAccounts.id, accountId)),
    );
    const bSnaps = await database.withUserContext(USER_B, async (tx) =>
      tx.select().from(creditAccountBalanceSnapshots).where(eq(creditAccountBalanceSnapshots.creditAccountId, accountId)),
    );
    assert.equal(bAccts.length, 0);
    assert.equal(bSnaps.length, 0);

    // User B cannot insert a snapshot onto User A's account
    await assert.rejects(() =>
      database.withUserContext(USER_B, async (tx) =>
        tx.insert(creditAccountBalanceSnapshots).values({
          userId: USER_B,
          creditAccountId: accountId,
          balancePaise: 999n,
          effectiveDate: '2026-12-20',
        }),
      ),
    );

    // Unset pool context sees zero rows
    const unset = await rawPool.query('SELECT id FROM credit_accounts WHERE id = $1', [accountId]);
    assert.equal(unset.rows.length, 0);
  });
});
