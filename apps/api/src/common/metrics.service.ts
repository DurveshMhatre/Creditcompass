import { Injectable } from '@nestjs/common';

export type ClientErrorSource = 'web' | 'mobile';
export type ClientErrorCode = 'route_boundary' | 'global_boundary' | 'runtime' | 'unhandled_rejection';

export interface NotificationBacklogCounts {
  pending: number;
  claimed: number;
  failed: number;
  sent: number;
}

export interface NotificationTickCounts {
  generated: number;
  enqueued: number;
  errors: number;
  sent: number;
  failed: number;
}

const CLIENT_ERROR_CODES: readonly ClientErrorCode[] = [
  'route_boundary',
  'global_boundary',
  'runtime',
  'unhandled_rejection',
];

/** Process-local, bounded-cardinality counters. No event payloads or identities are retained. */
@Injectable()
export class MetricsService {
  private aiTotal = 0;
  private aiSuccess = 0;
  private aiFailure = 0;
  private aiFallback = 0;
  private aiLatencyTotalMs = 0;
  private aiLatencyMaxMs = 0;

  private notificationWorkerEnabled = false;
  private notificationTicks = 0;
  private notificationTickErrors = 0;
  private notificationHeartbeatAt: string | null = null;
  private notificationHeartbeatStatus: 'ok' | 'degraded' | 'disabled' = 'disabled';
  private notificationBacklog: NotificationBacklogCounts | null = null;
  private notificationBacklogObservedAt: string | null = null;

  private readonly clientErrorCounts: Record<ClientErrorSource, Record<ClientErrorCode, number>> = {
    web: { route_boundary: 0, global_boundary: 0, runtime: 0, unhandled_rejection: 0 },
    mobile: { route_boundary: 0, global_boundary: 0, runtime: 0, unhandled_rejection: 0 },
  };

  constructor(private readonly clientErrorReportingEnabled = false) {}

  recordAiOutcome(input: { success: boolean; fallbackUsed: boolean; latencyMs: number }): void {
    const latencyMs = Number.isFinite(input.latencyMs) ? Math.max(0, Math.round(input.latencyMs)) : 0;
    this.aiTotal += 1;
    this.aiLatencyTotalMs += latencyMs;
    this.aiLatencyMaxMs = Math.max(this.aiLatencyMaxMs, latencyMs);
    if (input.success) this.aiSuccess += 1;
    else this.aiFailure += 1;
    if (input.success && input.fallbackUsed) this.aiFallback += 1;
  }

  setNotificationWorkerEnabled(enabled: boolean): void {
    this.notificationWorkerEnabled = enabled;
    if (!enabled) this.notificationHeartbeatStatus = 'disabled';
  }

  recordNotificationTick(input: {
    counts: NotificationTickCounts;
    backlog: NotificationBacklogCounts | null;
    completedAt?: Date;
  }): void {
    const at = input.completedAt ?? new Date();
    this.notificationTicks += 1;
    if (input.counts.errors > 0) this.notificationTickErrors += 1;
    this.notificationHeartbeatAt = at.toISOString();
    this.notificationHeartbeatStatus = input.counts.errors > 0 ? 'degraded' : 'ok';
    if (input.backlog) {
      this.notificationBacklog = { ...input.backlog };
      this.notificationBacklogObservedAt = at.toISOString();
    }
  }

  recordNotificationFailure(at = new Date()): void {
    this.notificationTicks += 1;
    this.notificationTickErrors += 1;
    this.notificationHeartbeatAt = at.toISOString();
    this.notificationHeartbeatStatus = 'degraded';
  }

  recordClientError(source: ClientErrorSource, code: ClientErrorCode): boolean {
    if (!this.clientErrorReportingEnabled || !CLIENT_ERROR_CODES.includes(code)) return false;
    this.clientErrorCounts[source][code] += 1;
    return true;
  }

  snapshot() {
    return {
      ai: {
        total: this.aiTotal,
        success: this.aiSuccess,
        failure: this.aiFailure,
        fallback: this.aiFallback,
        averageLatencyMs: this.aiTotal === 0 ? 0 : Math.round(this.aiLatencyTotalMs / this.aiTotal),
        maxLatencyMs: this.aiLatencyMaxMs,
      },
      notifications: {
        worker: {
          enabled: this.notificationWorkerEnabled,
          heartbeatAt: this.notificationHeartbeatAt,
          heartbeatStatus: this.notificationHeartbeatStatus,
          ticks: this.notificationTicks,
          tickErrors: this.notificationTickErrors,
        },
        backlog: this.notificationBacklog ? { ...this.notificationBacklog } : null,
        backlogObservedAt: this.notificationBacklogObservedAt,
      },
      clientErrors: {
        enabled: this.clientErrorReportingEnabled,
        web: { ...this.clientErrorCounts.web },
        mobile: { ...this.clientErrorCounts.mobile },
      },
    };
  }
}
