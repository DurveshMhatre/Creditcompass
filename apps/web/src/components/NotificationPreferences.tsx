'use client';

import type {
  NotificationCategoryPreferences,
  NotificationDeliveryDto,
  NotificationPreferencesDto,
} from '@creditcompass/contracts';
import { NOTIFICATION_CATEGORIES, NOTIFICATION_CHANNELS } from '@creditcompass/contracts';

export type ChannelToggleField = 'inAppEnabled' | 'emailEnabled' | 'pushEnabled';
export type NotificationCategory = (typeof NOTIFICATION_CATEGORIES)[number];
export type NotificationChannel = (typeof NOTIFICATION_CHANNELS)[number];

const CATEGORY_LABEL: Record<NotificationCategory, string> = {
  reminder_due: 'Reminder due',
  reminder_upcoming: 'Upcoming reminder',
  system: 'Account & system',
};

const CHANNEL_LABEL: Record<NotificationChannel, string> = {
  in_app: 'In-app',
  email: 'Email',
  push: 'Push',
};

const CHANNEL_KEY: Record<NotificationChannel, 'inApp' | 'email' | 'push'> = {
  in_app: 'inApp',
  email: 'email',
  push: 'push',
};

const CHANNEL_DEFAULT_FIELD: Record<NotificationChannel, ChannelToggleField> = {
  in_app: 'inAppEnabled',
  email: 'emailEnabled',
  push: 'pushEnabled',
};

const DELIVERY_STATUS_STYLE: Record<NotificationDeliveryDto['status'], string> = {
  sent: 'bg-secondary-container text-on-secondary-container',
  pending: 'bg-surface-container text-on-surface-variant',
  claimed: 'bg-surface-container text-on-surface-variant',
  skipped: 'bg-surface-container text-on-surface-variant',
  failed: 'bg-danger-container text-on-danger-container',
};

const DELIVERY_STATUS_LABEL: Record<NotificationDeliveryDto['status'], string> = {
  sent: 'Sent',
  pending: 'Queued',
  claimed: 'Sending',
  skipped: 'Skipped',
  failed: 'Failed',
};

interface NotificationPreferencesProps {
  prefs: NotificationPreferencesDto;
  categoryPrefs: NotificationCategoryPreferences;
  deliveries: NotificationDeliveryDto[];
  saving: boolean;
  onToggleChannel: (field: ChannelToggleField) => void;
  onToggleCategory: (category: NotificationCategory, channel: NotificationChannel, next: boolean) => void;
  onResetCategory: (category: NotificationCategory) => void;
}

function effectiveCategoryState(
  prefs: NotificationPreferencesDto,
  categoryPrefs: NotificationCategoryPreferences,
  category: NotificationCategory,
  channel: NotificationChannel,
): { checked: boolean; overridden: boolean } {
  const override = categoryPrefs[category]?.[CHANNEL_KEY[channel]];
  if (typeof override === 'boolean') return { checked: override, overridden: true };
  return { checked: prefs[CHANNEL_DEFAULT_FIELD[channel]], overridden: false };
}

function formatTimestamp(iso: string): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return iso.slice(0, 10);
  return new Intl.DateTimeFormat('en-IN', {
    timeZone: 'Asia/Kolkata',
    day: '2-digit',
    month: 'short',
    hour: '2-digit',
    minute: '2-digit',
  }).format(date);
}

/**
 * Channel + category notification preferences and recent delivery feedback.
 * Channel toggles hit the existing PUT /notifications/preferences endpoint;
 * category overrides use PUT /notifications/preferences/categories.
 */
