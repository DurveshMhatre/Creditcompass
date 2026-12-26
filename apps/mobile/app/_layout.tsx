import * as Sentry from '@sentry/react-native';
import { reactNavigationIntegration } from '@sentry/react-native';
import { useCallback, useEffect, useRef } from 'react';
import { Stack, useRouter, type Href } from 'expo-router';
import { ActivityIndicator, Platform, StyleSheet, View } from 'react-native';
import * as SecureStore from 'expo-secure-store';
import { StatusBar } from 'expo-status-bar';
import { BrandMark, BiometricLockGate, ErrorState, StitchText } from '../src/components/stitch';
import { AuthProvider, useAuth } from '../src/lib/auth-context';
import { createMobileApiClient } from '../src/lib/api';
import { reportMobileError } from '../src/lib/report-error';
import {
  getLastNotificationTap,
  installNotificationHandler,
  routeFromNotificationData,
  subscribeToNotificationTaps,
  unregisterStoredPushToken,
  type NotificationTap,
} from '../src/lib/push';
import { useStitchFonts } from '../src/theme/useStitchFonts';
import { createThemedStyles } from '../src/theme/stitch';
import { ThemeProvider, useStitchTheme } from '../src/theme/ThemeProvider';

Sentry.init({
  dsn: process.env.EXPO_PUBLIC_SENTRY_DSN,
  enabled: Boolean(process.env.EXPO_PUBLIC_SENTRY_DSN),
  // Sentry still auto-adds its `ExpoRouter` default integration, which executes
  // optional Expo Router 56+ deep requires that do not exist in expo-router 5.1.11.
  // Metro emits those unresolved requires as unknown module IDs in the bundle.
  // Remove that default integration and keep only manual React Navigation tracing.
  integrations: (defaults) => [
    ...defaults.filter((integration) => integration.name !== 'ExpoRouter'),
    reactNavigationIntegration(),
  ],
  tracesSampleRate: __DEV__ ? 0 : 0.1,
  sendDefaultPii: false,
  enableLogs: true,
});

/**
 * Phase 5.2 push coordination:
 * - installs the foreground notification handler;
 * - routes notification taps (background and cold start) through the safe
 *   internal-route allowlist, falling back to /notifications;
 * - unregisters the stored device push token when the session ends.
 */
function PushCoordinator() {
  const router = useRouter();
  const { session, loading } = useAuth();
  const lastAccessToken = useRef<string | null>(null);
  const hadSession = useRef(false);
  const handledIds = useRef(new Set<string>());

  useEffect(() => {
    void installNotificationHandler();
  }, []);

  useEffect(() => {
    if (session?.access_token) {
      lastAccessToken.current = session.access_token;
      hadSession.current = true;
    }
  }, [session]);

  const openResponse = useCallback(
    (response: NotificationTap | null) => {
      if (!response) return;
      if (handledIds.current.has(response.id)) return;
      handledIds.current.add(response.id);
      const route = routeFromNotificationData(response.data);
      router.push((route ?? '/notifications') as Href);
    },
    [router],
  );

  useEffect(() => {
    let active = true;
    let remove: (() => void) | undefined;
    void subscribeToNotificationTaps(openResponse).then((cleanup) => {
      if (active) remove = cleanup;
      else cleanup();
    });
    return () => {
      active = false;
      remove?.();
    };
  }, [openResponse]);

  useEffect(() => {
    if (loading || !session) return;
    let cancelled = false;
    void getLastNotificationTap().then((response) => {
      if (!cancelled) openResponse(response);
    });
    return () => {
      cancelled = true;
    };
  }, [loading, session, openResponse]);

  useEffect(() => {
    if (loading || session) return;
    if (!hadSession.current) return;
    hadSession.current = false;
    const token = lastAccessToken.current;
    lastAccessToken.current = null;
    // Best effort: the API verifies JWTs statelessly, so the just-revoked
    // access token can still remove this device's push registration.
    const client = token ? createMobileApiClient({ getAccessToken: () => token }) : null;
    void unregisterStoredPushToken(client);
  }, [loading, session]);

  return null;
}

