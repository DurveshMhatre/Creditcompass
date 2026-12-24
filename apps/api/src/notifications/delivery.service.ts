import { and, eq, sql } from 'drizzle-orm';
import type { DatabaseService } from '../db/database.service.js';
import { devicePushTokens, notificationPreferences, notifications } from '../db/schema.js';
import type { DeliveryTarget, NotificationChannel } from './channels/channel.interface.js';
import { isChannelEnabledForCategory, retryDelaySeconds } from './notification-preferences.js';

export interface DeliveryRuntimeConfig {
  batchSize: number;
  leaseSeconds: number;
  maxAttempts: number;
  retryBaseSeconds: number;
}

export interface ClaimedDeliveryRow {
  id: string;
  user_id: string;
  notification_id: string;
  channel: string;
  attempts: number;
  max_attempts: number;
}

export interface BatchResult {
  claimed: number;
  sent: number;
  skipped: number;
  failed: number;
  retried: number;
}

/**
 * Claims and dispatches outbox rows. Cross-user reads happen only through the
 * claim function; notification content, preferences, and tokens are loaded
 * inside a per-user RLS transaction.
 */
export class NotificationDeliveryService {
  private readonly workerId: string;

  constructor(
    private readonly database: DatabaseService,
    private readonly channels: NotificationChannel[],
    private readonly runtime: DeliveryRuntimeConfig,
    workerId = `worker-${process.pid}`,
  ) {
    this.workerId = workerId.slice(0, 80);
  }

  private channelFor(name: string): NotificationChannel | undefined {
    return this.channels.find((channel) => channel.name === name);
  }

  async processBatch(): Promise<BatchResult> {
    const claimed = await this.claim();
    const result: BatchResult = { claimed: claimed.length, sent: 0, skipped: 0, failed: 0, retried: 0 };

    for (const row of claimed) {
      const outcome = await this.deliver(row);
      if (outcome === 'sent') result.sent += 1;
      else if (outcome === 'skipped') result.skipped += 1;
      else if (outcome === 'failed') result.failed += 1;
      else if (outcome === 'retried') result.retried += 1;
    }
    return result;
  }

  private async claim(): Promise<ClaimedDeliveryRow[]> {
    const result = await this.database.db.execute(
      sql`SELECT * FROM claim_notification_deliveries(${this.runtime.batchSize}, ${this.workerId}, ${this.runtime.leaseSeconds})`,
    );
    const rows = (result as unknown as { rows?: Array<Record<string, unknown>> }).rows ?? [];
    return rows.map((row) => ({
      id: String(row.id),
      user_id: String(row.user_id),
      notification_id: String(row.notification_id),
      channel: String(row.channel),
      attempts: Number(row.attempts),
      max_attempts: Number(row.max_attempts),
    }));
  }

  private async complete(
    id: string,
    status: 'pending' | 'sent' | 'failed' | 'skipped',
    reason?: string,
    retryAfterSeconds?: number,
  ): Promise<void> {
    await this.database.db.execute(
      sql`SELECT * FROM complete_notification_delivery(${id}::uuid, ${status}, ${reason ?? null}, ${retryAfterSeconds ?? null})`,
    );
  }

  private async deactivateTokens(userId: string, tokens: string[]): Promise<void> {
    if (tokens.length === 0) return;
    await this.database.withUserContext(userId, async (tx) => {
      for (const token of tokens) {
        await tx
          .update(devicePushTokens)
          .set({ isActive: false, updatedAt: new Date() })
          .where(and(eq(devicePushTokens.userId, userId), eq(devicePushTokens.token, token)));
      }
    });
  }

  private async deliver(
    row: ClaimedDeliveryRow,
  ): Promise<'sent' | 'skipped' | 'failed' | 'retried'> {
    const channel = this.channelFor(row.channel);
    if (!channel) {
      await this.complete(row.id, 'skipped', 'unknown_channel');
      return 'skipped';
    }

    type Plan =
      | { kind: 'sent' | 'skipped' | 'failed' | 'retried'; status: 'sent' | 'skipped' | 'failed' | 'pending'; reason?: string; retryAfter?: number };

    const plan = await this.database.withUserContext<Plan>(row.user_id, async (tx) => {
      const [notification] = await tx
        .select()
        .from(notifications)
        .where(eq(notifications.id, row.notification_id))
        .limit(1);

      if (!notification) {
        return { kind: 'skipped', status: 'skipped', reason: 'notification_missing' };
      }

      const [prefs] = await tx
        .select()
        .from(notificationPreferences)
        .where(eq(notificationPreferences.userId, row.user_id))
        .limit(1);

      const enabled = isChannelEnabledForCategory(
        prefs ?? null,
        notification.category,
        channel.name,
      );
      if (!enabled) {
        return { kind: 'skipped', status: 'skipped', reason: 'channel_disabled' };
      }

      let pushTokens: string[] = [];
      if (channel.name === 'push') {
        const tokenRows = await tx
          .select({ token: devicePushTokens.token })
          .from(devicePushTokens)
          .where(and(eq(devicePushTokens.userId, row.user_id), eq(devicePushTokens.isActive, true)));
        pushTokens = tokenRows.map((r) => r.token);
      }

      const target: DeliveryTarget = {
        userId: row.user_id,
        notificationId: notification.id,
        category: notification.category,
        title: notification.title,
        body: notification.body,
        linkHref: notification.linkHref,
        pushTokens,
      };

      const channelOutcome = await channel.send(target);

      if (channelOutcome.invalidTokens?.length) {
        for (const token of channelOutcome.invalidTokens) {
          await tx
            .update(devicePushTokens)
            .set({ isActive: false, updatedAt: new Date() })
            .where(and(eq(devicePushTokens.userId, row.user_id), eq(devicePushTokens.token, token)));
        }
      }

      if (channelOutcome.status === 'sent') {
        return { kind: 'sent', status: 'sent' };
      }
      if (channelOutcome.status === 'skipped') {
        return { kind: 'skipped', status: 'skipped', reason: channelOutcome.reason };
      }

      const canRetry = channelOutcome.retryable !== false && row.attempts < row.max_attempts;
      if (canRetry) {
        return {
          kind: 'retried',
          status: 'pending',
          reason: channelOutcome.reason,
          retryAfter: retryDelaySeconds(row.attempts, this.runtime.retryBaseSeconds),
        };
      }
      return { kind: 'failed', status: 'failed', reason: channelOutcome.reason };
    });

    await this.complete(row.id, plan.status, plan.reason, plan.retryAfter);
    return plan.kind;
  }

  /** Marks exhausted rows failed, then returns aggregate counts. */
  async failExhausted(): Promise<number> {
    const result = await this.database.db.execute(
      sql`SELECT fail_exhausted_notification_deliveries() AS affected`,
    );
    const rows = (result as unknown as { rows?: Array<{ affected?: number }> }).rows ?? [];
    return Number(rows[0]?.affected ?? 0);
  }

  async backlog(): Promise<{ pending: number; claimed: number; failed: number; sent: number }> {
    const result = await this.database.db.execute(sql`SELECT * FROM notification_delivery_backlog()`);
    const rows = (result as unknown as { rows?: Array<Record<string, unknown>> }).rows ?? [];
    const row = rows[0] ?? {};
    return {
      pending: Number(row.pending ?? 0),
      claimed: Number(row.claimed ?? 0),
      failed: Number(row.failed ?? 0),
      sent: Number(row.sent ?? 0),
    };
  }
}
