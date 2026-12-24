import type {
  NotificationCategoryPreferences,
  NotificationPreferencesDto,
} from '@creditcompass/contracts';
import { NOTIFICATION_CATEGORIES, NOTIFICATION_CHANNELS } from '@creditcompass/contracts';
import type { NotificationPreferencesRow } from '../db/schema.js';

export type NotificationChannelName = (typeof NOTIFICATION_CHANNELS)[number];

const CHANNEL_FIELD = {
  in_app: 'inAppEnabled',
  email: 'emailEnabled',
  push: 'pushEnabled',
} as const satisfies Record<NotificationChannelName, keyof NotificationPreferencesRow>;

/** Contract key used inside `categoryPreferences[category]` for each channel. */
const CATEGORY_FIELD = {
  in_app: 'inApp',
  email: 'email',
  push: 'push',
} as const satisfies Record<NotificationChannelName, 'inApp' | 'email' | 'push'>;

/**
 * Drops unknown categories/channels and non-boolean values. Keeps stored
 * preferences strictly typed even if an older client sends extra keys.
 */
export function sanitizeCategoryPreferences(input: unknown): NotificationCategoryPreferences {
  const out: NotificationCategoryPreferences = {};
  if (!input || typeof input !== 'object' || Array.isArray(input)) return out;

  for (const category of NOTIFICATION_CATEGORIES) {
    const raw = (input as Record<string, unknown>)[category];
    if (!raw || typeof raw !== 'object' || Array.isArray(raw)) continue;
    const entry: { inApp?: boolean; email?: boolean; push?: boolean } = {};
    for (const channel of NOTIFICATION_CHANNELS) {
      const value = (raw as Record<string, unknown>)[CATEGORY_FIELD[channel]];
      if (typeof value === 'boolean') entry[CATEGORY_FIELD[channel]] = value;
    }
    if (Object.keys(entry).length > 0) out[category] = entry;
  }
  return out;
}

/**
 * Category-level intent wins when explicitly set; otherwise the channel default
 * applies. In-app defaults on; email/push default off.
 */
export function isChannelEnabledForCategory(
  prefs: Pick<NotificationPreferencesRow, 'inAppEnabled' | 'emailEnabled' | 'pushEnabled' | 'categoryPreferences'> | null,
  category: string,
  channel: NotificationChannelName,
): boolean {
  const categoryEntry = prefs?.categoryPreferences?.[category];
  const override = categoryEntry?.[CATEGORY_FIELD[channel]];
  if (typeof override === 'boolean') return override;
  if (!prefs) return channel === 'in_app';
  return prefs[CHANNEL_FIELD[channel]];
}

export function serializePreferences(row: NotificationPreferencesRow | null): NotificationPreferencesDto {
  return {
    inAppEnabled: row ? row.inAppEnabled : true,
    emailEnabled: row ? row.emailEnabled : false,
    pushEnabled: row ? row.pushEnabled : false,
    defaultDaysBefore: row ? row.defaultDaysBefore : 5,
    categoryPreferences: row ? sanitizeCategoryPreferences(row.categoryPreferences) : {},
    updatedAt: row ? row.updatedAt.toISOString() : null,
  };
}

/** Exponential backoff with a hard cap, derived from the attempt count at claim time. */
export function retryDelaySeconds(attempts: number, baseSeconds: number): number {
  const safeAttempts = Math.max(1, Math.floor(attempts));
  const safeBase = Math.max(5, Math.floor(baseSeconds));
  return Math.min(safeBase * 2 ** (safeAttempts - 1), 86_400);
}
