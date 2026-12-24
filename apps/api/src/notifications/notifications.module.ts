import type { Provider } from '@nestjs/common';
import type { AppEnv } from '../config/env.js';
import { DatabaseService } from '../db/database.service.js';
import { EmailChannel } from './channels/email.channel.js';
import { ExpoPushChannel } from './channels/expo-push.channel.js';
import { InAppChannel } from './channels/in-app.channel.js';
import { NotificationDeliveryService } from './delivery.service.js';
import { NotificationWorkerService } from './notification-worker.service.js';
import { NotificationDeliveryController } from './notifications.controller.js';
import { NotificationsService } from './notifications.service.js';

/**
 * Phase 5.2 notification composition.
 *
 * Providers live in the root module (matching the existing AI module pattern)
 * because they need the single shared `DatabaseService` connection pool. This
 * module file owns the wiring so `app.module.ts` stays declarative.
 */
export const NOTIFICATION_CONTROLLERS = [NotificationDeliveryController] as const;

export function notificationProviders(env: AppEnv): Provider[] {
  return [
    {
      provide: NotificationsService,
      inject: [DatabaseService],
      useFactory: (database: DatabaseService) =>
        new NotificationsService(database, env.NOTIFICATION_MAX_ATTEMPTS),
    },
    {
      provide: NotificationDeliveryService,
      inject: [DatabaseService],
      useFactory: (database: DatabaseService) =>
        new NotificationDeliveryService(
          database,
          [
            new InAppChannel(),
            new EmailChannel({
              enabled: env.NOTIFICATION_EMAIL_ENABLED,
              providerUrl: env.NOTIFICATION_EMAIL_PROVIDER_URL,
              apiKey: env.NOTIFICATION_EMAIL_API_KEY,
              from: env.NOTIFICATION_EMAIL_FROM,
              testRecipient: env.NOTIFICATION_EMAIL_TEST_RECIPIENT,
              timeoutMs: env.NOTIFICATION_DELIVERY_TIMEOUT_MS,
            }),
            new ExpoPushChannel({
              enabled: env.NOTIFICATION_PUSH_ENABLED,
              endpoint: env.NOTIFICATION_EXPO_PUSH_URL,
              timeoutMs: env.NOTIFICATION_DELIVERY_TIMEOUT_MS,
            }),
          ],
          {
            batchSize: env.NOTIFICATION_WORKER_BATCH_SIZE,
            leaseSeconds: env.NOTIFICATION_WORKER_LEASE_SECONDS,
            maxAttempts: env.NOTIFICATION_MAX_ATTEMPTS,
            retryBaseSeconds: env.NOTIFICATION_RETRY_BASE_SECONDS,
          },
        ),
    },
    {
      provide: NotificationWorkerService,
      inject: [NotificationsService, NotificationDeliveryService],
      useFactory: (
        notifications: NotificationsService,
        deliveries: NotificationDeliveryService,
      ) =>
        new NotificationWorkerService(notifications, deliveries, {
          enabled: env.NOTIFICATION_WORKER_ENABLED,
          intervalMs: env.NOTIFICATION_WORKER_INTERVAL_MS,
          candidateLimit: env.NOTIFICATION_WORKER_BATCH_SIZE,
        }),
    },
  ];
}
