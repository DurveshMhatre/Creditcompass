import Constants, { ExecutionEnvironment } from 'expo-constants';
import * as SecureStore from 'expo-secure-store';
import { Platform } from 'react-native';
import { getSafeNotificationRoute, type MobileApiClient } from './api';

type NotificationsModule = typeof import('expo-notifications');

/**
 * Phase 5.2 mobile push registration.
 *
 * - Remote push is opt-in: the user must press "Enable on this device" on the
 *   notifications screen, which shows the rationale before the OS prompt.
 * - The Expo push token is routing metadata only (never an auth credential).
 * - Registration is stored locally (token + owning user id) so it can be
 *   unregistered on the server when the session ends.
 * - Expo Go on Android cannot obtain remote push tokens (SDK 53 removed remote
 *   notifications), and importing expo-notifications eagerly there logs a
 *   runtime warning. We lazy-load the module only in development/standalone
 *   builds and treat Expo Go as `unavailable` with an explicit reason.
 */

const STORAGE_KEY = 'cc_push_registration_v1';
const ANDROID_CHANNEL_ID = 'creditcompass-reminders';
const PRIMARY = '#142B4A';

export interface StoredPushRegistration {
  token: string;
  userId: string;
  platform: 'android' | 'ios';
}

export type PushRegistrationResult =
  | { status: 'registered'; token: string }
  | { status: 'denied' }
  | { status: 'unavailable'; reason: string };

export interface NotificationTap {
  id: string;
  data: unknown;
}

export type NotificationTapHandler = (response: NotificationTap | null) => void;

let notificationsPromise: Promise<NotificationsModule | null> | null = null;
let handlerInstalled = false;

/** True when running inside the Expo Go client, where remote push is unsupported. */
export function isExpoGoClient(): boolean {
  return (
    Constants.executionEnvironment === ExecutionEnvironment.StoreClient ||
    Constants.appOwnership === 'expo'
  );
}

async function loadNotifications(): Promise<NotificationsModule | null> {
  if (Platform.OS === 'web' || isExpoGoClient()) return null;
  if (!notificationsPromise) {
    notificationsPromise = import('expo-notifications').catch(() => null);
  }
  return notificationsPromise;
}

/** Foreground display policy for push notifications. Idempotent. */
export async function installNotificationHandler(): Promise<void> {
  if (handlerInstalled) return;
  const Notifications = await loadNotifications();
  if (!Notifications) return;
  handlerInstalled = true;
  Notifications.setNotificationHandler({
    handleNotification: async () => ({
      shouldShowBanner: true,
      shouldShowList: true,
      shouldPlaySound: false,
      shouldSetBadge: false,
    }),
  });
}

function toTap(response: {
  notification: { request: { identifier: string; content: { data: unknown } } };
}): NotificationTap {
  return {
    id: response.notification.request.identifier,
    data: response.notification.request.content.data,
  };
}

/** Subscribes to notification taps while the app is running. No-op in Expo Go. */
export async function subscribeToNotificationTaps(handler: NotificationTapHandler): Promise<() => void> {
  const Notifications = await loadNotifications();
  if (!Notifications) return () => undefined;
  const subscription = Notifications.addNotificationResponseReceivedListener((response) => {
    handler(toTap(response));
  });
  return () => subscription.remove();
}

/** Reads the notification tap that launched the app, if any. No-op in Expo Go. */
export async function getLastNotificationTap(): Promise<NotificationTap | null> {
  const Notifications = await loadNotifications();
  if (!Notifications) return null;
  try {
    const response = await Notifications.getLastNotificationResponseAsync();
    return response ? toTap(response) : null;
  } catch {
    return null;
  }
}

export function pushPlatform(): 'android' | 'ios' | 'web' {
  if (Platform.OS === 'ios') return 'ios';
  if (Platform.OS === 'android') return 'android';
  return 'web';
}

export function getExpoProjectId(): string | null {
  const extra = Constants.expoConfig?.extra as { eas?: { projectId?: unknown } } | undefined;
  const fromExtra = extra?.eas?.projectId;
  if (typeof fromExtra === 'string' && fromExtra.trim()) return fromExtra.trim();
  const easConfig = (Constants as unknown as { easConfig?: { projectId?: unknown } }).easConfig;
  const fromEas = easConfig?.projectId;
  if (typeof fromEas === 'string' && fromEas.trim()) return fromEas.trim();
  return null;
}

export async function getPushPermissionStatus(): Promise<'granted' | 'denied' | 'undetermined'> {
  try {
    const Notifications = await loadNotifications();
    if (!Notifications) return 'undetermined';
    const current = await Notifications.getPermissionsAsync();
    if (current.granted) return 'granted';
    return current.canAskAgain ? 'undetermined' : 'denied';
  } catch {
    return 'denied';
  }
}

