'use client';

import { useCallback, useEffect, useMemo, useState } from 'react';
import type { ActiveSessionDto } from '@creditcompass/contracts';
import { Icon } from '@/components/StitchUI';
import { MfaChallengeDialog } from '@/components/MfaChallengeDialog';
import { MfaSetupDialog } from '@/components/MfaSetupDialog';
import { createWebApiClient } from '@/lib/api';
import {
  disableTotp,
  getMfaStatus,
  mfaErrorMessage,
  needsMfaChallenge,
  type MfaStatus,
} from '@/lib/mfa';
import { getSupabaseBrowserClient } from '@/lib/supabase/client';

const WEB_DEVICE_KEY_STORAGE = 'cc_web_device_session_key_v1';

function getOrCreateWebDeviceKey(): string {
  if (typeof window === 'undefined') return 'web-ssr';
  try {
    const existing = window.localStorage.getItem(WEB_DEVICE_KEY_STORAGE);
    if (existing && existing.length >= 8) return existing;
    const generated = `web-${Date.now()}-${Math.random().toString(36).slice(2, 12)}`;
    window.localStorage.setItem(WEB_DEVICE_KEY_STORAGE, generated);
    return generated;
  } catch {
    return 'web-browser-fallback';
  }
}

interface BrowserSessionInfo {
  browser: string;
  platform: string;
  signedInAt: string | null;
}

