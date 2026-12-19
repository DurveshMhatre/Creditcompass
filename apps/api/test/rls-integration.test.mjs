import assert from 'node:assert/strict';
import path from 'node:path';
import { after, describe, it } from 'node:test';
import dotenv from 'dotenv';
import { eq } from 'drizzle-orm';
import pg from 'pg';
import { DatabaseService } from '../dist/db/database.service.js';
import { rlsProbeNotes } from '../dist/db/schema.js';

dotenv.config({ path: path.resolve(import.meta.dirname, '..', '.env'), override: false });

const USER_A = '11111111-1111-4111-8111-111111111111';
const USER_B = '22222222-2222-4222-8222-222222222222';

describe('PostgreSQL RLS isolation tests (User A vs User B)', () => {
  const dbUrl = process.env.DATABASE_URL;
  assert.ok(dbUrl, 'DATABASE_URL must be set in apps/api/.env');

  const database = new DatabaseService(dbUrl, 3000);
  const rawPool = new pg.Pool({ connectionString: dbUrl, max: 1 });
  let createdId;

  after(async () => {
    if (createdId) {
      await database.withUserContext(USER_A, async (tx) => {
        await tx.delete(rlsProbeNotes).where(eq(rlsProbeNotes.id, createdId));
      }).catch(() => undefined);
    }
    await database.onModuleDestroy();
    await rawPool.end();
  });

  it('connects as a non-superuser role without BYPASSRLS', async () => {
    const res = await rawPool.query(
      'SELECT current_user AS role, rolsuper, rolbypassrls FROM pg_roles WHERE rolname = current_user',
    );
    const row = res.rows[0];
    assert.equal(row.rolsuper, false, 'App role must NOT be superuser');
    assert.equal(row.rolbypassrls, false, 'App role must NOT have BYPASSRLS');
  });

  it('isolates User A rows from User B and from unset pool context', async () => {
    const [inserted] = await database.withUserContext(USER_A, async (tx) => {
      return tx
        .insert(rlsProbeNotes)
        .values({
          userId: USER_A,
          label: 'synthetic-rls-test',
          amountPaise: 125050n,
          currency: 'INR',
        })
        .returning();
    });
    createdId = inserted.id;
    assert.equal(inserted.amountPaise, 125050n);

    // User A sees own row
    const seenByA = await database.withUserContext(USER_A, async (tx) => {
      return tx.select().from(rlsProbeNotes).where(eq(rlsProbeNotes.id, createdId));
    });
    assert.equal(seenByA.length, 1);

    // User B cannot see User A's row
    const seenByB = await database.withUserContext(USER_B, async (tx) => {
      return tx.select().from(rlsProbeNotes).where(eq(rlsProbeNotes.id, createdId));
    });
    assert.equal(seenByB.length, 0);

    // Unset transaction context on pool sees zero rows (no pool leakage)
    const seenUnset = await rawPool.query('SELECT id FROM rls_probe_notes WHERE id = $1', [createdId]);
    assert.equal(seenUnset.rows.length, 0);
  });
});
