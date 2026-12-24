'use client';

import { useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import type {
  NotificationCategoryPreferences,
  NotificationDeliveryDto,
  NotificationDto,
  NotificationPreferencesDto,
} from '@creditcompass/contracts';
import { AppShell } from '@/components/AppShell';
import {
  NotificationPreferences,
  type ChannelToggleField,
  type NotificationCategory,
  type NotificationChannel,
} from '@/components/NotificationPreferences';
import { createWebApiClient, getWebApiErrorMessage } from '@/lib/api';
import { getSafeNotificationRoute } from '@/lib/safe-route';

const CATEGORY_KEY: Record<NotificationChannel, 'inApp' | 'email' | 'push'> = {
  in_app: 'inApp',
  email: 'email',
  push: 'push',
};

export default function NotificationsPage() {
  const [items, setItems] = useState<NotificationDto[]>([]);
  const [unreadCount, setUnreadCount] = useState(0);
  const [prefs, setPrefs] = useState<NotificationPreferencesDto | null>(null);
  const [categoryPrefs, setCategoryPrefs] = useState<NotificationCategoryPreferences>({});
  const [deliveries, setDeliveries] = useState<NotificationDeliveryDto[]>([]);
  const [loading, setLoading] = useState(true);
  const [savingPrefs, setSavingPrefs] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const getClient = useCallback(() => createWebApiClient(), []);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const client = getClient();
      const [notifRes, prefRes] = await Promise.all([
        client.listNotifications(),
        client.getNotificationPreferences(),
      ]);
      setItems(notifRes.items);
      setUnreadCount(notifRes.unreadCount);
      setPrefs(prefRes);

      // Secondary data: a failure here must not hide the notification list.
      try {
        const [categoryRes, deliveryRes] = await Promise.all([
          client.getNotificationCategoryPreferences(),
          client.listNotificationDeliveries(),
        ]);
        setCategoryPrefs(categoryRes);
        setDeliveries(deliveryRes);
      } catch (err) {
        setError(getWebApiErrorMessage(err, 'Unable to load delivery preferences.'));
      }
    } catch (err) {
      setError(getWebApiErrorMessage(err, 'Unable to load notifications.'));
    } finally {
      setLoading(false);
    }
  }, [getClient]);

  useEffect(() => {
    void load();
  }, [load]);

  async function markRead(id: string) {
    try {
      await getClient().markNotificationRead(id);
      setItems((prev) => prev.map((n) => (n.id === id ? { ...n, isRead: true } : n)));
      setUnreadCount((count) => Math.max(0, count - 1));
    } catch (err) {
      setError(getWebApiErrorMessage(err, 'Unable to mark notification read.'));
    }
  }

  async function markAllRead() {
    try {
      await getClient().markAllNotificationsRead();
      setItems((prev) => prev.map((n) => ({ ...n, isRead: true })));
      setUnreadCount(0);
    } catch (err) {
      setError(getWebApiErrorMessage(err, 'Unable to mark all read.'));
    }
  }

  async function togglePref(field: ChannelToggleField) {
    if (!prefs) return;
    setSavingPrefs(true);
    setError(null);
    try {
      const updated = await getClient().updateNotificationPreferences({
        [field]: !prefs[field],
      });
      setPrefs(updated);
    } catch (err) {
      setError(getWebApiErrorMessage(err, 'Unable to update preferences.'));
    } finally {
      setSavingPrefs(false);
    }
  }

  async function saveCategoryPrefs(next: NotificationCategoryPreferences) {
    setSavingPrefs(true);
    setError(null);
    try {
      const saved = await getClient().updateNotificationCategoryPreferences(next);
      setCategoryPrefs(saved);
    } catch (err) {
      setError(getWebApiErrorMessage(err, 'Unable to update category preferences.'));
    } finally {
      setSavingPrefs(false);
    }
  }

  function toggleCategory(category: NotificationCategory, channel: NotificationChannel, next: boolean) {
    const key = CATEGORY_KEY[channel];
    const updated: NotificationCategoryPreferences = {
      ...categoryPrefs,
      [category]: { ...(categoryPrefs[category] ?? {}), [key]: next },
    };
    void saveCategoryPrefs(updated);
  }

  function resetCategory(category: NotificationCategory) {
    const updated: NotificationCategoryPreferences = { ...categoryPrefs };
    delete updated[category];
    void saveCategoryPrefs(updated);
  }

  return (
    <AppShell
      title="Notifications"
      subtitle={`In-app alerts generated from your persistent reminders (${unreadCount} unread).`}
    >
      <div className="flex justify-end">
        <button
          type="button"
          onClick={() => void markAllRead()}
          disabled={unreadCount === 0}
          className="px-md py-xs rounded border border-border bg-surface text-on-surface font-label text-label-md hover:bg-background disabled:opacity-50"
        >
          Mark all read
        </button>
      </div>

      {error && (
        <div role="alert" className="bg-danger-container text-on-danger-container border border-danger rounded-md p-md text-body-md">
          {error}
        </div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-lg items-start">
        <section className="lg:col-span-2 bg-surface border border-border rounded-lg overflow-hidden">
          {loading ? (
            <div className="p-xl text-on-surface-variant">Loading notifications...</div>
          ) : items.length === 0 ? (
            <div className="p-xl text-center flex flex-col items-center gap-sm">
              <span className="material-symbols-outlined text-[32px] text-on-surface-variant" aria-hidden="true">notifications_off</span>
              <p className="font-title text-title-md text-on-surface">All caught up</p>
              <p className="font-body text-body-md text-on-surface-variant">
                Upcoming reminders will automatically appear here when they enter your lead-time window.
              </p>
            </div>
          ) : (
            <div className="divide-y divide-border">
              {items.map((n) => {
                const safeLink = getSafeNotificationRoute(n.linkHref);
                return (
                <div
                  key={n.id}
                  className={`p-lg flex flex-col sm:flex-row sm:items-center justify-between gap-md ${
                    n.isRead ? '' : 'bg-background'
                  }`}
                >
                  <div className="flex items-start gap-sm">
                    <span
                      className={`mt-1.5 w-2.5 h-2.5 rounded-full shrink-0 ${
                        n.isRead ? 'bg-transparent' : 'bg-secondary'
                      }`}
                    />
                    <div className="flex flex-col gap-xs">
                      <span className="font-label text-label-lg text-on-surface">{n.title}</span>
                      <span className="font-body text-body-sm text-on-surface-variant">
                        {n.body} · {n.createdAt.slice(0, 10)}
                      </span>
                    </div>
                  </div>
                  <div className="flex items-center gap-sm shrink-0">
                    {safeLink && (
                      <Link
                        href={safeLink}
                        onClick={() => {
                          if (!n.isRead) void markRead(n.id);
                        }}
                        className="font-label text-label-md text-secondary-text hover:underline"
                      >
                        Open
                      </Link>
                    )}
                    {!n.isRead && (
                      <button
                        type="button"
                        onClick={() => void markRead(n.id)}
                        className="font-label text-label-md text-on-surface-variant hover:text-on-surface"
                      >
                        Mark read
                      </button>
                    )}
                  </div>
                </div>
                );
              })}
            </div>
          )}
        </section>

        <aside className="flex flex-col gap-lg">
          {prefs && (
            <NotificationPreferences
              prefs={prefs}
              categoryPrefs={categoryPrefs}
              deliveries={deliveries}
              saving={savingPrefs}
              onToggleChannel={(field) => void togglePref(field)}
              onToggleCategory={toggleCategory}
              onResetCategory={resetCategory}
            />
          )}
        </aside>
      </div>
    </AppShell>
  );
}
