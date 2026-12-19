import assert from 'node:assert/strict';
import path from 'node:path';
import { after, describe, it } from 'node:test';
import dotenv from 'dotenv';
import { eq } from 'drizzle-orm';
import pg from 'pg';
import { DatabaseService } from '../dist/db/database.service.js';
import { userProfiles } from '../dist/db/schema.js';

dotenv.config({ path: path.resolve(import.meta.dirname, '..', '.env'), override: false });

const USER_A = '11111111-1111-4111-8111-111111111111';
const USER_B = '22222222-2222-4222-8222-222222222222';

describe('PostgreSQL user_profiles RLS isolation (User A vs User B)', () => {
  const dbUrl = process.env.DATABASE_URL;
  assert.ok(dbUrl, 'DATABASE_URL must be set in apps/api/.env');

  const database = new DatabaseService(dbUrl, 3000);
  const rawPool = new pg.Pool({ connectionString: dbUrl, max: 1 });

  after(async () => {
    await database.withUserContext(USER_A, async (tx) => {
      await tx.delete(userProfiles).where(eq(userProfiles.id, USER_A));
    }).catch(() => undefined);
    await database.onModuleDestroy();
    await rawPool.end();
  });

  it('prevents User B from reading, updating, deleting, or inserting User A profile', async () => {
    await database.withUserContext(USER_A, async (tx) => {
      await tx
        .insert(userProfiles)
        .values({ id: USER_A, displayName: 'User A' })
        .onConflictDoNothing({ target: userProfiles.id });
    });

    // User A sees own profile
    const aRead = await database.withUserContext(USER_A, async (tx) =>
      tx.select().from(userProfiles).where(eq(userProfiles.id, USER_A)),
    );
    assert.equal(aRead.length, 1);

    // User B cannot read User A's profile
    const bRead = await database.withUserContext(USER_B, async (tx) =>
      tx.select().from(userProfiles).where(eq(userProfiles.id, USER_A)),
    );
    assert.equal(bRead.length, 0);

    // User B cannot modify User A's profile
    const bUpdate = await database.withUserContext(USER_B, async (tx) =>
      tx
        .update(userProfiles)
        .set({ displayName: 'Hacked' })
        .where(eq(userProfiles.id, USER_A))
        .returning(),
    );
    assert.equal(bUpdate.length, 0);

    // User B cannot delete User A's profile
    const bDelete = await database.withUserContext(USER_B, async (tx) =>
      tx.delete(userProfiles).where(eq(userProfiles.id, USER_A)).returning(),
    );
    assert.equal(bDelete.length, 0);

    // User B cannot insert a profile owned by User A (RLS WITH CHECK)
    await assert.rejects(() =>
      database.withUserContext(USER_B, async (tx) =>
        tx.insert(userProfiles).values({ id: USER_A, displayName: 'Spoofed' }),
      ),
    );

    // Unset pool context sees zero rows
    const unset = await rawPool.query('SELECT id FROM user_profiles WHERE id = $1', [USER_A]);
    assert.equal(unset.rows.length, 0);
  });
});
