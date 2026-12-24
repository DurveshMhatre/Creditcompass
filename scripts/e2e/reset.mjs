import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const scriptDir = dirname(fileURLToPath(import.meta.url));
const repositoryRoot = resolve(scriptDir, '../..');
const apiRequire = createRequire(resolve(repositoryRoot, 'apps/api/package.json'));
const { Pool } = apiRequire('pg');

const USER_TABLES = [
  ['ai_message_feedback', 'user_id'],
  ['ai_messages', 'user_id'],
  ['ai_conversations', 'user_id'],
  ['ai_plans', 'user_id'],
  ['ai_usage_logs', 'user_id'],
  ['ai_consents', 'user_id'],
  ['notification_deliveries', 'user_id'],
  ['device_push_tokens', 'user_id'],
  ['notification_preferences', 'user_id'],
  ['notifications', 'user_id'],
  ['reminders', 'user_id'],
  ['academy_bookmarks', 'user_id'],
  ['academy_progress', 'user_id'],
  ['credit_action_history', 'user_id'],
  ['credit_actions', 'user_id'],
  ['recommendation_states', 'user_id'],
  ['credit_health_assessments', 'user_id'],
  ['credit_account_balance_snapshots', 'user_id'],
  ['credit_accounts', 'user_id'],
  ['credit_scores', 'user_id'],
  ['report_issues', 'user_id'],
  ['onboarding_responses', 'user_id'],
  ['user_goals', 'user_id'],
  ['rls_probe_notes', 'user_id'],
  ['user_profiles', 'id'],
];

export function validateE2EUserId(value) {
  assert.match(value ?? '', /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i,
    'E2E_USER_ID must be a UUID belonging to the isolated test Supabase project');
  return value;
}

export function validateDisposableOwnerUrl(value) {
  assert.equal(process.env.E2E_ALLOW_DB_WRITE, 'true', 'Set E2E_ALLOW_DB_WRITE=true only for an intentional reset/seed');
  assert.ok(value, 'E2E_OWNER_DATABASE_URL is required');
  const parsed = new URL(value);
  const host = parsed.hostname.replace(/^\[|\]$/g, '');
  assert.ok(['127.0.0.1', 'localhost', '::1'].includes(host), 'E2E owner DB must use loopback');
  const database = decodeURIComponent(parsed.pathname.replace(/^\//, ''));
  assert.match(database, /(e2e|test|disposable|local)/i, 'E2E DB name must clearly identify a disposable/test database');
  assert.ok(!['postgres', 'template0', 'template1'].includes(database), 'System databases are not allowed');
  assert.ok(parsed.protocol === 'postgres:' || parsed.protocol === 'postgresql:', 'E2E owner URL must be PostgreSQL');
  assert.notEqual(decodeURIComponent(parsed.username), 'creditcompass_app', 'Use the local owner role only for fixture cleanup');
  return value;
}

export async function openDisposableOwnerPool() {
  const connectionString = validateDisposableOwnerUrl(process.env.E2E_OWNER_DATABASE_URL);
  const pool = new Pool({ connectionString, max: 1, connectionTimeoutMillis: 3000, statement_timeout: 5000 });
  try {
    const result = await pool.query(`
      SELECT current_database() AS database, current_user AS role,
             roles.rolsuper AS is_superuser, roles.rolbypassrls AS bypasses_rls
      FROM pg_roles AS roles
      WHERE roles.rolname = current_user
    `);
    const row = result.rows[0];
    const expectedDatabase = decodeURIComponent(new URL(connectionString).pathname.replace(/^\//, ''));
    assert.equal(row?.database, expectedDatabase, 'Connected DB must match E2E_OWNER_DATABASE_URL');
    assert.notEqual(row?.role, 'creditcompass_app', 'Owner URL must not use the restricted runtime role');
    return pool;
  } catch (error) {
    await pool.end();
    throw error;
  }
}

/** Deletes only rows belonging to one explicitly supplied synthetic user UUID. */
export async function resetE2EUser(client, userId) {
  validateE2EUserId(userId);
  for (const [table, column] of USER_TABLES) {
    // Table/column identifiers come exclusively from the constant allowlist above;
    // the user UUID is always a bound value and every deletion has an owner WHERE.
    await client.query(`DELETE FROM public.${table} WHERE ${column} = $1::uuid`, [userId]);
  }
}

async function runReset() {
  if (process.env.E2E_SUPABASE_ISOLATED !== 'true') {
    throw new Error('E2E_SUPABASE_ISOLATED=true is required; production auth projects are forbidden');
  }
  const userId = validateE2EUserId(process.env.E2E_USER_ID);
  const pool = await openDisposableOwnerPool();
  const client = await pool.connect();
  try {
    await client.query('BEGIN');
    await resetE2EUser(client, userId);
    await client.query('COMMIT');
    console.log('E2E fixture rows reset for the configured synthetic test user.');
  } catch {
    await client.query('ROLLBACK').catch(() => undefined);
    throw new Error('E2E reset failed; verify that migrations are applied to the disposable local database.');
  } finally {
    client.release();
    await pool.end();
  }
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  runReset().catch((error) => {
    console.error(error instanceof Error ? error.message : 'E2E reset failed');
    process.exitCode = 1;
  });
}
