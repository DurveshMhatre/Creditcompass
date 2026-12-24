import type { ChannelOutcome, DeliveryTarget, NotificationChannel } from './channel.interface.js';
import { sanitizeChannelReason } from './channel.interface.js';

export interface ExpoPushChannelConfig {
  enabled: boolean;
  endpoint: string;
  timeoutMs: number;
}

const PUSH_TITLE: Record<string, string> = {
  reminder_due: 'CreditCompass reminder due',
  reminder_upcoming: 'Upcoming CreditCompass reminder',
  system: 'CreditCompass update',
};

interface ExpoTicket {
  status?: string;
  message?: string;
  details?: { error?: string };
}

/**
 * Expo push adapter. Payloads stay generic: no amounts, balances, or account
 * names. Tokens that Expo reports as unregistered are returned for deactivation.
 */
export class ExpoPushChannel implements NotificationChannel {
  readonly name = 'push' as const;

  constructor(private readonly config: ExpoPushChannelConfig) {}

  isConfigured(): boolean {
    return this.config.enabled && Boolean(this.config.endpoint);
  }

  async send(target: DeliveryTarget): Promise<ChannelOutcome> {
    if (!this.isConfigured()) {
      return { status: 'skipped', reason: 'push_not_configured', retryable: false };
    }
    const tokens = (target.pushTokens ?? []).filter((t) => typeof t === 'string' && t.length >= 8);
    if (tokens.length === 0) {
      return { status: 'skipped', reason: 'no_push_tokens', retryable: false };
    }

    const title = PUSH_TITLE[target.category] ?? 'CreditCompass';
    const body = 'Open CreditCompass to view details.';
    const messages = tokens.map((to) => ({
      to,
      title,
      body,
      sound: 'default' as const,
      data: { linkHref: target.linkHref ?? '/notifications', notificationId: target.notificationId },
    }));

    let response: Response;
    try {
      response = await fetch(this.config.endpoint, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
        body: JSON.stringify(messages),
        signal: AbortSignal.timeout(this.config.timeoutMs),
      });
    } catch (err) {
      const name = err instanceof Error ? err.name : 'Error';
      const reason = name === 'TimeoutError' || name === 'AbortError' ? 'push_timeout' : 'push_network_error';
      return { status: 'failed', reason, retryable: true };
    }

    if (!response.ok) {
      const retryable = response.status === 429 || response.status >= 500;
      return {
        status: 'failed',
        reason: sanitizeChannelReason(`push_http_${response.status}`),
        retryable,
      };
    }

    let payload: { data?: ExpoTicket[] } = {};
    try {
      payload = (await response.json()) as { data?: ExpoTicket[] };
    } catch {
      return { status: 'failed', reason: 'push_invalid_response', retryable: true };
    }

    const tickets = Array.isArray(payload.data) ? payload.data : [];
    const invalidTokens: string[] = [];
    let delivered = 0;

    tickets.forEach((ticket, index) => {
      if (ticket?.status === 'ok') {
        delivered += 1;
        return;
      }
      if (ticket?.details?.error === 'DeviceNotRegistered') {
        const token = tokens[index];
        if (token) invalidTokens.push(token);
      }
    });

    if (delivered > 0) {
      return { status: 'sent', invalidTokens: invalidTokens.length ? invalidTokens : undefined };
    }
    if (invalidTokens.length === tokens.length) {
      return { status: 'failed', reason: 'push_all_tokens_invalid', invalidTokens, retryable: false };
    }
    return { status: 'failed', reason: 'push_ticket_error', invalidTokens: invalidTokens.length ? invalidTokens : undefined, retryable: true };
  }
}
