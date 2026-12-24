export type NotificationChannelName = 'in_app' | 'email' | 'push';

export interface DeliveryTarget {
  userId: string;
  notificationId: string;
  category: string;
  title: string;
  body: string;
  linkHref: string | null;
  /** Active push tokens for the user. Only populated for the push channel. */
  pushTokens?: string[];
}

export type ChannelOutcomeStatus = 'sent' | 'skipped' | 'failed';

export interface ChannelOutcome {
  status: ChannelOutcomeStatus;
  /** Short, sanitized reason. Never contains tokens, prompts, or financial values. */
  reason?: string;
  /** Set when the provider explicitly rejected a token, so it can be deactivated. */
  invalidTokens?: string[];
  /** False when retrying cannot help (e.g. not configured, no recipient). */
  retryable?: boolean;
}

export interface NotificationChannel {
  readonly name: NotificationChannelName;
  isConfigured(): boolean;
  send(target: DeliveryTarget): Promise<ChannelOutcome>;
}

/** Bounds and strips control characters from provider error text before storage. */
export function sanitizeChannelReason(value: unknown, maxLength = 300): string | undefined {
  if (typeof value !== 'string') return undefined;
  const cleaned = value
    // eslint-disable-next-line no-control-regex
    .replace(/[\u0000-\u001F\u007F]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
  if (!cleaned) return undefined;
  return cleaned.length > maxLength ? `${cleaned.slice(0, maxLength - 3)}...` : cleaned;
}
