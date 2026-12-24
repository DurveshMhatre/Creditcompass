import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import { describe, it } from 'node:test';
import { eq, sql } from 'drizzle-orm';
import pg from 'pg';
import { AccountService } from '../dist/account/account.service.js';
import { DatabaseService } from '../dist/db/database.service.js';
import { creditScores, userGoals } from '../dist/db/schema.js';

const appUrl = process.env.CC_TEST_DATABASE_URL;
const ownerUrl = process.env.CC_TEST_OWNER_URL;

function assertLocalDisposable(value, name) {
  assert.ok(value, `${name} is required to run the disposable-DB integration test`);
  const url = new URL(value);
  assert.ok(['127.0.0.1', 'localhost', '::1'].includes(url.hostname), `${name} must use loopback`);
  assert.match(url.pathname, /(?:test|disposable|local)/i, `${name} must target a dedicated test database`);
  assert.ok(!['postgres', 'template0', 'template1'].includes(url.pathname.slice(1)), `${name} cannot target a system database`);
}

describe('Phase 5.3 account deletion and RLS (disposable local PostgreSQL only)', () => {
  it('deletes only the authenticated user-owned rows in one RLS transaction', {
    skip: !appUrl || !ownerUrl,
  }, async () => {
    assertLocalDisposable(appUrl, 'CC_TEST_DATABASE_URL');
    assertLocalDisposable(ownerUrl, 'CC_TEST_OWNER_URL');

    const appDatabase = new DatabaseService(appUrl, 3000);
    const ownerPool = new pg.Pool({ connectionString: ownerUrl, max: 2 });
    const userA = randomUUID();
    const userB = randomUUID();
    const accountService = new AccountService(appDatabase);
    const testUsers = [userA, userB];

    try {
      const ownerRole = await ownerPool.query('SELECT current_user AS role');
      assert.notEqual(ownerRole.rows[0].role, 'creditcompass_app');

      const appRole = await appDatabase.db.execute(
        sql`SELECT current_user AS role, (SELECT rolsuper FROM pg_roles WHERE rolname = current_user) AS superuser, (SELECT rolbypassrls FROM pg_roles WHERE rolname = current_user) AS bypassrls`,
      );
      assert.equal(appRole.rows[0].role, 'creditcompass_app');
      assert.equal(appRole.rows[0].superuser, false);
      assert.equal(appRole.rows[0].bypassrls, false);

      for (const userId of testUsers) {
        await ownerPool.query(
          'INSERT INTO user_profiles (id, display_name, app_role) VALUES ($1, $2, $3)',
          [userId, 'Disposable deletion test', userId === userA ? 'admin' : 'user'],
        );
        await ownerPool.query(
          `INSERT INTO credit_scores (user_id, score, provider, score_source, recorded_at)
           VALUES ($1, 700, 'user-entered', 'user_provided', now())`,
          [userId],
        );
        await ownerPool.query(
          'INSERT INTO user_goals (user_id, goal_code) VALUES ($1, $2)',
          [userId, 'improve_credit_health'],
        );
      }

      await appDatabase.withUserContext(userA, (tx) => tx.execute(sql`
        INSERT INTO public.admin_audit_log
          (admin_user_id, action, target_table, target_id, metadata, request_id)
        VALUES (${userA}::uuid, 'create', 'academy_articles', NULL, '{"method":"POST"}'::jsonb, 'phase5-3-test')
      `));
      const auditRows = await ownerPool.query(
        'SELECT count(*)::int AS count FROM admin_audit_log WHERE admin_user_id = $1 AND request_id = $2',
        [userA, 'phase5-3-test'],
      );
      assert.equal(auditRows.rows[0].count, 1);
      await assert.rejects(() => appDatabase.withUserContext(userB, (tx) => tx.execute(sql`
        INSERT INTO public.admin_audit_log
          (admin_user_id, action, target_table, target_id, metadata, request_id)
        VALUES (${userB}::uuid, 'create', 'academy_articles', NULL, '{}'::jsonb, 'phase5-3-denied')
      `)));

      const deleted = await accountService.deleteUserAccount(userA);
      assert.equal(deleted.deleted, true);
      assert.ok(deleted.deletedTables.includes('credit_scores'));
      assert.ok(deleted.deletedTables.includes('user_goals'));
      assert.ok(deleted.deletedTables.includes('user_profiles'));

      const [scoreA, scoreB, profileA, profileB] = await Promise.all([
        ownerPool.query('SELECT count(*)::int AS count FROM credit_scores WHERE user_id = $1', [userA]),
        ownerPool.query('SELECT count(*)::int AS count FROM credit_scores WHERE user_id = $1', [userB]),
        ownerPool.query('SELECT count(*)::int AS count FROM user_profiles WHERE id = $1', [userA]),
        ownerPool.query('SELECT count(*)::int AS count FROM user_profiles WHERE id = $1', [userB]),
      ]);
      assert.equal(scoreA.rows[0].count, 0);
      assert.equal(profileA.rows[0].count, 0);
      assert.equal(scoreB.rows[0].count, 1);
      assert.equal(profileB.rows[0].count, 1);

      const visibleToA = await appDatabase.withUserContext(userA, async (tx) =>
        tx.select().from(creditScores).where(eq(creditScores.userId, userB)),
      );
      assert.equal(visibleToA.length, 0, 'RLS must continue to prevent cross-user reads');
    } finally {
      await ownerPool.query('DELETE FROM admin_audit_log WHERE admin_user_id = ANY($1::uuid[])', [testUsers]);
      for (const table of ['credit_scores', 'user_goals']) {
        await ownerPool.query(`DELETE FROM ${table} WHERE user_id = ANY($1::uuid[])`, [testUsers]);
      }
      await ownerPool.query('DELETE FROM user_profiles WHERE id = ANY($1::uuid[])', [testUsers]);
      await ownerPool.end();
      await appDatabase.onModuleDestroy();
    }
  });
});
