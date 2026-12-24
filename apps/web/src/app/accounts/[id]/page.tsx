'use client';

import { useCallback, useEffect, useState, type FormEvent } from 'react';
import Link from 'next/link';
import { useParams, useRouter } from 'next/navigation';
import type { BalanceSnapshotDto, CreditAccountDto } from '@creditcompass/contracts';
import { createMoneyPaise, formatINR, formatIndianDate, isRevolvingAccount } from '@creditcompass/domain';
import { AppShell } from '@/components/AppShell';
import { createWebApiClient, getWebApiErrorMessage } from '@/lib/api';

function paiseToRupeeInput(paise: string | null): string {
  if (paise === null) return '';
  const n = BigInt(paise);
  const whole = n / 100n;
  const frac = n % 100n;
  return frac === 0n ? whole.toString() : `${whole}.${frac.toString().padStart(2, '0')}`;
}

function rupeesToPaiseString(input: string): string | null {
  const t = input.trim();
  if (!/^\d+(\.\d{1,2})?$/.test(t)) return null;
  const [w, f = ''] = t.split('.');
  return (BigInt(w) * 100n + BigInt(f.padEnd(2, '0'))).toString();
}

export default function AccountDetailsPage() {
  const params = useParams<{ id: string }>();
  const router = useRouter();
  const id = params.id;

  const [account, setAccount] = useState<CreditAccountDto | null>(null);
  const [snapshots, setSnapshots] = useState<BalanceSnapshotDto[]>([]);
  const [balanceInput, setBalanceInput] = useState('');
  const [limitInput, setLimitInput] = useState('');
  const [effectiveDate, setEffectiveDate] = useState(() => new Date().toISOString().slice(0, 10));
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [message, setMessage] = useState<string | null>(null);

  const client = createWebApiClient();

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const [acct, snaps] = await Promise.all([
        client.getCreditAccount(id),
        client.listAccountSnapshots(id),
      ]);
      setAccount(acct);
      setSnapshots(snaps);
      setBalanceInput(paiseToRupeeInput(acct.outstandingBalancePaise));
      setLimitInput(paiseToRupeeInput(acct.creditLimitPaise));
    } catch (err) {
      setError(getWebApiErrorMessage(err, 'Unable to load account details.'));
    } finally {
      setLoading(false);
    }
  }, [id]);

  useEffect(() => {
    void load();
  }, [load]);

  async function handleUpdate(e: FormEvent) {
    e.preventDefault();
    if (!account) return;
    setError(null);
    setMessage(null);
    const bal = rupeesToPaiseString(balanceInput);
    if (!bal) {
      setError('Enter a valid non-negative balance in INR.');
      return;
    }
    const revolving = isRevolvingAccount(account.accountType);
    const lim = revolving && limitInput.trim() ? rupeesToPaiseString(limitInput) : null;

    setSaving(true);
    try {
      await client.updateCreditAccount(account.id, {
        outstandingBalancePaise: bal,
        creditLimitPaise: revolving ? lim : undefined,
        effectiveDate,
        expectedVersion: account.version,
      });
      setMessage('Account updated and dated balance snapshot saved.');
      await load();
    } catch (err) {
      setError(getWebApiErrorMessage(err, 'Unable to update account.'));
    } finally {
      setSaving(false);
    }
  }

  async function toggleArchive() {
    if (!account) return;
    const nextStatus = account.accountStatus === 'archived' ? 'active' : 'archived';
    setSaving(true);
    setError(null);
    try {
      await client.updateCreditAccount(account.id, {
        accountStatus: nextStatus,
        expectedVersion: account.version,
      });
      setMessage(nextStatus === 'archived' ? 'Account archived.' : 'Account restored.');
      await load();
    } catch (err) {
      setError(getWebApiErrorMessage(err, 'Unable to update status.'));
    } finally {
      setSaving(false);
    }
  }

  async function handleDelete() {
    if (!account) return;
    if (!window.confirm(`Permanently delete "${account.displayName}" and its balance history?`)) return;
    setSaving(true);
    try {
      await client.deleteCreditAccount(account.id);
      router.push('/accounts');
    } catch (err) {
      setError(getWebApiErrorMessage(err, 'Unable to delete account.'));
      setSaving(false);
    }
  }

  return (
    <AppShell
      title={account?.displayName ?? 'Account Details'}
      subtitle={account?.providerName ?? 'Credit account details & dated balance snapshots'}
    >
      <Link href="/accounts" className="font-label text-label-md text-secondary-text hover:underline self-start">
        ← Back to Credit Accounts
      </Link>

      {loading ? (
        <p className="font-body text-body-md text-on-surface-variant">Loading account…</p>
      ) : !account ? (
        <p role="alert" className="font-body text-body-md text-danger">{error ?? 'Account not found.'}</p>
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-lg">
          {/* Edit Form & Summary */}
          <section className="lg:col-span-7 bg-surface border border-border rounded-lg p-lg flex flex-col gap-md">
            <div className="flex flex-wrap items-center justify-between gap-sm">
              <div className="flex items-center gap-xs">
                <span className="font-headline text-headline-lg text-primary tabular-nums">
                  {formatINR(createMoneyPaise(BigInt(account.outstandingBalancePaise)))}
                </span>
                {account.isSample && (
                  <span className="px-2 py-0.5 rounded-full bg-warning-container text-on-warning-container font-label text-label-md">
                    SAMPLE DATA
                  </span>
                )}
              </div>
              <span className="font-label text-label-md capitalize px-sm py-xs rounded-full bg-primary-container text-on-primary-container">
                {account.accountStatus} · v{account.version}
              </span>
            </div>

            {account.utilisationPercent !== null && (
              <div className="flex flex-col gap-xs">
                <div className="flex justify-between font-label text-label-md">
                  <span className="text-on-surface-variant">Revolving Utilisation</span>
                  <span className={account.isOverLimit ? 'text-danger' : 'text-on-surface'}>
                    {account.utilisationPercent}%
                  </span>
                </div>
                <div className="w-full h-2.5 rounded-full bg-surface-container-low overflow-hidden">
                  <div
                    className={`h-full rounded-full ${
                      account.isOverLimit ? 'bg-danger' : account.utilisationPercent >= 30 ? 'bg-warning' : 'bg-secondary'
                    }`}
                    style={{ width: `${Math.min(100, account.utilisationPercent)}%` }}
                  />
                </div>
              </div>
            )}

            <form onSubmit={(e) => void handleUpdate(e)} className="flex flex-col gap-md pt-sm border-t border-border">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-md">
                <label className="flex flex-col gap-xs">
                  <span className="font-label text-label-md text-on-surface">Update balance (₹)</span>
                  <input
                    required
                    inputMode="decimal"
                    value={balanceInput}
                    onChange={(e) => setBalanceInput(e.target.value)}
                    className="rounded border border-border bg-surface px-md py-sm text-body-md tabular-nums"
                  />
                </label>

                {isRevolvingAccount(account.accountType) && (
                  <label className="flex flex-col gap-xs">
                    <span className="font-label text-label-md text-on-surface">Credit limit (₹)</span>
                    <input
                      inputMode="decimal"
                      value={limitInput}
                      onChange={(e) => setLimitInput(e.target.value)}
                      className="rounded border border-border bg-surface px-md py-sm text-body-md tabular-nums"
                    />
                  </label>
                )}
              </div>

              <label className="flex flex-col gap-xs max-w-xs">
                <span className="font-label text-label-md text-on-surface">Snapshot date</span>
                <input
                  type="date"
                  value={effectiveDate}
                  onChange={(e) => setEffectiveDate(e.target.value)}
                  className="rounded border border-border bg-surface px-md py-sm text-body-md"
                />
              </label>

              {error && (
                <p role="alert" className="font-body text-body-sm text-danger bg-danger-container px-sm py-xs rounded">
                  {error}
                </p>
              )}
              {message && (
                <p role="status" className="font-body text-body-sm text-on-success-container bg-success-container px-sm py-xs rounded">
                  {message}
                </p>
              )}

              <div className="flex flex-wrap items-center gap-sm">
                <button
                  type="submit"
                  disabled={saving}
                  className="px-lg py-sm rounded bg-primary text-on-primary font-label text-label-lg hover:opacity-95 disabled:opacity-60"
                >
                  {saving ? 'Saving…' : 'Update balance'}
                </button>
                <button
                  type="button"
                  disabled={saving}
                  onClick={() => void toggleArchive()}
                  className="px-md py-sm rounded border border-border bg-surface text-on-surface font-label text-label-lg hover:bg-background"
                >
                  {account.accountStatus === 'archived' ? 'Restore account' : 'Archive account'}
                </button>
                <button
                  type="button"
                  disabled={saving}
                  onClick={() => void handleDelete()}
                  className="px-md py-sm rounded border border-border bg-surface text-danger font-label text-label-lg hover:bg-danger-container"
                >
                  Delete
                </button>
              </div>
            </form>
          </section>

          {/* Balance Snapshot History */}
          <section className="lg:col-span-5 bg-surface border border-border rounded-lg p-lg flex flex-col gap-md">
            <div>
              <h2 className="font-title text-title-md text-primary">Balance History</h2>
              <p className="font-body text-body-sm text-on-surface-variant">
                Dated user-entered snapshots (same-day updates overwrite only that day).
              </p>
            </div>
            {snapshots.length === 0 ? (
              <p className="font-body text-body-sm text-on-surface-variant">No snapshots yet.</p>
            ) : (
              <ul className="divide-y divide-border">
                {snapshots.map((snap) => (
                  <li key={snap.id} className="py-sm flex items-center justify-between text-body-md">
                    <span className="text-on-surface-variant">{formatIndianDate(`${snap.effectiveDate}T00:00:00.000Z`)}</span>
                    <div className="flex items-center gap-xs">
                      <span className="font-medium text-on-surface tabular-nums">
                        {formatINR(createMoneyPaise(BigInt(snap.balancePaise)))}
                      </span>
                      <span className="text-body-sm text-on-surface-variant">({snap.source})</span>
                    </div>
                  </li>
                ))}
              </ul>
            )}
          </section>
        </div>
      )}
    </AppShell>
  );
}
