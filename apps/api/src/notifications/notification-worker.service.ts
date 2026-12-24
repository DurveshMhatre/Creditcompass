import { Injectable, type OnModuleDestroy, type OnModuleInit } from '@nestjs/common';
import type { MetricsService } from '../common/metrics.service.js';
import { NotificationDeliveryService } from './delivery.service.js';
import { NotificationsService } from './notifications.service.js';

export interface WorkerConfig {
  enabled: boolean;
  intervalMs: number;
  candidateLimit: number;
}

/**
 * Periodic notification worker: fail exhausted retries, generate due reminder
 * notifications (per-user under RLS), then claim and dispatch the outbox.
 * Logs and metrics contain aggregate counts only, never content or identities.
 */
@Injectable()
export class NotificationWorkerService implements OnModuleInit, OnModuleDestroy {
  private timer: NodeJS.Timeout | undefined;
  private running = false;

  constructor(
    private readonly notifications: NotificationsService,
    private readonly deliveries: NotificationDeliveryService,
    private readonly config: WorkerConfig,
    private readonly metrics?: MetricsService,
  ) {}

  onModuleInit(): void {
    this.metrics?.setNotificationWorkerEnabled(this.config.enabled);
    if (!this.config.enabled) return;
    this.timer = setInterval(() => {
      void this.tick();
    }, this.config.intervalMs);
    this.timer.unref?.();
    void this.tick();
  }

  onModuleDestroy(): void {
    if (this.timer) clearInterval(this.timer);
    this.timer = undefined;
    this.metrics?.setNotificationWorkerEnabled(false);
  }

  /** Runs one worker pass. Safe to call concurrently — overlapping ticks are skipped. */
  async tick(): Promise<{ generated: number; enqueued: number; errors: number; sent: number; failed: number }> {
    const summary = { generated: 0, enqueued: 0, errors: 0, sent: 0, failed: 0 };
    if (this.running) return summary;
    this.running = true;

    try {
      await this.deliveries.failExhausted();

      const candidates = await this.notifications.listDueCandidates(this.config.candidateLimit);
      for (const candidate of candidates) {
        try {
          const result = await this.notifications.generateAndEnqueueForCandidate(candidate);
          if (result.created) summary.generated += 1;
          summary.enqueued += result.enqueued;
        } catch {
          summary.errors += 1;
        }
      }

      const batch = await this.deliveries.processBatch();
      summary.sent = batch.sent;
      summary.failed = batch.failed;

      if (this.metrics) {
        let backlog: Awaited<ReturnType<NotificationDeliveryService['backlog']>> | null = null;
        try {
          backlog = await this.deliveries.backlog();
        } catch {
          summary.errors += 1;
        }
        this.metrics.recordNotificationTick({ counts: summary, backlog });
      }

      if (summary.generated || summary.enqueued || batch.claimed || summary.errors) {
        console.log(
          `[notifications] worker tick generated=${summary.generated} enqueued=${summary.enqueued} claimed=${batch.claimed} sent=${batch.sent} skipped=${batch.skipped} retried=${batch.retried} failed=${batch.failed} errors=${summary.errors}`,
        );
      }
    } catch {
      summary.errors += 1;
      this.metrics?.recordNotificationFailure();
      // Do not log provider/driver messages: they may contain identifiers or payload fragments.
      console.error('[notifications] worker tick failed');
    } finally {
      this.running = false;
    }

    return summary;
  }
}
