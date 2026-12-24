import type { ChannelOutcome, DeliveryTarget, NotificationChannel } from './channel.interface.js';

/**
 * In-app notifications are already persisted in the `notifications` table before
 * delivery rows are enqueued, so this channel only records the audit outcome.
 */
export class InAppChannel implements NotificationChannel {
  readonly name = 'in_app' as const;

  isConfigured(): boolean {
    return true;
  }

  async send(_target: DeliveryTarget): Promise<ChannelOutcome> {
    return { status: 'sent' };
  }
}
