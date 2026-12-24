import { useCallback, useEffect, useRef } from 'react';
import { Stack, useRouter, type Href } from 'expo-router';
import { ActivityIndicator, StyleSheet, View } from 'react-native';
import { StatusBar } from 'expo-status-bar';
import { BrandMark, ErrorState, StitchText } from '../src/components/stitch';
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
import { stitchColors } from '../src/theme/stitch';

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
  { name: 'onboarding', animation: 'fade' },
  { name: 'onboarding-intro' },
  { name: 'onboarding-goals' },
  { name: 'onboarding-profile' },
  { name: 'onboarding-complete' },
  { name: 'dashboard', animation: 'fade' },
  { name: 'health' },
  { name: 'health-assessment' },
  { name: 'recommendations' },
  { name: 'recommendation-details' },
  { name: 'actions' },
  { name: 'reminders' },
  { name: 'create-reminder' },
  { name: 'notifications' },
  { name: 'notification-preferences' },
  { name: 'academy' },
  { name: 'article-details' },
  { name: 'coach' },
  { name: 'coach-chat' },
  { name: 'accounts' },
  { name: 'add-account' },
  { name: 'account-details' },
  { name: 'scores' },
  { name: 'report' },
  { name: 'report-issues' },
  { name: 'profile' },
  { name: 'settings' },
  { name: 'help' },
  { name: 'ui-states' },
  { name: '+not-found' },
];

export default function RootLayout() {
  const { fontsLoaded, fontError } = useStitchFonts();
  const ready = fontsLoaded || Boolean(fontError);
  return (
    <AuthProvider>
      <StatusBar style="dark" />
      <PushCoordinator />
      {ready ? (
        <Stack
          screenOptions={{
            headerShown: false,
            contentStyle: { backgroundColor: stitchColors.lightBackground },
            animation: 'slide_from_right',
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
      ) : (
        <View style={styles.boot} accessibilityLabel="Loading CreditCompass">
          <View style={styles.bootMark}>
            <ActivityIndicator color={stitchColors.lightOnPrimary} />
          </View>
          <View style={styles.bootBrand}>
            <BrandMark size={30} />
            <StitchText variant="headlineMd" color={stitchColors.lightPrimary}>
              CreditCompass
            </StitchText>
          </View>
        </View>
      )}
    </AuthProvider>
  );
}

export function ErrorBoundary({ error, retry }: { error: Error; retry: () => void }) {
  useEffect(() => {
    reportMobileError('runtime');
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

const styles = StyleSheet.create({
  boot: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 10,
    backgroundColor: stitchColors.lightSurface,
  },
  bootMark: {
    width: 56,
    height: 56,
    borderRadius: 18,
    backgroundColor: stitchColors.lightPrimary,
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
    backgroundColor: stitchColors.lightBackground,
  },
});
