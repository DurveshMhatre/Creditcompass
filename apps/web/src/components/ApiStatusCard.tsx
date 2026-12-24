'use client';

import { useCallback, useEffect, useState } from 'react';
import { ApiClientError } from '@creditcompass/api-client';
import type { PingResponse } from '@creditcompass/contracts';
import { Icon, stitchBtnSecondary, stitchChipDanger, stitchChipPrimary, stitchChipSuccess, stitchChipWarning } from '@/components/StitchUI';
import { createWebApiClient, getWebApiErrorMessage } from '@/lib/api';

type ViewState =
  | { status: 'loading' }
  | { status: 'loaded'; data: PingResponse }
  | { status: 'error'; code: string; message: string };

const client = createWebApiClient({ timeoutMs: 10_000, retries: 1 });

export function ApiStatusCard() {
  const [state, setState] = useState<ViewState>({ status: 'loading' });

  const checkPing = useCallback(async () => {
    setState({ status: 'loading' });
    try {
      const data = await client.ping();
      setState({ status: 'loaded', data });
    } catch (err) {
      if (err instanceof ApiClientError) {
        setState({
          status: 'error',
          code: err.code,
          message: getWebApiErrorMessage(err, 'Unable to reach API'),
        });
      } else {
        setState({
          status: 'error',
          code: 'NETWORK_ERROR',
          message: getWebApiErrorMessage(err, 'Unable to reach API'),
        });
      }
    }
  }, []);

  useEffect(() => {
    void checkPing();
  }, [checkPing]);

  return (
    <section className="bg-surface border border-border rounded-lg p-md flex flex-col gap-sm" aria-label="API connection status">
      <div className="flex flex-wrap justify-between items-center gap-sm">
        <div className="flex items-center gap-xs">
          <Icon name="cloud_sync" className="text-[20px] text-primary" />
          <strong className="font-label text-label-lg text-on-surface">API Connection</strong>
        </div>
        {state.status === 'loading' && <span className={stitchChipPrimary}>Checking…</span>}
        {state.status === 'error' && <span className={stitchChipDanger}>Unavailable ({state.code})</span>}
        {state.status === 'loaded' && (
          <span className={state.data.database === 'ready' ? stitchChipSuccess : stitchChipWarning}>
            {state.data.database === 'ready' ? 'API & DB Ready' : 'API Up · DB Unavailable'}
          </span>
        )}
      </div>

      {state.status === 'loaded' && (
        <p className="font-body text-body-sm text-on-surface-variant m-0">
          {state.data.service} v{state.data.version} · {state.data.defaults.country} / {state.data.defaults.currency} (
          {state.data.defaults.locale}) · Score {state.data.scoreRange.min}–{state.data.scoreRange.max}
        </p>
      )}

      {state.status === 'error' && <p className="font-body text-body-sm text-on-surface-variant m-0">{state.message}</p>}

      <div>
        <button type="button" onClick={() => void checkPing()} className={`${stitchBtnSecondary} !min-h-[36px] !py-xs`}>
          <Icon name="refresh" className="text-[16px]" />
          Retry Ping
        </button>
      </div>
    </section>
  );
}
