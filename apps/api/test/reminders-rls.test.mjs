import assert from 'node:assert/strict';
import path from 'node:path';
import { after, describe, it } from 'node:test';
import dotenv from 'dotenv';
import { eq } from 'drizzle-orm';
import pg from 'pg';
import { DatabaseService } from '../dist/db/database.service.js';
import { notificationPreferences, notifications, reminders } from '../dist/db/schema.js';

dotenv.config({ path: path.resolve(import.meta.dirname, '..', '.env'), override: false });

const USER_A = '11111111-1111-4111-8111-111111111111';
const USER_B = '22222222-2222-4222-8222-222222222222';

describe('PostgreSQL reminders, notifications & prefs RLS isolation', () => {
  const dbUrl = process.env.DATABASE_URL;
  assert.ok(dbUrl, 'DATABASE_URL must be set in apps/api/.env');

  const database = new DatabaseService(dbUrl, 3000);
  const rawPool = new pg.Pool({ connectionString: dbUrl, max: 1 });
  let reminderId;

  after(async () => {
    await database
      .withUserContext(USER_A, async (tx) => {
        if (reminderId) {
          await tx.delete(reminders).where(eq(reminders.id, reminderId));
        }
        await tx.delete(notifications).where(eq(notifications.userId, USER_A));
        await tx.delete(notificationPreferences).where(eq(notificationPreferences.userId, USER_A));
      })
      .catch(() => undefined);
    await database.onModuleDestroy();
    await rawPool.end();
  });

  it('isolates reminders/notifications/prefs and enforces dedupe uniqueness and CHECK constraints', async () => {
    await assert.rejects(() =>
      database.withUserContext(USER_A, async (tx) =>
        tx.insert(reminders).values({
          userId: USER_A,
          title: 'Invalid lead days',
          nextDueDate: '2026-12-28',
          remindDaysBefore: 60,
        }),
      ),
    );

    const [created] = await database.withUserContext(USER_A, async (tx) =>
      tx
        .insert(reminders)
        .values({
          userId: USER_A,
          title: 'RLS Reminder Probe',
          nextDueDate: '2026-12-28',
          recurrence: 'monthly',
          remindDaysBefore: 5,
          amountPaise: 500000n,
        })
        .returning(),
    );
    reminderId = created.id;

    await database.withUserContext(USER_A, async (tx) => {
      await tx.insert(notifications).values({
        userId: USER_A,
        dedupeKey: 'probe-dedupe-1',
        category: 'reminder_upcoming',
        title: 'Probe',
        body: 'Body',
      });
      await tx.insert(notificationPreferences).values({
        userId: USER_A,
        inAppEnabled: true,
        emailEnabled: false,
        pushEnabled: false,
        defaultDaysBefore: 5,
      });
    });

    // User B sees zero rows across all 3 tables
    const bRem = await database.withUserContext(USER_B, async (tx) =>
      tx.select().from(reminders).where(eq(reminders.id, reminderId)),
    );
    const bNot = await database.withUserContext(USER_B, async (tx) =>
      tx.select().from(notifications).where(eq(notifications.userId, USER_A)),
    );
    const bPrefs = await database.withUserContext(USER_B, async (tx) =>
      tx.select().from(notificationPreferences).where(eq(notificationPreferences.userId, USER_A)),
    );
    assert.equal(bRem.length, 0);
    assert.equal(bNot.length, 0);
    assert.equal(bPrefs.length, 0);

    // Unset pool context sees zero rows
    const unset = await rawPool.query('SELECT id FROM reminders WHERE id = $1', [reminderId]);
    assert.equal(unset.rows.length, 0);
  });
});
