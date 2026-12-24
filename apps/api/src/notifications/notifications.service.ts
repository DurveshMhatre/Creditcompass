import { and, desc, eq, sql } from 'drizzle-orm';
import type { NodePgDatabase } from 'drizzle-orm/node-postgres';
import {
  NotificationDtoSchema,
  type NotificationCategoryPreferences,
  type NotificationDeliveryDto,
  type NotificationDto,
  type NotificationPreferencesDto,
  type RegisterPushTokenInput,
  type UnregisterPushTokenInput,
  type DevicePushTokenDto,
} from '@creditcompass/contracts';
import { createMoneyPaise, formatINR } from '@creditcompass/domain';
import type { DatabaseService } from '../db/database.service.js';
import * as schema from '../db/schema.js';
import {
  devicePushTokens,
  notificationDeliveries,
  notificationPreferences,
  notifications,
  type NotificationPreferencesRow,
  type NotificationRow,
} from '../db/schema.js';
import { isChannelEnabledForCategory, serializePreferences } from './notification-preferences.js';

type Tx = NodePgDatabase<typeof schema>;

export interface DueReminderCandidate {
  userId: string;
  reminderId: string;
  title: string;
  nextDueDate: string;
  amountPaise: bigint | null;
  autopayEnabled: boolean;
  remindDaysBefore: number;
  daysAway: number;
  isDue: boolean;
}

const DELIVERY_CHANNELS = ['in_app', 'email', 'push'] as const;

function isoDateDaysAway(fromIso: string, toIso: string): number {
  const a = Date.parse(`${fromIso}T00:00:00Z`);
  const b = Date.parse(`${toIso}T00:00:00Z`);
  return Math.round((b - a) / 86_400_000);
}

export function todayIsoDate(now = new Date()): string {
  return now.toISOString().slice(0, 10);
}

/**
 * Notification generation, delivery enqueueing, push-token lifecycle, and
 * preference reads. Generation is idempotent through notifications.dedupe_key
 * and deliveries through UNIQUE(notification_id, channel).
 */
export class NotificationsService {
  constructor(
    private readonly database: DatabaseService,
    private readonly maxAttempts = 3,
  ) {}

  serializeNotification(row: NotificationRow): NotificationDto {
    return NotificationDtoSchema.parse({
      id: row.id,
      category: row.category,
      title: row.title,
      body: row.body,
      linkHref: row.linkHref,
      isRead: row.isRead,
      createdAt: row.createdAt.toISOString(),
    });
  }

  /** Bounded cross-user read via a SECURITY DEFINER function; writes stay per-user. */
  async listDueCandidates(limit = 100): Promise<DueReminderCandidate[]> {
    const result = await this.database.db.execute(
      sql`SELECT * FROM list_due_reminder_candidates(${limit})`,
    );
    const rows = (result as unknown as { rows?: Array<Record<string, unknown>> }).rows ?? [];
    return rows.map((row) => ({
      userId: String(row.user_id),
      reminderId: String(row.reminder_id),
      title: String(row.title),
      nextDueDate: String(row.next_due_date),
      amountPaise: row.amount_paise === null || row.amount_paise === undefined ? null : BigInt(row.amount_paise as string),
      autopayEnabled: Boolean(row.autopay_enabled),
      remindDaysBefore: Number(row.remind_days_before),
      daysAway: Number(row.days_away),
      isDue: Boolean(row.is_due),
    }));
  }

  async getPreferences(userId: string): Promise<NotificationPreferencesDto> {
    const [row] = await this.database.withUserContext(userId, async (tx) =>
      tx.select().from(notificationPreferences).where(eq(notificationPreferences.userId, userId)).limit(1),
    );
    return serializePreferences(row ?? null);
  }

  async updateCategoryPreferences(
    userId: string,
    categoryPreferences: NotificationCategoryPreferences,
  ): Promise<NotificationPreferencesDto> {
    const now = new Date();
    const [saved] = await this.database.withUserContext(userId, async (tx) =>
      tx
        .insert(notificationPreferences)
        .values({ userId, categoryPreferences, updatedAt: now })
        .onConflictDoUpdate({
          target: notificationPreferences.userId,
          set: { categoryPreferences, updatedAt: now },
        })
        .returning(),
    );
    return serializePreferences(saved ?? null);
  }

  async listDeliveries(userId: string, limit = 20): Promise<NotificationDeliveryDto[]> {
    const rows = await this.database.withUserContext(userId, async (tx) =>
      tx
        .select()
        .from(notificationDeliveries)
        .where(eq(notificationDeliveries.userId, userId))
        .orderBy(desc(notificationDeliveries.createdAt))
        .limit(Math.min(Math.max(limit, 1), 50)),
    );
    return rows.map((row) => ({
      id: row.id,
      channel: row.channel as NotificationDeliveryDto['channel'],
      status: row.status as NotificationDeliveryDto['status'],
      attempts: row.attempts,
      maxAttempts: row.maxAttempts,
      lastError: row.lastError,
      nextAttemptAt: row.nextAttemptAt.toISOString(),
      sentAt: row.sentAt ? row.sentAt.toISOString() : null,
      createdAt: row.createdAt.toISOString(),
    }));
  }