const ROUTES: Array<{ name: string; animation?: 'fade' | 'slide_from_right' | 'none' }> = [
  { name: 'index', animation: 'fade' },
  { name: 'welcome', animation: 'fade' },
  { name: 'sign-in' },
  { name: 'sign-up' },
  { name: 'forgot-password' },
  { name: 'reset-password' },
  { name: 'mfa' },
  { name: 'onboarding', animation: 'fade' },
  { name: 'onboarding-intro' },
  { name: 'onboarding-goals' },
  { name: 'onboarding-profile' },
  { name: 'onboarding-complete' },
  { name: 'dashboard', animation: 'fade' },
  { name: 'health', animation: 'fade' },
  { name: 'health-assessment' },
  { name: 'recommendations' },
  { name: 'recommendation-details' },
  { name: 'actions', animation: 'fade' },
  { name: 'reminders' },
  { name: 'create-reminder' },
  { name: 'notifications' },
  { name: 'notification-preferences' },
  { name: 'academy' },
  { name: 'article-details' },
  { name: 'coach', animation: 'fade' },
  { name: 'coach-chat' },
  { name: 'accounts' },
  { name: 'add-account' },
  { name: 'account-details' },
  { name: 'scores' },
  { name: 'score-simulator' },
  { name: 'report' },
  { name: 'report-issues' },
  { name: 'profile', animation: 'fade' },
  { name: 'settings' },
  { name: 'security' },
  { name: 'help' },
  { name: 'ui-states' },
  { name: '+not-found' },
];

const STACK_SCREEN_OPTIONS = {
  headerShown: false,
  animation: 'slide_from_right',
} as const;

function AppNavigator({ ready }: { ready: boolean }) {
  const { resolved, colors } = useStitchTheme();
  if (!ready) {
    return (
      <View style={[styles.boot, { backgroundColor: colors.lightBackground }]} accessibilityLabel="Loading CreditCompass">
        <View style={[styles.bootMark, { backgroundColor: colors.lightPrimary }]}>
          <ActivityIndicator color={colors.lightOnPrimary} />
        </View>
        <View style={styles.bootBrand}>
          <BrandMark size={30} />
          <StitchText variant="headlineMd" color={colors.lightPrimary}>
            CreditCompass
          </StitchText>
        </View>
      </View>
    );
  }

  return (
    <>
      <StatusBar style={resolved === 'dark' ? 'light' : 'dark'} />
      <BiometricLockGate>
        <Stack
          screenOptions={{
            ...STACK_SCREEN_OPTIONS,
            contentStyle: { backgroundColor: colors.lightBackground },
          }}
        >
          {ROUTES.map((route) => (
            <Stack.Screen
              key={route.name}
              name={route.name}
              options={{ headerShown: false, animation: route.animation ?? 'slide_from_right' }}
            />
          ))}
        </Stack>
      </BiometricLockGate>
    </>
  );
}

/** Automatically registers this mobile device in public.user_sessions whenever signed in. */
function SessionHeartbeatCoordinator() {
  const { session } = useAuth();
  const lastUserId = useRef<string | null>(null);

  useEffect(() => {
    const userId = session?.user?.id ?? null;
    const token = session?.access_token ?? null;
    if (!userId || !token) {
      lastUserId.current = null;
      return;
    }
    if (lastUserId.current === userId) return;
    lastUserId.current = userId;

    void (async () => {
      try {
        let deviceKey = await SecureStore.getItemAsync('cc_device_session_key_v1');
        if (!deviceKey || deviceKey.length < 8) {
          deviceKey = `mob-${Date.now()}-${Math.random().toString(36).slice(2, 12)}`;
          await SecureStore.setItemAsync('cc_device_session_key_v1', deviceKey);
        }
        const client = createMobileApiClient({ getAccessToken: () => token });
        await client.heartbeatSession({
          deviceKey,
          platform: Platform.OS === 'ios' ? 'ios' : 'android',
          deviceLabel: Platform.OS === 'ios' ? 'CreditCompass iOS App' : 'CreditCompass Android App',
        });
      } catch {
        // Non-blocking: Security & Privacy retries when opened.
      }
    })();
  }, [session]);

  return null;
}

function RootLayout() {
  const { fontsLoaded, fontError } = useStitchFonts();
  const ready = fontsLoaded || Boolean(fontError);
  return (
    <ThemeProvider>
      <AuthProvider>
        <PushCoordinator />
        <SessionHeartbeatCoordinator />
        <AppNavigator ready={ready} />
      </AuthProvider>
    </ThemeProvider>
  );
}

export default Sentry.wrap(RootLayout);

export function ErrorBoundary({ error, retry }: { error: Error; retry: () => void }) {
  useEffect(() => {
    reportMobileError('runtime');
    Sentry.captureException(error);
  }, [error]);

  return (
    <View style={styles.errorRoot}>
      <ErrorState
        kind="generic"
        title="CreditCompass is temporarily unavailable"
        message="Your information is safe. Please try again."
        actionLabel="Try again"
        onAction={retry}
      />
    </View>
  );
}

const styles = createThemedStyles((colors) => StyleSheet.create({
  boot: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 10,
  },
  bootMark: {
    width: 56,
    height: 56,
    borderRadius: 18,
    alignItems: 'center',
    justifyContent: 'center',
  },
  bootBrand: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  errorRoot: {
    flex: 1,
    justifyContent: 'center',
    padding: 16,
    backgroundColor: colors.lightBackground,
  },
}));
