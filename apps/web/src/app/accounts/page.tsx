'use client';

import { useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import type { AggregateUtilisationDto, CreditAccountDto } from '@creditcompass/contracts';
import { createMoneyPaise, formatINR, isRevolvingAccount } from '@creditcompass/domain';
import { AppShell } from '@/components/AppShell';
import { createWebApiClient, getWebApiErrorMessage } from '@/lib/api';

const TYPE_LABELS: Record<string, string> = {
  credit_card: 'Credit Card',
  revolving_line: 'Revolving Line',
  personal_loan: 'Personal Loan',
  home_loan: 'Home Loan',
  vehicle_loan: 'Vehicle Loan',
  education_loan: 'Education Loan',
  other_loan: 'Other Loan',
};

export default function AccountsPage() {
  const [accounts, setAccounts] = useState<CreditAccountDto[]>([]);
  const [util, setUtil] = useState<AggregateUtilisationDto | null>(null);
  const [search, setSearch] = useState('');
  const [filterType, setFilterType] = useState<'all' | 'revolving' | 'loan'>('all');
  const [showArchived, setShowArchived] = useState(false);
  const [loading, setLoading] = useState(true);
  const [busySample, setBusySample] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const client = createWebApiClient();

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const [list, agg] = await Promise.all([
        client.listCreditAccounts(showArchived),
        client.getAggregateUtilisation(),
      ]);
      setAccounts(list);
      setUtil(agg);
    } catch (err) {
      setError(getWebApiErrorMessage(err, 'Unable to load credit accounts.'));
    } finally {
      setLoading(false);
    }
  }, [showArchived]);

  useEffect(() => {
    void load();
  }, [load]);

  async function addSampleAccounts() {
    setBusySample(true);
    setError(null);
    try {
      await client.createCreditAccount({
        accountType: 'credit_card',
        providerName: 'Demo Bank A',
        displayName: 'Sample Rewards Card',
        creditLimitPaise: '15000000',
        outstandingBalancePaise: '3600000',
        dueDay: 15,
        isSample: true,
        note: 'Fictional sample account — excluded from real utilisation.',
      });
      await client.createCreditAccount({
        accountType: 'personal_loan',
        providerName: 'Demo NBFC',
        displayName: 'Sample Personal Loan',
        outstandingBalancePaise: '24000000',
        emiAmountPaise: '950000',
        dueDay: 5,
        isSample: true,
        note: 'Fictional instalment loan sample.',
      });
      await load();
    } catch (err) {
      setError(getWebApiErrorMessage(err, 'Could not add sample accounts.'));
    } finally {
      setBusySample(false);
    }
  }

  async function resetSamples() {
    if (!window.confirm('Remove all SAMPLE DATA accounts?')) return;
    setBusySample(true);
    setError(null);
    try {
      await client.resetSampleAccounts();
      await load();
    } catch (err) {
      setError(getWebApiErrorMessage(err, 'Could not reset sample accounts.'));
    } finally {
      setBusySample(false);
    }
  }

  const hasSamples = accounts.some((a) => a.isSample);
  const filtered = accounts.filter((a) => {
    const matchesSearch =
      a.displayName.toLowerCase().includes(search.toLowerCase()) ||
      (a.providerName ?? '').toLowerCase().includes(search.toLowerCase());
    if (!matchesSearch) return false;
    if (filterType === 'revolving') return isRevolvingAccount(a.accountType);
    if (filterType === 'loan') return !isRevolvingAccount(a.accountType);
    return true;
  });

  return (
    <AppShell
      title="Credit Accounts"
      subtitle="Optional personal tracking for revolving cards and instalment loans in INR (₹)."
    >
      {/* Aggregate Revolving Utilisation Card */}
      <section className="bg-surface border border-border rounded-lg p-lg flex flex-col gap-sm">
        <div className="flex flex-wrap items-center justify-between gap-md">
          <div>
            <span className="font-label text-label-md text-on-surface-variant">
              Aggregate Revolving Utilisation (Personal Non-Sample Accounts Only)
            </span>
            <div className="flex items-baseline gap-sm mt-xs">
              <span className="font-headline text-headline-lg text-primary tabular-nums">
                {util?.percentage !== null && util?.percentage !== undefined ? `${util.percentage}%` : '—'}
              </span>
              {util && util.includedCount > 0 && (
                <span className="font-body text-body-md text-on-surface-variant tabular-nums">
                  {formatINR(createMoneyPaise(BigInt(util.totalBalancePaise)))} /{' '}
                  {formatINR(createMoneyPaise(BigInt(util.totalLimitPaise)))}
                </span>
              )}
            </div>
          </div>
          <Link
            href="/accounts/new"
            className="inline-flex items-center gap-sm px-md py-sm min-h-[40px] rounded bg-primary text-on-primary font-label text-label-lg hover:opacity-95"
          >
            <span className="material-symbols-outlined text-[18px]" aria-hidden="true">add</span>
            <span>Add account</span>
          </Link>
        </div>

        {util && util.percentage !== null && (
          <div className="w-full h-2.5 rounded-full bg-surface-container-low overflow-hidden">
            <div
              className={`h-full rounded-full ${
                util.isOverLimit ? 'bg-danger' : util.percentage >= 30 ? 'bg-warning' : 'bg-secondary'
              }`}
              style={{ width: `${Math.min(100, util.percentage)}%` }}
            />
          </div>
        )}

        <p className="font-body text-body-sm text-on-surface-variant">
          {util?.limitationNote ??
            'Revolving accounts only (instalment loans and SAMPLE DATA accounts are excluded).'}
        </p>
      </section>

      {/* Toolbar: Search, Filter, Archive, Sample controls */}
      <section className="bg-surface border border-border rounded-lg p-md flex flex-col md:flex-row md:items-center justify-between gap-md">
        <div className="relative flex-1 max-w-sm">
          <span className="material-symbols-outlined text-[18px] text-on-surface-variant absolute left-3 top-2.5 pointer-events-none" aria-hidden="true">search</span>
          <input
            type="search"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Filter by account or provider…"
            className="w-full rounded border border-border bg-background pl-10 pr-md py-xs text-body-md text-on-surface focus:border-secondary focus:bg-surface focus:outline-none focus:ring-1 focus:ring-secondary"
          />
        </div>

        <div className="flex flex-wrap items-center gap-sm">
          <select
            value={filterType}
            onChange={(e) => setFilterType(e.target.value as 'all' | 'revolving' | 'loan')}
            className="rounded border border-border bg-surface px-md py-xs text-body-md text-on-surface"
          >
            <option value="all">All types ({accounts.length})</option>
            <option value="revolving">Revolving credit</option>
            <option value="loan">Instalment loans</option>
          </select>

          <label className="inline-flex items-center gap-xs font-label text-label-md text-on-surface-variant cursor-pointer">
            <input
              type="checkbox"
              checked={showArchived}
              onChange={(e) => setShowArchived(e.target.checked)}
              className="rounded border-border"
            />
            Show archived
          </label>

          {hasSamples ? (
            <button
              type="button"
              disabled={busySample}
              onClick={() => void resetSamples()}
              className="px-sm py-xs rounded border border-border bg-surface text-danger font-label text-label-md hover:bg-danger-container"
            >
              Remove sample data
            </button>
          ) : (
            <button
              type="button"
              disabled={busySample}
              onClick={() => void addSampleAccounts()}
              className="px-sm py-xs rounded border border-border bg-surface text-secondary-text font-label text-label-md hover:bg-secondary-container"
            >
              Explore with sample data
            </button>
          )}
        </div>
      </section>

      {error && (
        <p role="alert" className="font-body text-body-sm text-danger bg-danger-container px-md py-sm rounded">
          {error}
        </p>
      )}

      {/* Accounts Table (Stitch 11._credit_accounts) */}
      <div className="bg-surface border border-border rounded-lg overflow-hidden">
        {loading ? (
          <p className="p-lg font-body text-body-md text-on-surface-variant">Loading accounts…</p>
        ) : filtered.length === 0 ? (
          <div className="p-xl text-center flex flex-col items-center gap-sm">
            <span className="material-symbols-outlined text-[36px] text-on-surface-variant" aria-hidden="true">credit_card</span>
            <h2 className="font-title text-title-md text-primary">No credit accounts tracked yet</h2>
            <p className="font-body text-body-md text-on-surface-variant max-w-md">
              Tracking accounts is optional. Add a card or loan to track balances and utilisation, or load clearly
              labelled fictional sample data to explore.
            </p>
            <div className="flex flex-wrap gap-sm mt-xs">
              <Link
                href="/accounts/new"
                className="px-md py-sm rounded bg-primary text-on-primary font-label text-label-lg"
              >
                Add account
              </Link>
              <button
                type="button"
                disabled={busySample}
                onClick={() => void addSampleAccounts()}
                className="px-md py-sm rounded border border-border bg-surface text-on-surface font-label text-label-lg hover:bg-background"
              >
                Load sample data
              </button>
            </div>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead className="bg-background border-b border-border">
                <tr className="font-label text-label-md text-on-surface-variant">
                  <th className="px-md py-sm">Account</th>
                  <th className="px-md py-sm">Type</th>
                  <th className="px-md py-sm">Balance</th>
                  <th className="px-md py-sm">Limit / Utilisation</th>
                  <th className="px-md py-sm">Status</th>
                  <th className="px-md py-sm text-right">Details</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border font-body text-body-md">
                {filtered.map((acct) => (
                  <tr key={acct.id} className="hover:bg-background/60">
                    <td className="px-md py-sm">
                      <div className="flex items-center gap-xs">
                        <span className="font-medium text-on-surface">{acct.displayName}</span>
                        {acct.isSample && (
                          <span className="px-2 py-0.5 rounded-full bg-warning-container text-on-warning-container font-label text-label-md">
                            SAMPLE DATA
                          </span>
                        )}
                      </div>
                      {acct.providerName && (
                        <div className="text-body-sm text-on-surface-variant">{acct.providerName}</div>
                      )}
                    </td>
                    <td className="px-md py-sm text-on-surface-variant">
                      {TYPE_LABELS[acct.accountType] ?? acct.accountType}
                    </td>
                    <td className="px-md py-sm tabular-nums font-medium text-on-surface">
                      {formatINR(createMoneyPaise(BigInt(acct.outstandingBalancePaise)))}
                    </td>
                    <td className="px-md py-sm tabular-nums">
                      {acct.utilisationPercent !== null ? (
                        <div className="flex items-center gap-sm">
                          <span className={acct.isOverLimit ? 'text-danger font-semibold' : 'text-on-surface'}>
                            {acct.utilisationPercent}%
                          </span>
                          {acct.creditLimitPaise && (
                            <span className="text-body-sm text-on-surface-variant">
                              of {formatINR(createMoneyPaise(BigInt(acct.creditLimitPaise)))}
                            </span>
                          )}
                        </div>
                      ) : acct.isSample ? (
                        <span className="text-body-sm text-on-surface-variant">Excluded (sample)</span>
                      ) : (
                        <span className="text-body-sm text-on-surface-variant">N/A</span>
                      )}
                    </td>
                    <td className="px-md py-sm capitalize text-on-surface-variant">{acct.accountStatus}</td>
                    <td className="px-md py-sm text-right">
                      <Link
                        href={`/accounts/${acct.id}`}
                        className="font-label text-label-md text-secondary-text hover:underline"
                      >
                        View →
                      </Link>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </AppShell>
  );
}