  async registerPushToken(userId: string, input: RegisterPushTokenInput): Promise<DevicePushTokenDto> {
    const now = new Date();
    const [saved] = await this.database.withUserContext(userId, async (tx) =>
      tx
        .insert(devicePushTokens)
        .values({
          userId,
          platform: input.platform,
          token: input.token,
          deviceLabel: input.deviceLabel ?? null,
          isActive: true,
          lastSeenAt: now,
          updatedAt: now,
        })
        .onConflictDoUpdate({
          target: [devicePushTokens.userId, devicePushTokens.token],
          set: {
            platform: input.platform,
            deviceLabel: input.deviceLabel ?? null,
            isActive: true,
            lastSeenAt: now,
            updatedAt: now,
          },
        })
        .returning(),
    );
    return {
      id: saved.id,
      platform: saved.platform as DevicePushTokenDto['platform'],
      deviceLabel: saved.deviceLabel,
      isActive: saved.isActive,
      lastSeenAt: saved.lastSeenAt.toISOString(),
      createdAt: saved.createdAt.toISOString(),
    };
  }

  async unregisterPushToken(userId: string, input: UnregisterPushTokenInput): Promise<{ removed: boolean }> {
    const removed = await this.database.withUserContext(userId, async (tx) =>
      tx
        .delete(devicePushTokens)
        .where(and(eq(devicePushTokens.userId, userId), eq(devicePushTokens.token, input.token)))
        .returning({ id: devicePushTokens.id }),
    );
    return { removed: removed.length > 0 };
  }

  /**
   * Generates the reminder notification if absent and enqueues any missing
   * channel deliveries. Returns whether a notification row was created.
   */
  async generateAndEnqueueForCandidate(
    candidate: DueReminderCandidate,
    today = todayIsoDate(),
  ): Promise<{ created: boolean; enqueued: number }> {
    const daysAway = isoDateDaysAway(today, candidate.nextDueDate);
    const isDueOrPast = daysAway <= 0;
    const dedupeKey = `rem:${candidate.reminderId}:${candidate.nextDueDate}:${isDueOrPast ? 'due' : 'upcoming'}`;
    const amountPart =
      candidate.amountPaise !== null ? ` · ${formatINR(createMoneyPaise(candidate.amountPaise))}` : '';
    const title = isDueOrPast ? `Reminder due: ${candidate.title}` : `Upcoming: ${candidate.title}`;
    const body = isDueOrPast
      ? `Due date ${candidate.nextDueDate}${amountPart}.${candidate.autopayEnabled ? ' Autopay is marked enabled.' : ''}`
      : `Scheduled in ${daysAway} day${daysAway === 1 ? '' : 's'} (${candidate.nextDueDate})${amountPart}.`;
    const category = isDueOrPast ? 'reminder_due' : 'reminder_upcoming';

    return this.database.withUserContext(candidate.userId, async (tx) => {
      const [prefs] = await tx
        .select()
        .from(notificationPreferences)
        .where(eq(notificationPreferences.userId, candidate.userId))
        .limit(1);

      // Mirrors the existing lazy path: no in-app generation when disabled.
      if (prefs && !prefs.inAppEnabled) return { created: false, enqueued: 0 };

      const [inserted] = await tx
        .insert(notifications)
        .values({
          userId: candidate.userId,
          dedupeKey,
          category,
          title,
          body,
          linkHref: '/reminders',
          isRead: false,
        })
        .onConflictDoNothing()
        .returning();

      let notification = inserted;
      if (!notification) {
        const [existing] = await tx
          .select()
          .from(notifications)
          .where(and(eq(notifications.userId, candidate.userId), eq(notifications.dedupeKey, dedupeKey)))
          .limit(1);
        notification = existing;
      }
      if (!notification) return { created: false, enqueued: 0 };

      const enqueued = await this.enqueueDeliveries(tx, notification, prefs ?? null);
      return { created: Boolean(inserted), enqueued };
    });
  }

  async enqueueDeliveries(
    tx: Tx,
    notification: NotificationRow,
    prefs: NotificationPreferencesRow | null,
  ): Promise<number> {
    const channels = DELIVERY_CHANNELS.filter((channel) =>
      isChannelEnabledForCategory(prefs, notification.category, channel),
    );
    if (channels.length === 0) return 0;

    const inserted = await tx
      .insert(notificationDeliveries)
      .values(
        channels.map((channel) => ({
          userId: notification.userId,
          notificationId: notification.id,
          channel,
          maxAttempts: this.maxAttempts,
        })),
      )
      .onConflictDoNothing()
      .returning({ id: notificationDeliveries.id });

    return inserted.length;
  }
}
