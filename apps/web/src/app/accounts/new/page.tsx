'use client';

import { useState, type FormEvent } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { isRevolvingAccount, type CreditAccountType } from '@creditcompass/domain';
import { AppShell } from '@/components/AppShell';
import { createWebApiClient, getWebApiErrorMessage } from '@/lib/api';

function rupeesToPaiseString(input: string): string | null {
  const trimmed = input.trim();
  if (!trimmed) return null;
  if (!/^\d+(\.\d{1,2})?$/.test(trimmed)) return null;
  const [whole, frac = ''] = trimmed.split('.');
  const paise = BigInt(whole) * 100n + BigInt(frac.padEnd(2, '0'));
  return paise.toString();
}

export default function NewAccountPage() {
  const router = useRouter();
  const [accountType, setAccountType] = useState<CreditAccountType>('credit_card');
  const [displayName, setDisplayName] = useState('');
  const [providerName, setProviderName] = useState('');
  const [balanceRupees, setBalanceRupees] = useState('');
  const [limitRupees, setLimitRupees] = useState('');
  const [minDueRupees, setMinDueRupees] = useState('');
  const [emiRupees, setEmiRupees] = useState('');
  const [dueDay, setDueDay] = useState('');
  const [effectiveDate, setEffectiveDate] = useState(() => new Date().toISOString().slice(0, 10));
  const [note, setNote] = useState('');
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const revolving = isRevolvingAccount(accountType);

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    setError(null);

    const balancePaise = rupeesToPaiseString(balanceRupees);
    if (!balancePaise) {
      setError('Enter a valid non-negative outstanding balance in INR (up to 2 decimals).');
      return;
    }

    const creditLimitPaise = revolving && limitRupees.trim() ? rupeesToPaiseString(limitRupees) : null;
    if (revolving && limitRupees.trim() && creditLimitPaise === null) {
      setError('Enter a valid non-negative credit limit in INR.');
      return;
    }

    const minimumDuePaise = revolving && minDueRupees.trim() ? rupeesToPaiseString(minDueRupees) : null;
    const emiAmountPaise = !revolving && emiRupees.trim() ? rupeesToPaiseString(emiRupees) : null;
    const parsedDueDay = dueDay.trim() ? Number(dueDay) : null;
    if (parsedDueDay !== null && (!Number.isInteger(parsedDueDay) || parsedDueDay < 1 || parsedDueDay > 31)) {
      setError('Due day must be between 1 and 31.');
      return;
    }

    const client = createWebApiClient();

    setSaving(true);
    try {
      const created = await client.createCreditAccount({
        accountType,
        displayName: displayName.trim(),
        providerName: providerName.trim() || undefined,
        outstandingBalancePaise: balancePaise,
        creditLimitPaise,
        minimumDuePaise,
        emiAmountPaise,
        dueDay: parsedDueDay,
        effectiveDate,
        note: note.trim() || undefined,
      });
      router.push(`/accounts/${created.id}`);
    } catch (err) {
      setError(getWebApiErrorMessage(err, 'Unable to save credit account.'));
    } finally {
      setSaving(false);
    }
  }

  return (
    <AppShell
      title="Add Credit Account"
      subtitle="All amounts are stored safely as integer paise (INR). Do not enter card numbers, CVV, or bank passwords."
    >
      <div className="max-w-2xl bg-surface border border-border rounded-lg p-lg flex flex-col gap-md">
        <div className="bg-primary-container text-on-primary-container rounded-md p-sm flex items-start gap-sm text-body-sm">
          <span className="material-symbols-outlined text-[18px] shrink-0" aria-hidden="true">shield</span>
          <span>
            Privacy notice: enter a friendly nickname only. Never enter full card/account numbers, CVV, OTP, or
            banking credentials.
          </span>
        </div>

        <form onSubmit={(e) => void handleSubmit(e)} className="flex flex-col gap-md">
          <label className="flex flex-col gap-xs">
            <span className="font-label text-label-md text-on-surface">Account type</span>
            <select
              value={accountType}
              onChange={(e) => setAccountType(e.target.value as CreditAccountType)}
              className="rounded border border-border bg-surface px-md py-sm text-body-md text-on-surface"
            >
              <optgroup label="Revolving Credit">
                <option value="credit_card">Credit Card</option>
                <option value="revolving_line">Other Revolving Line</option>
              </optgroup>
              <optgroup label="Instalment Loans (excluded from revolving utilisation)">
                <option value="personal_loan">Personal Loan</option>
                <option value="home_loan">Home Loan</option>
                <option value="vehicle_loan">Vehicle Loan</option>
                <option value="education_loan">Education Loan</option>
                <option value="other_loan">Other Loan</option>
              </optgroup>
            </select>
          </label>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-md">
            <label className="flex flex-col gap-xs">
              <span className="font-label text-label-md text-on-surface">Display name *</span>
              <input
                required
                value={displayName}
                onChange={(e) => setDisplayName(e.target.value)}
                placeholder="e.g. Everyday Card"
                className="rounded border border-border bg-surface px-md py-sm text-body-md text-on-surface"
              />
            </label>

            <label className="flex flex-col gap-xs">
              <span className="font-label text-label-md text-on-surface">Provider label (optional)</span>
              <input
                value={providerName}
                onChange={(e) => setProviderName(e.target.value)}
                placeholder="e.g. My Bank"
                className="rounded border border-border bg-surface px-md py-sm text-body-md text-on-surface"
              />
            </label>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-md">
            <label className="flex flex-col gap-xs">
              <span className="font-label text-label-md text-on-surface">Outstanding balance (₹) *</span>
              <input
                required
                inputMode="decimal"
                value={balanceRupees}
                onChange={(e) => setBalanceRupees(e.target.value)}
                placeholder="0.00"
                className="rounded border border-border bg-surface px-md py-sm text-body-md text-on-surface tabular-nums"
              />
            </label>

            {revolving ? (
              <label className="flex flex-col gap-xs">
                <span className="font-label text-label-md text-on-surface">Credit limit (₹) (needed for utilisation)</span>
                <input
                  inputMode="decimal"
                  value={limitRupees}
                  onChange={(e) => setLimitRupees(e.target.value)}
                  placeholder="100000"
                  className="rounded border border-border bg-surface px-md py-sm text-body-md text-on-surface tabular-nums"
                />
              </label>
            ) : (
              <label className="flex flex-col gap-xs">
                <span className="font-label text-label-md text-on-surface">Monthly EMI (₹, optional)</span>
                <input
                  inputMode="decimal"
                  value={emiRupees}
                  onChange={(e) => setEmiRupees(e.target.value)}
                  placeholder="8500"
                  className="rounded border border-border bg-surface px-md py-sm text-body-md text-on-surface tabular-nums"
                />
              </label>
            )}
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-md">
            {revolving && (
              <label className="flex flex-col gap-xs">
                <span className="font-label text-label-md text-on-surface">Minimum due (₹)</span>
                <input
                  inputMode="decimal"
                  value={minDueRupees}
                  onChange={(e) => setMinDueRupees(e.target.value)}
                  placeholder="0"
                  className="rounded border border-border bg-surface px-md py-sm text-body-md text-on-surface tabular-nums"
                />
              </label>
            )}
            <label className="flex flex-col gap-xs">
              <span className="font-label text-label-md text-on-surface">Due day (1–31)</span>
              <input
                type="number"
                min={1}
                max={31}
                value={dueDay}
                onChange={(e) => setDueDay(e.target.value)}
                placeholder="15"
                className="rounded border border-border bg-surface px-md py-sm text-body-md text-on-surface"
              />
            </label>
            <label className="flex flex-col gap-xs">
              <span className="font-label text-label-md text-on-surface">Balance date</span>
              <input
                type="date"
                value={effectiveDate}
                onChange={(e) => setEffectiveDate(e.target.value)}
                className="rounded border border-border bg-surface px-md py-sm text-body-md text-on-surface"
              />
            </label>
          </div>

          <label className="flex flex-col gap-xs">
            <span className="font-label text-label-md text-on-surface">Note (optional)</span>
            <textarea
              rows={2}
              value={note}
              onChange={(e) => setNote(e.target.value)}
              className="rounded border border-border bg-surface px-md py-sm text-body-md text-on-surface"
            />
          </label>

          {error && (
            <p role="alert" className="font-body text-body-sm text-danger bg-danger-container px-sm py-xs rounded">
              {error}
            </p>
          )}

          <div className="flex items-center gap-sm pt-xs">
            <button
              type="submit"
              disabled={saving}
              className="px-lg py-sm min-h-[44px] rounded bg-primary text-on-primary font-label text-label-lg hover:opacity-95 disabled:opacity-60"
            >
              {saving ? 'Saving…' : 'Save account'}
            </button>
            <Link
              href="/accounts"
              className="px-md py-sm rounded border border-border bg-surface text-on-surface font-label text-label-lg hover:bg-background"
            >
              Cancel
            </Link>
          </div>
        </form>
      </div>
    </AppShell>
  );
}
