import { useCallback, useEffect, useRef, useState } from 'react';
import { Pressable, StyleSheet, Switch, View } from 'react-native';
import type { NotificationPreferencesDto } from '@creditcompass/contracts';
import {
  Button,
  Card,
  InlineAlert,
  LoadingState,
  StitchText,
} from '../../components/stitch';
import { getApiErrorMessage, useMobileApiClient } from '../../lib/api';
import { useAuth } from '../../lib/auth-context';
import {
  getPushPermissionStatus,
  loadStoredRegistration,
  maskPushToken,
  pushPlatform,
  registerForPushNotifications,
  unregisterStoredPushToken,
} from '../../lib/push';
import { createThemedStyles, stitchColors, stitchLayout } from '../../theme/stitch';

type PreferenceField = 'inAppEnabled' | 'emailEnabled' | 'pushEnabled';

export function NotificationPreferencesPanel() {
  const { session, user } = useAuth();
  const client = useMobileApiClient();
  const [prefs, setPrefs] = useState<NotificationPreferencesDto | null>(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [pushBusy, setPushBusy] = useState(false);
  const [pushEnabled, setPushEnabled] = useState(false);
  const [pushToken, setPushToken] = useState<string | null>(null);
  const [permission, setPermission] = useState<'granted' | 'denied' | 'undetermined'>('undetermined');
  const [notice, setNotice] = useState<string | null>(null);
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
      const loaded = await client.getNotificationPreferences();
      if (seq === loadSeq.current) setPrefs(loaded);
    } catch (err) {
      if (seq === loadSeq.current) setError(getApiErrorMessage(err, 'Unable to load notification preferences.'));
    } finally {
      if (seq === loadSeq.current) setLoading(false);
    }
  }, [client, session]);

  useEffect(() => { void load(); }, [load]);

  useEffect(() => {
    if (!session || !user) {
      setPushEnabled(false);
      setPushToken(null);
      return;
    }
    let mounted = true;
    void (async () => {
      const [stored, status] = await Promise.all([loadStoredRegistration(), getPushPermissionStatus()]);
      if (!mounted) return;
      setPermission(status);
      const active = Boolean(stored && stored.userId === user.id && status === 'granted');
      setPushEnabled(active);
      setPushToken(active && stored ? maskPushToken(stored.token) : null);
    })();
    return () => { mounted = false; };
  }, [session, user]);

  async function togglePreference(field: PreferenceField) {
    if (!prefs || saving) return;
    setSaving(true);
    setError(null);
    try {
      const updated = await client.updateNotificationPreferences({ [field]: !prefs[field] });
      setPrefs(updated);
    } catch (err) {
      setError(getApiErrorMessage(err, 'Unable to update preferences.'));
    } finally {
      setSaving(false);
    }
  }

  async function enablePush() {
    if (!user || pushBusy) return;
    setPushBusy(true);
    setError(null);
    setNotice(null);
    try {
      const result = await registerForPushNotifications(client, user.id, { requestPermission: true });
      if (result.status === 'registered') {
        setPushEnabled(true);
        setPushToken(maskPushToken(result.token));
        setPermission('granted');
        setNotice('Push enabled on this device. Alerts remain generic and never include balances or account numbers.');
      } else if (result.status === 'denied') {
        setPermission('denied');
        setPushEnabled(false);
        setError('Notifications are blocked for CreditCompass. Enable them in Android settings, then try again.');
      } else {
        setPushEnabled(false);
        setError('Remote push is unavailable in this build or device context. In-app alerts remain available.');
      }
    } catch (err) {
      setError(getApiErrorMessage(err, 'Unable to register push for this device.'));
    } finally {
      setPushBusy(false);
    }
  }

  async function disablePush() {
    if (pushBusy) return;
    setPushBusy(true);
    setError(null);
    setNotice(null);
    try {
      const removed = await unregisterStoredPushToken(client, { keepStoredOnFailure: true });
      if (removed) {
        setPushEnabled(false);
        setPushToken(null);
        setNotice('Push disabled for this device.');
      } else {
        setError('Unable to disable push right now. Please try again.');
      }
    } finally {
      setPushBusy(false);
    }
  }

  if (loading && !prefs) return <View style={styles.body}><LoadingState label="Loading preferences…" /></View>;

  return (
    <View style={styles.body}>
      {error ? <InlineAlert message={error} tone="danger" /> : null}
      {notice ? <InlineAlert message={notice} tone="success" /> : null}

      <Card>
        <View style={styles.sectionHeader}>
          <StitchText variant="headlineSm">Push notifications</StitchText>
          <Pressable
            onPress={() => (pushEnabled ? void disablePush() : void enablePush())}
            disabled={pushBusy || pushPlatform() === 'web'}
            accessibilityRole="switch"
            accessibilityLabel="Push notifications"
            accessibilityState={{ checked: pushEnabled, disabled: pushBusy || pushPlatform() === 'web' }}
          >
            <Switch
              value={pushEnabled}
              disabled={pushBusy || pushPlatform() === 'web'}
              onValueChange={() => (pushEnabled ? void disablePush() : void enablePush())}
              trackColor={{ false: stitchColors.border, true: stitchColors.secondary }}
              thumbColor={stitchColors.lightSurface}
            />
          </Pressable>
        </View>
        <StitchText variant="bodySm" color={stitchColors.lightOnSurfaceVariant}>
          Master toggle for Android alerts. Permission: {permission}. {pushToken ? `Device ${pushToken}` : 'No registered device token.'}
        </StitchText>
        {permission === 'denied' ? (
          <Button label="Try Android permission again" variant="secondary" size="sm" onPress={() => void enablePush()} loading={pushBusy} />
        ) : null}
      </Card>

      <Card padded={false}>
        {prefs ? (
          <>
            {([
              ['inAppEnabled', 'In-app alerts'],
              ['emailEnabled', 'Email alerts'],
              ['pushEnabled', 'Push alerts'],
            ] as const).map(([field, label], index) => (
              <View key={field}>
                {index > 0 ? <View style={styles.divider} /> : null}
                <View style={styles.prefRow}>
                  <View style={styles.prefText}>
                    <StitchText variant="titleMd">{label}</StitchText>
                    <StitchText variant="bodySm" color={stitchColors.lightOnSurfaceVariant}>
                      {field === 'inAppEnabled'
                        ? 'Stored in-app reminders and status updates'
                        : field === 'emailEnabled'
                          ? 'Server delivery only when an email provider is configured'
                          : 'Device push after successful Android registration'}
                    </StitchText>
                  </View>
                  <Switch
                    value={prefs[field]}
                    disabled={saving}
                    onValueChange={() => void togglePreference(field)}
                    accessibilityRole="switch"
                    accessibilityLabel={label}
                    accessibilityState={{ checked: prefs[field], disabled: saving }}
                    trackColor={{ false: stitchColors.border, true: stitchColors.secondary }}
                    thumbColor={stitchColors.lightSurface}
                  />
                </View>
              </View>
            ))}
          </>
        ) : (
          <StitchText variant="bodyMd" color={stitchColors.lightOnSurfaceVariant}>Preferences unavailable.</StitchText>
        )}
      </Card>

      <StitchText variant="bodySm" color={stitchColors.lightOnSurfaceVariant}>
        Email and push delivery depend on server-side provider configuration. Unsupported category controls are not simulated in this build.
      </StitchText>
    </View>
  );
}

const styles = createThemedStyles((colors) => StyleSheet.create({
  body: { paddingHorizontal: 16, paddingBottom: 32, gap: 12 },
  sectionHeader: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 12 },
  divider: { height: 1, backgroundColor: colors.lightOutlineVariant, marginHorizontal: 16 },
  prefRow: { minHeight: 64, flexDirection: 'row', alignItems: 'center', gap: 12, paddingHorizontal: 16, paddingVertical: 10 },
  prefText: { flex: 1, gap: 2 },
}));
