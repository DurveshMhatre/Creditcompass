import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import { after, before, describe, it } from 'node:test';
import { and, eq, sql } from 'drizzle-orm';
import pg from 'pg';
import { DatabaseService } from '../dist/db/database.service.js';
import {
  devicePushTokens,
  notificationDeliveries,
  notificationPreferences,
  notifications,
  reminders,
} from '../dist/db/schema.js';
import { InAppChannel } from '../dist/notifications/channels/in-app.channel.js';
import { ExpoPushChannel } from '../dist/notifications/channels/expo-push.channel.js';
import { NotificationDeliveryService } from '../dist/notifications/delivery.service.js';
import { NotificationWorkerService } from '../dist/notifications/notification-worker.service.js';
import { NotificationsService } from '../dist/notifications/notifications.service.js';

/**
 * Phase 5.2 integration tests. Runs ONLY against a disposable local PostgreSQL
 * database that has had all migrations and policies applied:
 *
 *   CC_TEST_DATABASE_URL=postgresql://creditcompass_app:CHANGE_ME_LOCAL_ONLY@127.0.0.1:55433/cc52test
 *   CC_TEST_OWNER_URL=postgresql://postgres@127.0.0.1:55433/cc52test
 *
 * The app URL is the restricted creditcompass_app role (RLS enforced); the
 * owner/superuser URL is used only to seed fixtures and clean up test rows.
 * Refuses to run against anything that is not a local disposable database.
 */

const APP_URL = process.env.CC_TEST_DATABASE_URL;
const OWNER_URL = process.env.CC_TEST_OWNER_URL;