export function NotificationPreferences({
  prefs,
  categoryPrefs,
  deliveries,
  saving,
  onToggleChannel,
  onToggleCategory,
  onResetCategory,
}: NotificationPreferencesProps) {
  const recentDeliveries = deliveries.slice(0, 6);

  return (
    <div className="flex flex-col gap-lg">
      <section className="bg-surface border border-border rounded-lg p-lg flex flex-col gap-sm">
        <h2 className="font-title text-title-md text-on-surface">Channel preferences</h2>
        <label className="flex items-center justify-between gap-sm cursor-pointer">
          <span className="font-body text-body-md text-on-surface">In-app alerts</span>
          <input
            type="checkbox"
            checked={prefs.inAppEnabled}
            disabled={saving}
            onChange={() => onToggleChannel('inAppEnabled')}
            className="rounded border-outline text-primary focus:ring-primary"
          />
        </label>
        <label className="flex items-center justify-between gap-sm cursor-pointer">
          <span className="font-body text-body-md text-on-surface">Email alerts</span>
          <input
            type="checkbox"
            checked={prefs.emailEnabled}
            disabled={saving}
            onChange={() => onToggleChannel('emailEnabled')}
            className="rounded border-outline text-primary focus:ring-primary"
          />
        </label>
        <label className="flex items-center justify-between gap-sm cursor-pointer">
          <span className="font-body text-body-md text-on-surface">Push alerts</span>
          <input
            type="checkbox"
            checked={prefs.pushEnabled}
            disabled={saving}
            onChange={() => onToggleChannel('pushEnabled')}
            className="rounded border-outline text-primary focus:ring-primary"
          />
        </label>
        <p className="font-body text-body-sm text-on-surface-variant pt-xs border-t border-border">
          In-app alerts are always stored in PostgreSQL. Email and push are queued for
          delivery when the server has a provider configured; otherwise they are marked
          skipped and never retried in a loop.
        </p>
      </section>

      <section className="bg-surface border border-border rounded-lg p-lg flex flex-col gap-sm">
        <div className="flex items-center justify-between gap-sm">
          <h2 className="font-title text-title-md text-on-surface">Category overrides</h2>
          {saving && (
            <span className="font-label text-label-md text-on-surface-variant" role="status">
              Savingâ€¦
            </span>
          )}
        </div>
        <p className="font-body text-body-sm text-on-surface-variant">
          Leave a box matching its channel default. Toggling one overrides that category only.
        </p>
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <caption className="sr-only">
              Notification channel preferences by category
            </caption>
            <thead>
              <tr className="border-b border-border">
                <th scope="col" className="py-xs pr-sm font-label text-label-md text-on-surface-variant">
                  Category
                </th>
                {NOTIFICATION_CHANNELS.map((channel) => (
                  <th
                    key={channel}
                    scope="col"
                    className="py-xs px-sm font-label text-label-md text-on-surface-variant text-center"
                  >
                    {CHANNEL_LABEL[channel]}
                  </th>
                ))}
                <th scope="col" className="py-xs pl-sm font-label text-label-md text-on-surface-variant">
                  <span className="sr-only">Reset overrides</span>
                </th>
              </tr>
            </thead>
            <tbody>
              {NOTIFICATION_CATEGORIES.map((category) => {
                const hasOverride = Boolean(categoryPrefs[category]);
                return (
                  <tr key={category} className="border-b border-border last:border-b-0">
                    <th
                      scope="row"
                      className="py-sm pr-sm font-body text-body-md text-on-surface font-normal"
                    >
                      {CATEGORY_LABEL[category]}
                    </th>
                    {NOTIFICATION_CHANNELS.map((channel) => {
                      const state = effectiveCategoryState(prefs, categoryPrefs, category, channel);
                      const inputId = `notif-${category}-${channel}`;
                      return (
                        <td key={channel} className="py-sm px-sm text-center">
                          <input
                            id={inputId}
                            type="checkbox"
                            checked={state.checked}
                            disabled={saving}
                            aria-label={`${CATEGORY_LABEL[category]} â€“ ${CHANNEL_LABEL[channel]}${
                              state.overridden ? ' (override)' : ' (channel default)'
                            }`}
                            onChange={(event) =>
                              onToggleCategory(category, channel, event.target.checked)
                            }
                            className={`rounded border-outline text-primary focus:ring-primary ${
                              state.overridden ? 'ring-1 ring-primary' : ''
                            }`}
                          />
                        </td>
                      );
                    })}
                    <td className="py-sm pl-sm text-right">
                      {hasOverride && (
                        <button
                          type="button"
                          disabled={saving}
                          onClick={() => onResetCategory(category)}
                          className="font-label text-label-md text-secondary-text hover:underline disabled:opacity-50"
                        >
                          Reset
                        </button>
                      )}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </section>

      <section className="bg-surface border border-border rounded-lg p-lg flex flex-col gap-sm">
        <h2 className="font-title text-title-md text-on-surface">Recent delivery attempts</h2>
        {recentDeliveries.length === 0 ? (
          <p className="font-body text-body-sm text-on-surface-variant">
            No external delivery attempts yet. They appear here once the background worker
            processes a queued notification.
          </p>
        ) : (
          <ul className="flex flex-col gap-xs">
            {recentDeliveries.map((delivery) => (
              <li
                key={delivery.id}
                className="flex items-center justify-between gap-sm py-xs border-b border-border last:border-b-0"
              >
                <div className="flex flex-col">
                  <span className="font-body text-body-sm text-on-surface">
                    {CHANNEL_LABEL[delivery.channel]}
                    {delivery.attempts > 0
                      ? ` Â· attempt ${delivery.attempts}/${delivery.maxAttempts}`
                      : ''}
                  </span>
                  <span className="font-body text-body-sm text-on-surface-variant">
                    {formatTimestamp(delivery.sentAt ?? delivery.createdAt)} IST
                  </span>
                </div>
                <span
                  className={`px-sm py-[2px] rounded-full font-label text-label-md whitespace-nowrap ${
                    DELIVERY_STATUS_STYLE[delivery.status]
                  }`}
                >
                  {DELIVERY_STATUS_LABEL[delivery.status]}
                </span>
              </li>
            ))}
          </ul>
        )}
        <p className="font-body text-body-sm text-on-surface-variant pt-xs border-t border-border">
          Delivery feedback is informational. Contents never include balances or account
          numbers on email or push.
        </p>
      </section>
    </div>
  );
}
