'use client';

import { useCallback, useEffect, useState } from 'react';
import { ApiClientError, createApiClient } from '@creditcompass/api-client';
import type { PingResponse } from '@creditcompass/contracts';
import { colors, radius, spacing } from '@creditcompass/design-tokens';

type ViewState =
  | { status: 'loading' }
  | { status: 'loaded'; data: PingResponse }
  | { status: 'error'; code: string; message: string };

const API_BASE_URL = process.env.NEXT_PUBLIC_API_BASE_URL ?? 'http://127.0.0.1:4000';
const client = createApiClient({ baseUrl: API_BASE_URL, timeoutMs: 10_000, retries: 1 });

export function ApiStatusCard() {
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

  const badgeColor =
    state.status === 'loading'
      ? colors.status.info
      : state.status === 'error'
        ? colors.status.danger
        : state.data.database === 'ready'
          ? colors.status.positive
          : colors.status.warning;

  return (
    <section
      style={{
        marginTop: spacing.md,
        padding: spacing.md,
        borderRadius: radius.md,
        border: `1px solid ${colors.surface.border}`,
        backgroundColor: colors.surface.light,
      }}
    >
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: spacing.sm }}>
        <strong style={{ color: colors.navy[900] }}>API Connection (Walking Skeleton)</strong>
        <span style={{ color: badgeColor, fontWeight: 600, fontSize: 13 }}>
          {state.status === 'loading' && 'Checking…'}
          {state.status === 'error' && `Unavailable (${state.code})`}
          {state.status === 'loaded' &&
            (state.data.database === 'ready' ? 'API & DB Ready' : 'API Up · DB Unavailable')}
        </span>
      </div>

      {state.status === 'loaded' && (
        <p style={{ marginBottom: 0, color: colors.text.secondary, fontSize: 14 }}>
          {state.data.service} v{state.data.version} · {state.data.defaults.country} /{' '}
          {state.data.defaults.currency} ({state.data.defaults.locale}) · Score{' '}
          {state.data.scoreRange.min}–{state.data.scoreRange.max}
        </p>
      )}

      {state.status === 'error' && (
        <p style={{ marginBottom: 0, color: colors.text.muted, fontSize: 13 }}>{state.message}</p>
      )}

      <button
        type="button"
        onClick={() => void checkPing()}
        style={{
          marginTop: spacing.sm,
          padding: `${spacing.xs}px ${spacing.sm}px`,
          borderRadius: radius.sm,
          border: `1px solid ${colors.navy[700]}`,
          backgroundColor: colors.navy[900],
          color: colors.text.inverse,
          cursor: 'pointer',
          fontSize: 13,
        }}
      >
        Retry Ping
      </button>
    </section>
  );
}