function describeBrowser(userAgent: string): { browser: string; platform: string } {
  const ua = userAgent || '';
  let browser = 'Web browser';
  if (/Edg\//.test(ua)) browser = 'Microsoft Edge';
  else if (/OPR\//.test(ua)) browser = 'Opera';
  else if (/Chrome\//.test(ua) && !/Chromium\//.test(ua)) browser = 'Chrome';
  else if (/Firefox\//.test(ua)) browser = 'Firefox';
  else if (/Safari\//.test(ua) && !/Chrome\//.test(ua)) browser = 'Safari';

  let platform = 'Desktop';
  if (/Android/i.test(ua)) platform = 'Android';
  else if (/iPhone|iPad|iPod/i.test(ua)) platform = 'iOS / iPadOS';
  else if (/Windows/i.test(ua)) platform = 'Windows';
  else if (/Mac OS X|Macintosh/i.test(ua)) platform = 'macOS';
  else if (/Linux/i.test(ua)) platform = 'Linux';

  return { browser, platform };
}

/** Web Security & Privacy panel: authenticator-app 2FA + current browser session only. */
export function SecurityPrivacyPanel({ email }: { email?: string | null }) {
  const supabase = useMemo(() => getSupabaseBrowserClient(), []);
  const [status, setStatus] = useState<MfaStatus | null>(null);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [message, setMessage] = useState<string | null>(null);
  const [setupOpen, setSetupOpen] = useState(false);
  const [challengeOpen, setChallengeOpen] = useState(false);
  const [sessionInfo, setSessionInfo] = useState<BrowserSessionInfo>({
    browser: 'Web browser',
    platform: 'Desktop',
    signedInAt: null,
  });
  const [activeSessions, setActiveSessions] = useState<ActiveSessionDto[]>([]);
  const [thisDeviceKey, setThisDeviceKey] = useState<string | null>(null);
  const [removingSessionId, setRemovingSessionId] = useState<string | null>(null);

  const load = useCallback(async () => {
    if (!supabase) {
      setLoading(false);
      return;
    }
    setError(null);
    try {
      const next = await getMfaStatus(supabase);
      setStatus(next);
      const { data } = await supabase.auth.getSession();
      const session = data.session;
      const description = describeBrowser(typeof navigator !== 'undefined' ? navigator.userAgent : '');
      setSessionInfo({
        ...description,
        signedInAt: session?.user?.last_sign_in_at ?? null,
      });
      if (session?.access_token) {
        try {
          const deviceKey = getOrCreateWebDeviceKey();
          setThisDeviceKey(deviceKey);
          const apiClient = createWebApiClient({ getAccessToken: () => session.access_token });
          const synced = await apiClient.heartbeatSession({
            deviceKey,
            platform: 'web',
            deviceLabel: `${description.browser} · ${description.platform}`,
          });
          setActiveSessions(synced);
        } catch (syncErr) {
          setError(
            syncErr instanceof Error
              ? `Unable to sync active devices: ${syncErr.message}`
              : 'Unable to sync active devices right now.',
          );
        }
      }
    } catch (err) {
      setError(mfaErrorMessage(err, 'Unable to load your security settings. Please try again.'));
    } finally {
      setLoading(false);
    }
  }, [supabase]);

  useEffect(() => {
    void load();
  }, [load]);

  const verifiedFactors = useMemo(
    () => (status?.factors ?? []).filter((factor) => factor.status === 'verified'),
    [status],
  );
  const mfaEnabled = verifiedFactors.length > 0;
  const aal2 = status?.currentLevel === 'aal2';
  const verifiedForChallenge = status ? needsMfaChallenge(status) : false;

  async function handleToggleMfa() {
    setError(null);
    setMessage(null);
    if (!supabase || !status) return;

    if (!mfaEnabled) {
      setSetupOpen(true);
      return;
    }

    if (!aal2) {
      setChallengeOpen(true);
      setMessage('Verify with your authenticator app first, then you can turn off two-factor authentication.');
      return;
    }

    const confirmed = window.confirm(
      'Turn off two-factor authentication? Your account will be protected by your password only until you set up an authenticator again.',
    );
    if (!confirmed) return;

    setBusy(true);
    try {
      for (const factor of status.factors) {
        await disableTotp(supabase, factor.id);
      }
      setMessage('Two-factor authentication is now off.');
      await load();
    } catch (err) {
      setError(mfaErrorMessage(err, 'Unable to turn off two-factor authentication. Please try again.'));
    } finally {
      setBusy(false);
    }
  }

  const signedInLabel = sessionInfo.signedInAt
    ? new Intl.DateTimeFormat('en-IN', { dateStyle: 'medium', timeStyle: 'short' }).format(
        new Date(sessionInfo.signedInAt),
      )
    : 'Active now';

  const statusTitle = loading
    ? 'Checking your security…'
    : mfaEnabled && aal2
      ? 'Account protected'
      : mfaEnabled
        ? 'Two-factor authentication is on'
        : 'Add a second layer of security';
  const statusDescription = loading
    ? 'Reviewing authenticator and session status.'
    : mfaEnabled && aal2
      ? 'Authenticator-app two-factor authentication is active for this session.'
      : mfaEnabled
        ? 'This session has not been verified with your authenticator app yet.'
        : 'Protect your account with a time-based code from an authenticator app. No SMS fallback.';

  return (
    <div className="flex flex-col gap-lg">
      {/* Status hero */}
      <section className="ocean-hero relative overflow-hidden rounded-2xl p-lg lg:p-xl flex flex-col md:flex-row md:items-center justify-between gap-lg">
        <div className="absolute -right-16 -top-20 w-64 h-64 rounded-full bg-sky/30 blur-3xl" aria-hidden="true" />
        <div className="relative flex items-start gap-md">
          <span className="inline-flex items-center justify-center w-14 h-14 rounded-full border border-white/25 bg-white/10 shrink-0 backdrop-blur-md">
            <Icon name={mfaEnabled ? 'verified_user' : 'shield'} className="text-[28px] text-white" />
          </span>
          <div className="flex flex-col gap-xs">
            <h2 className="font-headline text-headline-md text-white">{statusTitle}</h2>
            <p className="font-body text-body-md text-white/80 max-w-xl">{statusDescription}</p>
          </div>
        </div>
        <div className="relative flex items-center gap-sm flex-wrap">
          <span className="ocean-pill px-md py-xs font-label text-label-md">
            <Icon name={mfaEnabled ? 'lock' : 'lock_open'} className="text-[16px]" />
            {mfaEnabled ? (aal2 ? '2FA verified · AAL2' : '2FA on · verification needed') : '2FA off'}
          </span>
        </div>
      </section>

      {error && (
        <p role="alert" className="font-body text-body-sm text-on-danger-container bg-danger-container border border-danger/20 px-md py-sm rounded-xl">
          {error}
        </p>
      )}
      {message && (
        <p role="status" className="font-body text-body-sm text-on-primary-container bg-primary-container border border-secondary/20 px-md py-sm rounded-xl">
          {message}
        </p>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-lg">
        {/* Access & authentication */}
        <section className="lg:col-span-7 glass rounded-2xl overflow-hidden">
          <div className="px-lg pt-lg pb-md">
            <h2 className="font-headline text-headline-sm text-on-surface">Access &amp; authentication</h2>
            <p className="font-body text-body-sm text-on-surface-variant mt-1">
              One secure sign-in method, managed entirely through Supabase Auth.
            </p>
          </div>

          <div className="flex items-center gap-md px-lg py-lg border-t border-border/70">
            <span className="inline-flex items-center justify-center w-11 h-11 rounded-full bg-primary-container text-on-primary-container shrink-0">
              <Icon name="qr_code_2" className="text-[22px]" />
            </span>
            <div className="flex-1 min-w-0">
              <p className="font-label text-label-lg text-on-surface">Two-factor authentication</p>
              <p className="font-body text-body-sm text-on-surface-variant">
                {mfaEnabled
                  ? `${verifiedFactors[0]?.friendlyName ?? 'Authenticator app'} · TOTP codes every 30 seconds`
                  : 'Authenticator app (TOTP) only · no SMS fallback'}
              </p>
              {mfaEnabled && !aal2 && (
                <button
                  type="button"
                  onClick={() => setChallengeOpen(true)}
                  className="mt-sm inline-flex items-center gap-xs rounded-full bg-primary px-md py-xs min-h-[36px] font-label text-label-md text-on-primary"
                >
                  <Icon name="lock" className="text-[16px]" />
                  Verify this session
                </button>
              )}
            </div>
            <button
              type="button"
              role="switch"
              aria-checked={mfaEnabled}
              aria-label={mfaEnabled ? 'Turn off two-factor authentication' : 'Set up two-factor authentication'}
              disabled={loading || busy || !supabase}
              onClick={() => void handleToggleMfa()}
              className={`relative inline-flex h-8 w-14 shrink-0 items-center rounded-full border transition-colors disabled:opacity-50 ${
                mfaEnabled ? 'bg-primary border-primary' : 'bg-surface-container border-border'
              }`}
            >
              <span
                className={`inline-block h-6 w-6 rounded-full bg-white shadow-sm transition-transform ${
                  mfaEnabled ? 'translate-x-7' : 'translate-x-1'
                }`}
                aria-hidden="true"
              />
            </button>
          </div>

          {mfaEnabled && status?.factors.some((factor) => factor.status === 'unverified') && (
            <div className="px-lg py-md border-t border-border/70 font-body text-body-sm text-on-surface-variant">
              An unfinished enrollment was found. Turn 2FA off and on again to replace it with a fresh QR code.
            </div>
          )}

          <div className="flex items-start gap-sm px-lg py-md border-t border-border/70 bg-surface-container-low/50">
            <Icon name="info" className="text-[18px] text-secondary-text mt-0.5 shrink-0" />
            <p className="font-body text-body-sm text-on-surface-variant">
              CreditCompass uses authenticator-app codes only. We never send one-time codes by SMS, and this
              browser does not store a passkey or fingerprint. Fingerprint app lock is available on the
              CreditCompass Android app.
            </p>
          </div>
        </section>

        {/* Active sessions */}
        <section className="lg:col-span-5 glass rounded-2xl overflow-hidden">
          <div className="px-lg pt-lg pb-md flex items-start justify-between gap-md">
            <div>
              <h2 className="font-headline text-headline-sm text-on-surface">Active sessions</h2>
              <p className="font-body text-body-sm text-on-surface-variant mt-1">
                Synced across your signed-in Web and mobile devices.
              </p>
            </div>
            <span className="shrink-0 rounded-full bg-primary-container px-sm py-xs font-label text-label-md text-on-primary-container">
              {activeSessions.length > 0 ? activeSessions.length : 1} active
            </span>
          </div>
          {activeSessions.length === 0 ? (
            <div className="px-lg py-lg border-t border-border/70 flex items-start gap-md">
              <span className="inline-flex items-center justify-center w-11 h-11 rounded-full bg-primary-container text-on-primary-container shrink-0">
                <Icon name="laptop_mac" className="text-[22px]" />
              </span>
              <div className="flex-1 min-w-0">
                <p className="font-label text-label-lg text-on-surface truncate">
                  {sessionInfo.browser} · {sessionInfo.platform}
                </p>
                <p className="font-body text-body-sm text-on-surface-variant">
                  {email ? `${email} · ` : ''}
                  {signedInLabel}
                </p>
              </div>
              <span className="shrink-0 rounded-full bg-primary-container px-sm py-xs font-label text-label-md text-on-primary-container">
                This browser
              </span>
            </div>
          ) : (
            activeSessions.map((item) => {
              const isCurrent = thisDeviceKey !== null && item.deviceKey === thisDeviceKey;
              const lastActive = new Intl.DateTimeFormat('en-IN', {
                dateStyle: 'medium',
                timeStyle: 'short',
              }).format(new Date(item.lastActiveAt));
              const iconName = item.platform === 'web' ? 'laptop_mac' : 'smartphone';
              return (
                <div key={item.id} className="px-lg py-lg border-t border-border/70 flex items-start gap-md">
                  <span className="inline-flex items-center justify-center w-11 h-11 rounded-full bg-primary-container text-on-primary-container shrink-0">
                    <Icon name={iconName} className="text-[22px]" />
                  </span>
                  <div className="flex-1 min-w-0">
                    <p className="font-label text-label-lg text-on-surface truncate">
                      {item.deviceLabel}
                    </p>
                    <p className="font-body text-body-sm text-on-surface-variant">
                      {item.platform.toUpperCase()} · Last active {lastActive}
                    </p>
                  </div>
                  {isCurrent ? (
                    <span className="shrink-0 rounded-full bg-primary-container px-sm py-xs font-label text-label-md text-on-primary-container">
                      This browser
                    </span>
                  ) : (
                    <button
                      type="button"
                      disabled={removingSessionId === item.id}
                      onClick={async () => {
                        if (!supabase) return;
                        const { data } = await supabase.auth.getSession();
                        const token = data.session?.access_token;
                        if (!token) return;
                        setRemovingSessionId(item.id);
                        try {
                          const apiClient = createWebApiClient({ getAccessToken: () => token });
                          await apiClient.removeActiveSession(item.id);
                          setActiveSessions((prev) => prev.filter((s) => s.id !== item.id));
                        } finally {
                          setRemovingSessionId(null);
                        }
                      }}
                      className="shrink-0 rounded-full border border-border px-sm py-xs font-label text-label-md text-on-surface hover:bg-surface-container-low disabled:opacity-60"
                    >
                      {removingSessionId === item.id ? 'Removing…' : 'Remove'}
                    </button>
                  )}
                </div>
              );
            })
          )}
          <div className="px-lg py-md border-t border-border/70 bg-surface-container-low/50">
            <p className="font-body text-body-sm text-on-surface-variant">
              To end this session, use Sign out from Settings or the sidebar. Signing out on this browser
              removes its stored session cookie.
            </p>
          </div>
        </section>
      </div>

      <MfaSetupDialog
        open={setupOpen}
        onClose={() => setSetupOpen(false)}
        onCompleted={async () => {
          setMessage('Two-factor authentication is on. This session is now verified with your authenticator.');
          await load();
        }}
      />

      <MfaChallengeDialog
        open={challengeOpen}
        factors={verifiedFactors}
        onClose={() => setChallengeOpen(false)}
        onVerified={async () => {
          setMessage('Session verified with your authenticator app.');
          await load();
        }}
      />
    </div>
  );
}