async function ensureAndroidChannel(Notifications: NotificationsModule): Promise<void> {
  if (Platform.OS !== 'android') return;
  await Notifications.setNotificationChannelAsync(ANDROID_CHANNEL_ID, {
    name: 'CreditCompass reminders',
    description: 'Reminder due and upcoming alerts from CreditCompass.',
    importance: Notifications.AndroidImportance.DEFAULT,
    lightColor: PRIMARY,
    vibrationPattern: [0, 250, 250, 250],
  });
}

export async function loadStoredRegistration(): Promise<StoredPushRegistration | null> {
  try {
    const raw = await SecureStore.getItemAsync(STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Partial<StoredPushRegistration>;
    if (
      typeof parsed.token !== 'string' ||
      typeof parsed.userId !== 'string' ||
      (parsed.platform !== 'android' && parsed.platform !== 'ios')
    ) {
      return null;
    }
    return { token: parsed.token, userId: parsed.userId, platform: parsed.platform };
  } catch {
    return null;
  }
}

async function saveStoredRegistration(registration: StoredPushRegistration): Promise<void> {
  try {
    await SecureStore.setItemAsync(STORAGE_KEY, JSON.stringify(registration));
  } catch {
    // Storage failure only affects sign-out cleanup, not the live registration.
  }
}

export async function clearStoredRegistration(): Promise<void> {
  try {
    await SecureStore.deleteItemAsync(STORAGE_KEY);
  } catch {
    // Best effort; the stored blob is harmless routing metadata.
  }
}

/**
 * Asks for permission (if undetermined), obtains the Expo push token, and
 * registers it with the API for the signed-in user.
 */
export async function registerForPushNotifications(
  client: MobileApiClient,
  userId: string,
  options: { requestPermission?: boolean } = {},
): Promise<PushRegistrationResult> {
  const platform = pushPlatform();
  if (platform === 'web') return { status: 'unavailable', reason: 'web_unsupported' };

  try {
    const Notifications = await loadNotifications();
    if (!Notifications) return { status: 'unavailable', reason: 'expo_go_unsupported' };

    await ensureAndroidChannel(Notifications);

    let permission = await Notifications.getPermissionsAsync();
    if (!permission.granted && options.requestPermission !== false && permission.canAskAgain) {
      permission = await Notifications.requestPermissionsAsync();
    }
    if (!permission.granted) return { status: 'denied' };

    const projectId = getExpoProjectId();
    if (!projectId) return { status: 'unavailable', reason: 'missing_project_id' };

    const tokenResult = await Notifications.getExpoPushTokenAsync({ projectId });
    const token = tokenResult.data;
    if (typeof token !== 'string' || token.length < 8) {
      return { status: 'unavailable', reason: 'invalid_token' };
    }

    await client.registerPushToken({
      token,
      platform,
      deviceLabel: `${platform === 'ios' ? 'iOS' : 'Android'} device`,
    });
    await saveStoredRegistration({ token, userId, platform });
    return { status: 'registered', token };
  } catch (err) {
    const message = err instanceof Error ? err.message : '';
    if (/expo go|not supported|unsupported|removed/i.test(message)) {
      return { status: 'unavailable', reason: 'expo_go_unsupported' };
    }
    if (/project/i.test(message)) {
      return { status: 'unavailable', reason: 'missing_project_id' };
    }
    return { status: 'unavailable', reason: 'push_unavailable' };
  }
}

/**
 * Unregisters the stored device token on the API and clears local storage.
 * Returns true when the server confirmed removal.
 */
export async function unregisterStoredPushToken(
  client: MobileApiClient | null,
  options: { keepStoredOnFailure?: boolean } = {},
): Promise<boolean> {
  const stored = await loadStoredRegistration();
  if (!stored) return true;
  if (!client) {
    if (!options.keepStoredOnFailure) await clearStoredRegistration();
    return false;
  }
  try {
    await client.unregisterPushToken({ token: stored.token });
    await clearStoredRegistration();
    return true;
  } catch {
    if (!options.keepStoredOnFailure) await clearStoredRegistration();
    return false;
  }
}

/** Masks a push token for display: shows only the prefix and last 4 characters. */
export function maskPushToken(token: string): string {
  const visibleTail = token.slice(-4);
  return `\u2022\u2022\u2022\u2022${visibleTail}`;
}

/** Extracts a safe internal route from a notification response payload. */
export function routeFromNotificationData(data: unknown): string | null {
  if (!data || typeof data !== 'object') return null;
  const linkHref = (data as { linkHref?: unknown }).linkHref;
  if (typeof linkHref !== 'string') return null;
  return getSafeNotificationRoute(linkHref);
}
