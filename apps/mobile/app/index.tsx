import { useCallback, useEffect, useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { ApiClientError, createApiClient } from '@creditcompass/api-client';
import type { PingResponse } from '@creditcompass/contracts';
import { INDIA_DEFAULTS, SCORE_RANGE } from '@creditcompass/domain';
import { colors, radius, spacing } from '@creditcompass/design-tokens';

type ViewState =
  | { status: 'loading' }
  | { status: 'loaded'; data: PingResponse }
  | { status: 'error'; code: string; message: string };

const API_BASE_URL = process.env.EXPO_PUBLIC_API_BASE_URL ?? 'http://10.0.2.2:4000';
const client = createApiClient({ baseUrl: API_BASE_URL, timeoutMs: 10_000, retries: 1 });

export default function IndexScreen() {
  const [state, setState] = useState<ViewState>({ status: 'loading' });

  const checkPing = useCallback(async () => {
    setState({ status: 'loading' });
    try {
      const data = await client.ping();
      setState({ status: 'loaded', data });
    } catch (err) {
      if (err instanceof ApiClientError) {
        setState({ status: 'error', code: err.code, message: err.message });
      } else {
        setState({ status: 'error', code: 'NETWORK_ERROR', message: 'Unable to reach API' });
      }
    }
  }, []);

  useEffect(() => {
    void checkPing();
  }, [checkPing]);

  const statusColor =
    state.status === 'loading'
      ? colors.status.info
      : state.status === 'error'
        ? colors.status.danger
        : state.data.database === 'ready'
          ? colors.status.positive
          : colors.status.warning;

  return (
    <View style={styles.container}>
      <View style={styles.card}>
        <Text style={styles.title}>CreditCompass</Text>
        <Text style={styles.subtitle}>
          Understand your credit. Navigate towards better credit health.
        </Text>
        <Text style={styles.meta}>
          {INDIA_DEFAULTS.country} · {INDIA_DEFAULTS.currency} ({INDIA_DEFAULTS.currencySymbol}) ·{' '}
          {INDIA_DEFAULTS.locale} · Score {SCORE_RANGE.min}–{SCORE_RANGE.max}
        </Text>

        <View style={styles.statusBox}>
          <Text style={[styles.statusLabel, { color: statusColor }]}>
            {state.status === 'loading' && 'Checking API…'}
            {state.status === 'error' && `Unavailable (${state.code})`}
            {state.status === 'loaded' &&
              (state.data.database === 'ready' ? 'API & DB Ready' : 'API Up · DB Unavailable')}
          </Text>

          {state.status === 'loaded' && (
            <Text style={styles.meta}>
              {state.data.service} v{state.data.version} · {state.data.defaults.timezone}
            </Text>
          )}

          {state.status === 'error' && <Text style={styles.meta}>{state.message}</Text>}

          <Pressable style={styles.button} onPress={() => void checkPing()}>
            <Text style={styles.buttonText}>Retry Ping</Text>
          </Pressable>
        </View>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: colors.surface.light,
    padding: spacing.lg,
    justifyContent: 'center',
  },
  card: {
    backgroundColor: colors.surface.card,
    borderColor: colors.surface.border,
    borderWidth: 1,
    borderRadius: radius.lg,
    padding: spacing.lg,
    gap: spacing.sm,
  },
  title: {
    color: colors.navy[900],
    fontSize: 24,
    fontWeight: '700',
  },
  subtitle: {
    color: colors.text.secondary,
    fontSize: 15,
  },
  meta: {
    color: colors.text.muted,
    fontSize: 13,
  },
  statusBox: {
    marginTop: spacing.sm,
    padding: spacing.md,
    borderRadius: radius.md,
    borderWidth: 1,
    borderColor: colors.surface.border,
    backgroundColor: colors.surface.light,
    gap: spacing.xs,
  },
  statusLabel: {
    fontSize: 14,
    fontWeight: '600',
  },
  button: {
    marginTop: spacing.xs,
    alignSelf: 'flex-start',
    paddingVertical: spacing.xs,
    paddingHorizontal: spacing.sm,
    borderRadius: radius.sm,
    backgroundColor: colors.navy[900],
  },
  buttonText: {
    color: colors.text.inverse,
    fontSize: 13,
    fontWeight: '600',
  },
});
