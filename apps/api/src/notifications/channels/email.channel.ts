import type { ChannelOutcome, DeliveryTarget, NotificationChannel } from './channel.interface.js';
import { sanitizeChannelReason } from './channel.interface.js';

export interface EmailChannelConfig {
  enabled: boolean;
  providerUrl?: string;
  apiKey?: string;
  from?: string;
  /** Founder-approved test recipient. Production recipient sourcing is a Phase 5.4 decision. */
  testRecipient?: string;
  timeoutMs: number;
}

const GENERIC_SUBJECT: Record<string, string> = {
  reminder_due: 'A CreditCompass reminder is due',
  reminder_upcoming: 'An upcoming CreditCompass reminder',
  system: 'CreditCompass update',
};

/**
 * Sends a deliberately generic email: no amounts, balances, account names, or
 * other financial detail ever leave the app in an email body.
 */
export class EmailChannel implements NotificationChannel {
  readonly name = 'email' as const;

  constructor(private readonly config: EmailChannelConfig) {}

  isConfigured(): boolean {
    return this.config.enabled && Boolean(this.config.providerUrl) && Boolean(this.config.from);
  }

  async send(target: DeliveryTarget): Promise<ChannelOutcome> {
    if (!this.isConfigured()) {
      return { status: 'skipped', reason: 'email_not_configured', retryable: false };
    }
    const recipient = this.config.testRecipient;
    if (!recipient) {
      return { status: 'skipped', reason: 'no_recipient', retryable: false };
    }

    const subject = GENERIC_SUBJECT[target.category] ?? 'CreditCompass notification';
    const text = [
      subject,
      '',
      'Open CreditCompass to view the details of this notification.',
      'This email intentionally omits account and balance information.',
    ].join('\n');

    let response: Response;
    try {
      response = await fetch(this.config.providerUrl as string, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          ...(this.config.apiKey ? { Authorization: `Bearer ${this.config.apiKey}` } : {}),
        },
        body: JSON.stringify({
          from: this.config.from,
          to: [recipient],
          subject,
          text,
        }),
        signal: AbortSignal.timeout(this.config.timeoutMs),
      });
    } catch (err) {
      const name = err instanceof Error ? err.name : 'Error';
      const reason = name === 'TimeoutError' || name === 'AbortError' ? 'email_timeout' : 'email_network_error';
      return { status: 'failed', reason, retryable: true };
    }

    if (response.ok) return { status: 'sent' };

    const retryable = response.status === 429 || response.status >= 500;
    return {
      status: 'failed',
      reason: sanitizeChannelReason(`email_http_${response.status}`),
      retryable,
    };
  }
}
