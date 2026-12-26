import { useCallback, useEffect, useRef, useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { useRouter, type Href } from 'expo-router';
import type { NotificationDto } from '@creditcompass/contracts';
import {
  Button,
  Card,
  Header,
  InlineAlert,
  LoadingState,
  Pill,
  Screen,
  SegmentedControl,
  StitchText,
} from '../src/components/stitch';
import { getApiErrorMessage, getSafeNotificationRoute, useMobileApiClient } from '../src/lib/api';
import { useAuth } from '../src/lib/auth-context';
import { formatRelativeTime } from '../src/lib/stitch-format';
import { createThemedStyles, stitchColors, stitchLayout } from '../src/theme/stitch';

export default function NotificationsScreen() {
  const router = useRouter();
  const { session } = useAuth();
  const client = useMobileApiClient();
  const [items, setItems] = useState<NotificationDto[]>([]);
  const [unreadCount, setUnreadCount] = useState(0);
  const [filter, setFilter] = useState<'all' | 'unread'>('all');
  const [loading, setLoading] = useState(true);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [markingAll, setMarkingAll] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const loadSeq = useRef(0);

  const load = useCallback(async () => {
    if (!session) {
      setLoading(false);
      return;
    }
    const seq = ++loadSeq.current;
    setLoading(true);
    setError(null);
    try {
      const res = await client.listNotifications();
      if (seq !== loadSeq.current) return;
      setItems(res.items);
      setUnreadCount(res.unreadCount);
    } catch (err) {
      if (seq !== loadSeq.current) return;
      setError(getApiErrorMessage(err, 'Unable to load notifications.'));
    } finally {
      if (seq === loadSeq.current) setLoading(false);
    }
  }, [client, session]);

  useEffect(() => { void load(); }, [load]);

  async function markRead(item: NotificationDto) {
    if (item.isRead || busyId) return;
    setBusyId(item.id);
    setError(null);
    try {
      const updated = await client.markNotificationRead(item.id);
      setItems((prev) => prev.map((n) => (n.id === item.id ? updated : n)));
      setUnreadCount((prev) => Math.max(0, prev - 1));
    } catch (err) {
      setError(getApiErrorMessage(err, 'Unable to mark notification read.'));
    } finally {
      setBusyId(null);
    }
  }

  async function markAllRead() {
    if (unreadCount === 0 || markingAll) return;
    setMarkingAll(true);
    setError(null);
    try {
      await client.markAllNotificationsRead();
      setItems((prev) => prev.map((n) => ({ ...n, isRead: true })));
      setUnreadCount(0);
    } catch (err) {
      setError(getApiErrorMessage(err, 'Unable to mark all notifications read.'));
    } finally {
      setMarkingAll(false);
    }
  }

  async function openNotification(item: NotificationDto) {
    const route = getSafeNotificationRoute(item.linkHref);
    if (!route) return;
    if (!item.isRead) await markRead(item);
    router.push(route as Href);
  }

  const visible = filter === 'unread' ? items.filter((item) => !item.isRead) : items;

  return (
    <Screen padded={false} refreshing={loading} onRefresh={() => void load()}>
      <Header
        title="Notifications"
        right={
          <Pressable
            onPress={() => void markAllRead()}
            disabled={unreadCount === 0 || markingAll}
            accessibilityRole="button"
            accessibilityLabel="Mark all notifications read"
            accessibilityState={{ disabled: unreadCount === 0 || markingAll, busy: markingAll }}
            hitSlop={8}
          >
            <StitchText variant="labelMd" color={unreadCount === 0 ? stitchColors.lightOutline : stitchColors.tealText}>
              {markingAll ? 'Marking…' : 'Mark all read'}
            </StitchText>
          </Pressable>
        }
      />
      <View style={styles.body}>
        {error ? <InlineAlert message={error} tone="danger" /> : null}
        <View style={styles.toolbar}>
          <SegmentedControl
            options={[{ value: 'all', label: `All (${items.length})` }, { value: 'unread', label: `Unread (${unreadCount})` }]}
            value={filter}
            onChange={setFilter}
            scrollable
            accessibilityLabel="Notification filter"
          />
          <Button
            label="Preferences"
            variant="secondary"
            size="sm"
            fullWidth={false}
            onPress={() => router.push('/notification-preferences')}
            accessibilityLabel="Open notification preferences"
          />
        </View>

        {loading && items.length === 0 ? (
          <LoadingState label="Loading notifications…" />
        ) : visible.length === 0 ? (
          <Card style={styles.emptyCard}>
            <StitchText variant="headlineSm" align="center">
              {filter === 'unread' ? 'No unread notifications' : 'No notifications'}
            </StitchText>
            <StitchText variant="bodyMd" color={stitchColors.lightOnSurfaceVariant} align="center">
              Score updates and payment reminders will appear here.
            </StitchText>
          </Card>
        ) : (
          <View style={styles.list}>
            {visible.map((item) => {
              const route = getSafeNotificationRoute(item.linkHref);
              return (
                <Card key={item.id} style={[styles.notificationCard, !item.isRead && styles.unreadCard]}>
                  <View style={styles.notificationTop}>
                    <View style={[styles.dot, item.isRead && styles.dotRead]} />
                    <View style={styles.notificationText}>
                      <View style={styles.titleRow}>
                        <StitchText variant="titleMd" style={styles.title}>{item.title}</StitchText>
                        {!item.isRead ? <Pill label="Unread" tone="accent" /> : null}
                      </View>
                      <StitchText variant="bodyMd" color={stitchColors.lightOnSurfaceVariant}>{item.body}</StitchText>
                      <StitchText variant="bodySm" color={stitchColors.secondaryText}>{formatRelativeTime(item.createdAt)}</StitchText>
                    </View>
                  </View>
                  <View style={styles.actions}>
                    {route ? (
                      <Button
                        label="Open"
                        variant="secondary"
                        size="sm"
                        fullWidth={false}
                        onPress={() => void openNotification(item)}
                        loading={busyId === item.id}
                      />
                    ) : null}
                    {!item.isRead ? (
                      <Button
                        label={busyId === item.id ? 'Marking…' : 'Mark read'}
                        variant="ghost"
                        size="sm"
                        fullWidth={false}
                        onPress={() => void markRead(item)}
                        loading={busyId === item.id}
                      />
                    ) : null}
                  </View>
                </Card>
              );
            })}
          </View>
        )}
      </View>
    </Screen>
  );
}

const styles = createThemedStyles((colors) => StyleSheet.create({
  body: { paddingBottom: 12, paddingHorizontal: stitchLayout.pageMargin, gap: 10 },
  toolbar: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 8 },
  list: { gap: 8 },
  notificationCard: { gap: 6 },
  unreadCard: { borderColor: colors.secondary, backgroundColor: colors.accent },
  notificationTop: { flexDirection: 'row', alignItems: 'flex-start', gap: 10 },
  dot: { width: 8, height: 8, borderRadius: 4, backgroundColor: colors.secondary, marginTop: 7 },
  dotRead: { backgroundColor: 'transparent' },
  notificationText: { flex: 1, gap: 4 },
  titleRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 8 },
  title: { flex: 1 },
  actions: { flexDirection: 'row', justifyContent: 'flex-end', gap: 8 },
  emptyCard: { alignItems: 'center', gap: 6, paddingVertical: 28 },
}));