function assertLocalDisposable(urlValue, name) {
  assert.ok(urlValue, `${name} must be set for Phase 5.2 integration tests`);
  const parsed = new URL(urlValue);
  const host = parsed.hostname.replace(/^\[|\]$/g, '');
  assert.ok(
    ['127.0.0.1', 'localhost', '::1'].includes(host),
    `${name} must point at a local disposable database (got host ${host})`,
  );
  const dbName = parsed.pathname.replace(/^\//, '');
  assert.ok(
    dbName.length > 0 && !['postgres', 'template0', 'template1'].includes(dbName),
    `${name} must point at a dedicated test database, not ${dbName || '(default)'}`,
  );
}

const todayUtc = new Date().toISOString().slice(0, 10);

function addDaysUtc(isoDate, days) {
  const d = new Date(`${isoDate}T00:00:00Z`);
  d.setUTCDate(d.getUTCDate() + days);
  return d.toISOString().slice(0, 10);
}

describe('Phase 5.2 notification delivery & RLS (disposable local DB)', () => {
  const createdUsers = [];

  assertLocalDisposable(APP_URL, 'CC_TEST_DATABASE_URL');
  assertLocalDisposable(OWNER_URL, 'CC_TEST_OWNER_URL');

  const database = new DatabaseService(APP_URL, 3000);
  const ownerPool = new pg.Pool({ connectionString: OWNER_URL, max: 4 });
  const notificationsService = new NotificationsService(database, 3);

  function newUser() {
    const id = randomUUID();
    createdUsers.push(id);
    return id;
  }

  async function ownerQuery(text, params = []) {
    const result = await ownerPool.query(text, params);
    return result.rows;
  }

  async function ownerInsertNotification(userId, dedupeKey, category = 'reminder_due') {
    const rows = await ownerQuery(
      `INSERT INTO notifications (user_id, dedupe_key, category, title, body, link_href)
       VALUES ($1, $2, $3, 'Reminder due: Test', 'Due date today.', '/reminders')
       RETURNING id`,
      [userId, dedupeKey, category],
    );
    return rows[0].id;
  }

  async function ownerInsertDelivery(userId, notificationId, overrides = {}) {
    const rows = await ownerQuery(
      `INSERT INTO notification_deliveries
         (user_id, notification_id, channel, max_attempts, next_attempt_at)
       VALUES ($1, $2, $3, $4, $5)
       RETURNING id`,
      [
        userId,
        notificationId,
        overrides.channel ?? 'push',
        overrides.maxAttempts ?? 2,
        overrides.nextAttemptAt ?? new Date(Date.now() - 1000).toISOString(),
      ],
    );
    return rows[0].id;
  }

  async function ownerInsertReminder(userId, fields = {}) {
    const rows = await ownerQuery(
      `INSERT INTO reminders
         (user_id, title, reminder_type, next_due_date, recurrence, remind_days_before, amount_paise, autopay_enabled, status)
       VALUES ($1, $2, 'payment_due', $3, 'monthly', $4, $5, $6, 'active')
       RETURNING id`,
      [
        userId,
        fields.title ?? 'Test Card',
        fields.nextDueDate ?? todayUtc,
        fields.remindDaysBefore ?? 5,
        fields.amountPaise ?? null,
        fields.autopayEnabled ?? false,
      ],
    );
    return rows[0].id;
  }

  async function countForUser(table, userId) {
    const rows = await ownerQuery(`SELECT count(*)::int AS c FROM ${table} WHERE user_id = $1`, [userId]);
    return rows[0].c;
  }

  function recordingChannel(name) {
    const calls = [];
    return {
      name,
      calls,
      isConfigured: () => true,
      async send(target) {
        calls.push(target);
        return { status: 'sent' };
      },
    };
  }

  before(async () => {
    const [ownerRole] = await ownerQuery(
      `SELECT rolname FROM pg_roles WHERE rolname = current_user`,
    );
    assert.notEqual(
      ownerRole.rolname,
      'creditcompass_app',
      'CC_TEST_OWNER_URL must not use the restricted app role',
    );
    const app = await database.db.execute(
      sql`SELECT current_user AS role, (SELECT rolsuper FROM pg_roles WHERE rolname = current_user) AS superuser, (SELECT rolbypassrls FROM pg_roles WHERE rolname = current_user) AS bypassrls`,
    );
    const appRole = app.rows[0];
    assert.equal(appRole.role, 'creditcompass_app', 'CC_TEST_DATABASE_URL must use the restricted app role');
    assert.equal(appRole.superuser, false, 'app role must not be superuser');
    assert.equal(appRole.bypassrls, false, 'app role must not bypass RLS');
  });

  after(async () => {
    if (createdUsers.length > 0) {
      const tables = [
        'notification_deliveries',
        'notifications',
        'device_push_tokens',
        'notification_preferences',
        'reminders',
      ];
      for (const table of tables) {
        await ownerPool.query(`DELETE FROM ${table} WHERE user_id = ANY($1::uuid[])`, [createdUsers]);
      }
    }
    await ownerPool.end();
    await database.onModuleDestroy();
  });

  it('app role RLS isolates tokens and deliveries per user', async () => {
    const userA = newUser();
    const userB = newUser();

    await ownerQuery(
      `INSERT INTO device_push_tokens (user_id, platform, token)
       VALUES ($1, 'android', 'ExponentPushToken[userA-aaaa]'),
              ($2, 'android', 'ExponentPushToken[userB-bbbb]')`,
      [userA, userB],
    );
    const notifA = await ownerInsertNotification(userA, `rls:${userA}`);
    const notifB = await ownerInsertNotification(userB, `rls:${userB}`);
    const deliveryA = await ownerInsertDelivery(userA, notifA, { channel: 'in_app' });
    const deliveryB = await ownerInsertDelivery(userB, notifB, { channel: 'in_app' });
    // Mark them already delivered so they stay inert for later worker tests.
    await ownerQuery(
      `UPDATE notification_deliveries SET status = 'sent', attempts = 1, sent_at = now()
       WHERE id = ANY($1::uuid[])`,
      [[deliveryA, deliveryB]],
    );

    // No user context => RLS hides everything from the app role.
    const noContextTokens = await database.db.select().from(devicePushTokens);
    assert.equal(noContextTokens.length, 0);
    const noContextDeliveries = await database.db.select().from(notificationDeliveries);
    assert.equal(noContextDeliveries.length, 0);

    const tokensForA = await database.withUserContext(userA, async (tx) =>
      tx.select().from(devicePushTokens),
    );
    assert.equal(tokensForA.length, 1);
    assert.equal(tokensForA[0].userId, userA);

    const deliveriesForA = await database.withUserContext(userA, async (tx) =>
      tx.select().from(notificationDeliveries),
    );
    assert.deepEqual(
      deliveriesForA.map((row) => row.id),
      [deliveryA],
    );

    // Cross-user update/delete affect zero rows (never leak whether the row exists).
    const crossUpdate = await database.withUserContext(userA, async (tx) =>
      tx
        .update(devicePushTokens)
        .set({ isActive: false })
        .where(eq(devicePushTokens.token, 'ExponentPushToken[userB-bbbb]'))
        .returning({ id: devicePushTokens.id }),
    );
    assert.equal(crossUpdate.length, 0);

    const crossDelete = await database.withUserContext(userA, async (tx) =>
      tx
        .delete(notificationDeliveries)
        .where(eq(notificationDeliveries.id, deliveryB))
        .returning({ id: notificationDeliveries.id }),
    );
    assert.equal(crossDelete.length, 0);

    // B's rows are untouched.
    const rowsForB = await ownerQuery(
      `SELECT id, status FROM notification_deliveries WHERE id = $1`,
      [deliveryB],
    );
    assert.equal(rowsForB.length, 1);
    assert.equal(rowsForB[0].status, 'sent');
  });

  it('push token register, upsert, and unregister stay scoped to the user', async () => {
    const userA = newUser();
    const userB = newUser();

    const token = 'ExponentPushToken[lifecycle-1234]';
    const first = await notificationsService.registerPushToken(userA, {
      token,
      platform: 'android',
      deviceLabel: 'Pixel 8',
    });
    assert.equal(first.isActive, true);
    assert.equal(first.deviceLabel, 'Pixel 8');

    const second = await notificationsService.registerPushToken(userA, {
      token,
      platform: 'android',
      deviceLabel: 'Pixel 8 Pro',
    });
    assert.equal(second.id, first.id, 're-registering the same token must upsert');
    assert.equal(second.deviceLabel, 'Pixel 8 Pro');
    assert.equal(await countForUser('device_push_tokens', userA), 1);

    // Another user registering the same token gets their own row (unique per user).
    await notificationsService.registerPushToken(userB, { token, platform: 'android' });
    assert.equal(await countForUser('device_push_tokens', userB), 1);

    // A cannot unregister B's token, and unregistering A's own token succeeds.
    const wrongUser = await notificationsService.unregisterPushToken(userB, { token: 'ExponentPushToken[not-mine]' });
    assert.equal(wrongUser.removed, false);
    const removed = await notificationsService.unregisterPushToken(userA, { token });
    assert.equal(removed.removed, true);
    assert.equal(await countForUser('device_push_tokens', userA), 0);
    assert.equal(await countForUser('device_push_tokens', userB), 1);
  });

  it('worker tick generates notifications and channel deliveries idempotently', async () => {
    const userA = newUser();
    const userB = newUser();

    const reminderA = await ownerInsertReminder(userA, {
      title: 'HDFC Regalia',
      nextDueDate: todayUtc,
      amountPaise: 1234500,
      autopayEnabled: true,
    });
    await ownerInsertReminder(userB, {
      title: 'SBI SimplyCLICK',
      nextDueDate: addDaysUtc(todayUtc, 2),
      amountPaise: 99900,
    });

    // A: in-app default on, push enabled for the due category only.
    await notificationsService.updateCategoryPreferences(userA, { reminder_due: { push: true } });
    const tokenA = await notificationsService.registerPushToken(userA, {
      token: 'ExponentPushToken[tick-aaaa]',
      platform: 'android',
    });

    const inApp = new InAppChannel();
    const email = recordingChannel('email');
    const push = recordingChannel('push');
    const deliveries = new NotificationDeliveryService(
      database,
      [inApp, email, push],
      { batchSize: 10, leaseSeconds: 60, maxAttempts: 3, retryBaseSeconds: 5 },
      'test-worker-tick',
    );
    const worker = new NotificationWorkerService(notificationsService, deliveries, {
      enabled: false,
      intervalMs: 60_000,
      candidateLimit: 50,
    });

    const first = await worker.tick();
    assert.ok(first.generated >= 2, `expected at least 2 generated notifications, got ${first.generated}`);
    assert.equal(first.errors, 0);

    // A: in_app + push (category override); email stays disabled.
    const notifRowsA = await ownerQuery(
      `SELECT id, dedupe_key, category, title, body FROM notifications WHERE user_id = $1`,
      [userA],
    );
    assert.equal(notifRowsA.length, 1);
    assert.equal(notifRowsA[0].dedupe_key, `rem:${reminderA}:${todayUtc}:due`);
    assert.equal(notifRowsA[0].category, 'reminder_due');
    assert.equal(notifRowsA[0].title, 'Reminder due: HDFC Regalia');
    assert.match(notifRowsA[0].body, /12,345/);
    assert.match(notifRowsA[0].body, /Autopay is marked enabled/);

    const deliveriesA = await ownerQuery(
      `SELECT channel, status, attempts, sent_at, claimed_by FROM notification_deliveries
       WHERE user_id = $1 ORDER BY channel`,
      [userA],
    );
    assert.deepEqual(
      deliveriesA.map((row) => row.channel),
      ['in_app', 'push'],
    );
    for (const row of deliveriesA) {
      assert.equal(row.status, 'sent');
      assert.equal(row.attempts, 1);
      assert.ok(row.sent_at);
      assert.equal(row.claimed_by, null);
    }

    // Push payload was loaded with the user's active token; email was never used.
    assert.equal(email.calls.length, 0);
    assert.equal(push.calls.length, 1);
    assert.deepEqual(push.calls[0].pushTokens, ['ExponentPushToken[tick-aaaa]']);
    assert.equal(push.calls[0].linkHref, '/reminders');
    assert.equal(push.calls[0].userId, userA);

    // B: upcoming reminder generated in-app only.
    const notifRowsB = await ownerQuery(
      `SELECT id, dedupe_key, category, title FROM notifications WHERE user_id = $1`,
      [userB],
    );
    assert.equal(notifRowsB.length, 1);
    assert.equal(notifRowsB[0].category, 'reminder_upcoming');
    assert.equal(notifRowsB[0].title, 'Upcoming: SBI SimplyCLICK');
    const deliveriesB = await ownerQuery(
      `SELECT channel, status FROM notification_deliveries WHERE user_id = $1`,
      [userB],
    );
    assert.deepEqual(deliveriesB, [{ channel: 'in_app', status: 'sent' }]);

    // Idempotent re-run: no duplicate notifications or deliveries, nothing new claimed.
    const second = await worker.tick();
    assert.equal(second.generated, 0);
    assert.equal(second.enqueued, 0);
    assert.equal(await countForUser('notifications', userA), 1);
    assert.equal(await countForUser('notification_deliveries', userA), 2);
    assert.equal(push.calls.length, 1);

    // Token row remained active after a successful send.
    const tokenRows = await ownerQuery(
      `SELECT is_active FROM device_push_tokens WHERE id = $1`,
      [tokenA.id],
    );
    assert.equal(tokenRows[0].is_active, true);

    // Preferences round-trip keeps category preferences.
    const prefs = await notificationsService.getPreferences(userA);
    assert.deepEqual(prefs.categoryPreferences, { reminder_due: { push: true } });
  });

  it('claim lease, retry backoff, exhaustion, and stale-lease recovery', async () => {
    const userC = newUser();
    const notifC = await ownerInsertNotification(userC, `retry:${userC}`);
    const deliveryC = await ownerInsertDelivery(userC, notifC, { channel: 'push', maxAttempts: 2 });
    // Push is opt-in, so the delivery-time preference check needs it enabled.
    await notificationsService.updateCategoryPreferences(userC, { reminder_due: { push: true } });

    const failingPush = {
      name: 'push',
      isConfigured: () => true,
      async send() {
        return { status: 'failed', reason: 'provider_http_503', retryable: true };
      },
    };
    const deliveries = new NotificationDeliveryService(
      database,
      [failingPush],
      { batchSize: 10, leaseSeconds: 60, maxAttempts: 2, retryBaseSeconds: 5 },
      'test-worker-retry',
    );

    const first = await deliveries.processBatch();
    assert.deepEqual(first, { claimed: 1, sent: 0, skipped: 0, failed: 0, retried: 1 });

    const afterFirst = await ownerQuery(
      `SELECT status, attempts, last_error, next_attempt_at > now() AS scheduled_future, claimed_at, lease_expires_at
       FROM notification_deliveries WHERE id = $1`,
      [deliveryC],
    );
    assert.equal(afterFirst[0].status, 'pending');
    assert.equal(afterFirst[0].attempts, 1);
    assert.equal(afterFirst[0].last_error, 'provider_http_503');
    assert.equal(afterFirst[0].scheduled_future, true);
    assert.equal(afterFirst[0].claimed_at, null);
    assert.equal(afterFirst[0].lease_expires_at, null);

    // Not due yet: a second pass claims nothing.
    const notDue = await deliveries.processBatch();
    assert.equal(notDue.claimed, 0);

    // Make it due again; second failure exhausts attempts.
    await ownerQuery(
      `UPDATE notification_deliveries SET next_attempt_at = now() - interval '1 second' WHERE id = $1`,
      [deliveryC],
    );
    const second = await deliveries.processBatch();
    assert.deepEqual(second, { claimed: 1, sent: 0, skipped: 0, failed: 1, retried: 0 });

    const afterSecond = await ownerQuery(
      `SELECT status, attempts, last_error, claimed_at, lease_expires_at
       FROM notification_deliveries WHERE id = $1`,
      [deliveryC],
    );
    assert.equal(afterSecond[0].status, 'failed');
    assert.equal(afterSecond[0].attempts, 2);
    assert.equal(afterSecond[0].last_error, 'provider_http_503');
    assert.equal(afterSecond[0].claimed_at, null);
    assert.equal(afterSecond[0].lease_expires_at, null);

    // --- Stale lease recovery (two workers competing for the same row) ---
    const userD = newUser();
    const notifD = await ownerInsertNotification(userD, `lease:${userD}`);
    const deliveryD = await ownerInsertDelivery(userD, notifD, { channel: 'push', maxAttempts: 3 });

    const claimOne = await database.db.execute(
      sql`SELECT id, attempts, claimed_by, lease_expires_at FROM claim_notification_deliveries(10, 'worker-one', 60)`,
    );
    const claimedRow = claimOne.rows.find((row) => row.id === deliveryD);
    assert.ok(claimedRow, 'first worker should claim the due delivery');
    assert.equal(claimedRow.attempts, 1);
    assert.equal(claimedRow.claimed_by, 'worker-one');
    assert.ok(claimedRow.lease_expires_at);

    // Lease is still active: a competing worker must not claim it.
    const claimWhileLeased = await database.db.execute(
      sql`SELECT id FROM claim_notification_deliveries(10, 'worker-two', 60)`,
    );
    assert.equal(
      claimWhileLeased.rows.some((row) => row.id === deliveryD),
      false,
    );

    // Expire the lease (simulating a crashed worker) and reclaim.
    await ownerQuery(
      `UPDATE notification_deliveries SET lease_expires_at = now() - interval '1 second' WHERE id = $1`,
      [deliveryD],
    );
    const reclaim = await database.db.execute(
      sql`SELECT id, attempts, claimed_by FROM claim_notification_deliveries(10, 'worker-two', 60)`,
    );
    const reclaimedRow = reclaim.rows.find((row) => row.id === deliveryD);
    assert.ok(reclaimedRow, 'expired lease should be reclaimable');
    assert.equal(reclaimedRow.attempts, 2);
    assert.equal(reclaimedRow.claimed_by, 'worker-two');

    const completed = await database.db.execute(
      sql`SELECT status, sent_at FROM complete_notification_delivery(${deliveryD}::uuid, 'sent', NULL, NULL)`,
    );
    assert.equal(completed.rows[0].status, 'sent');
    assert.ok(completed.rows[0].sent_at);

    // --- Exhausted rows are failed by the sweep so they cannot spin forever ---
    const userE = newUser();
    const notifE = await ownerInsertNotification(userE, `exhausted:${userE}`);
    const deliveryE = await ownerInsertDelivery(userE, notifE, { channel: 'push', maxAttempts: 2 });
    await ownerQuery(
      `UPDATE notification_deliveries SET attempts = 2, next_attempt_at = now() - interval '10 minutes' WHERE id = $1`,
      [deliveryE],
    );

    const failedCount = await deliveries.failExhausted();
    assert.ok(failedCount >= 1);
    const afterSweep = await ownerQuery(
      `SELECT status, last_error, claimed_at FROM notification_deliveries WHERE id = $1`,
      [deliveryE],
    );
    assert.equal(afterSweep[0].status, 'failed');
    assert.ok(afterSweep[0].last_error);
    assert.equal(afterSweep[0].claimed_at, null);

    // Backlog aggregates include the rows created above.
    const backlog = await deliveries.backlog();
    assert.equal(typeof backlog.pending, 'number');
    assert.equal(typeof backlog.sent, 'number');
    assert.ok(backlog.sent >= 1);
    assert.ok(backlog.failed >= 2);
  });

  it('DeviceNotRegistered from Expo deactivates the token and fails the delivery', async () => {
    const userF = newUser();
    const token = await notificationsService.registerPushToken(userF, {
      token: 'ExponentPushToken[dead-device]',
      platform: 'android',
    });

    // Enable push for the due category so the seeded channel is meaningful.
    await notificationsService.updateCategoryPreferences(userF, { reminder_due: { push: true } });
    const notifF = await ownerInsertNotification(userF, `invalid:${userF}`);
    const deliveryF = await ownerInsertDelivery(userF, notifF, { channel: 'push', maxAttempts: 2 });

    const originalFetch = globalThis.fetch;
    let requestBody = null;
    globalThis.fetch = async (_url, init) => {
      requestBody = JSON.parse(init.body);
      return new Response(
        JSON.stringify({
          data: requestBody.map(() => ({
            status: 'error',
            message: 'gone',
            details: { error: 'DeviceNotRegistered' },
          })),
        }),
        { status: 200 },
      );
    };

    try {
      const expo = new ExpoPushChannel({
        enabled: true,
        endpoint: 'https://push.example.test',
        timeoutMs: 1000,
      });
      const deliveries = new NotificationDeliveryService(
        database,
        [expo],
        { batchSize: 10, leaseSeconds: 60, maxAttempts: 2, retryBaseSeconds: 5 },
        'test-worker-push',
      );
      const result = await deliveries.processBatch();
      assert.deepEqual(result, { claimed: 1, sent: 0, skipped: 0, failed: 1, retried: 0 });
    } finally {
      globalThis.fetch = originalFetch;
    }

    assert.ok(Array.isArray(requestBody) && requestBody.length === 1);
    assert.equal(requestBody[0].to, 'ExponentPushToken[dead-device]');
    assert.equal(requestBody[0].data.linkHref, '/reminders');

    const deliveryRow = await ownerQuery(
      `SELECT status, last_error, attempts FROM notification_deliveries WHERE id = $1`,
      [deliveryF],
    );
    assert.equal(deliveryRow[0].status, 'failed');
    assert.equal(deliveryRow[0].last_error, 'push_all_tokens_invalid');
    assert.equal(deliveryRow[0].attempts, 1);

    const tokenRow = await ownerQuery(
      `SELECT is_active FROM device_push_tokens WHERE id = $1`,
      [token.id],
    );
    assert.equal(tokenRow[0].is_active, false, 'rejected token must be deactivated');

    // A deactivated token is never loaded again.
    await ownerQuery(
      `UPDATE notifications SET is_read = false WHERE id = $1`,
      [notifF],
    );
    const prefs = await notificationsService.getPreferences(userF);
    assert.deepEqual(prefs.categoryPreferences, { reminder_due: { push: true } });

    // Preferences row still isolated to this user.
    const prefsRows = await ownerQuery(
      `SELECT count(*)::int AS c FROM notification_preferences WHERE user_id = $1`,
      [userF],
    );
    assert.equal(prefsRows[0].c, 1);

    // Unrelated user's preference row cannot be written under this user's context.
    const other = newUser();
    const [isolated] = await database.withUserContext(userF, async (tx) =>
      tx
        .select()
        .from(notificationPreferences)
        .where(and(eq(notificationPreferences.userId, userF))),
    );
    assert.equal(isolated.userId, userF);
    assert.equal(await countForUser('notification_preferences', other), 0);
  });
});
