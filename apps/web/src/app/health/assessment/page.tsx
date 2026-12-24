'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import type { SaveSelfAssessmentInput } from '@creditcompass/contracts';
import { AppShell } from '@/components/AppShell';
import { createWebApiClient, getWebApiErrorMessage } from '@/lib/api';

const DEFAULT_FORM: SaveSelfAssessmentInput = {
  usesCreditCards: true,
  hasActiveLoans: false,
  paysEmisOnTime: 'not_applicable',
  paysCardInFull: 'always',
  approxUtilisationBand: '10_to_30',
  hasOverduePayments: 'no',
  recentCreditApplications: 'none',
  primaryGoal: 'stay_on_time',
};

function OptionGroup<T extends string>({
  label,
  value,
  options,
  onChange,
}: {
  label: string;
  value: T;
  options: Array<{ value: T; label: string }>;
  onChange: (next: T) => void;
}) {
  return (
    <fieldset className="flex flex-col gap-xs">
      <legend className="font-label text-label-lg text-on-surface mb-xs">{label}</legend>
      <div className="flex flex-wrap gap-sm">
        {options.map((opt) => {
          const active = value === opt.value;
          return (
            <button
              key={opt.value}
              type="button"
              onClick={() => onChange(opt.value)}
              className={`px-md py-sm rounded-md border font-label text-label-md transition-colors ${
                active
                  ? 'bg-primary text-on-primary border-primary'
                  : 'bg-surface text-on-surface border-border hover:bg-background'
              }`}
            >
              {opt.label}
            </button>
          );
        })}
      </div>
    </fieldset>
  );
}

export default function SelfAssessmentPage() {
  const router = useRouter();
  const [step, setStep] = useState<1 | 2 | 3>(1);
  const [form, setForm] = useState<SaveSelfAssessmentInput>(DEFAULT_FORM);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    async function loadExisting() {
      try {
        const client = createWebApiClient();
        const existing = await client.getSelfAssessment();
        if (active && existing) {
          setForm({
            usesCreditCards: existing.usesCreditCards,
            hasActiveLoans: existing.hasActiveLoans,
            paysEmisOnTime: existing.paysEmisOnTime,
            paysCardInFull: existing.paysCardInFull,
            approxUtilisationBand: existing.approxUtilisationBand,
            hasOverduePayments: existing.hasOverduePayments,
            recentCreditApplications: existing.recentCreditApplications,
            primaryGoal: existing.primaryGoal,
          });
        }
      } catch {
        // Proceed with defaults if no prior assessment exists
      } finally {
        if (active) setLoading(false);
      }
    }
    void loadExisting();
    return () => {
      active = false;
    };
  }, []);

  async function handleSubmit() {
    setSaving(true);
    setError(null);
    try {
      const client = createWebApiClient();
      await client.saveSelfAssessment(form);
      router.push('/health');
    } catch (err) {
      setError(getWebApiErrorMessage(err, 'Unable to save self-assessment.'));
    } finally {
      setSaving(false);
    }
  }

  return (
    <AppShell
      title="Credit Habit Self-Assessment"
      subtitle="Mode 2 — answer general habit questions. No card numbers, bank numbers, CVV, or exact balances required."
    >
      <div className="max-w-2xl flex flex-col gap-lg">
        <div className="bg-primary-container border border-border rounded-md p-md flex items-start gap-sm text-body-sm text-on-primary-container">
          <span className="material-symbols-outlined text-[20px] shrink-0" aria-hidden="true">shield</span>
          <p>
            Privacy guarantee: CreditCompass never asks for credit card numbers, CVVs, net-banking credentials,
            or bureau passwords. Results are educational guidance — not an official 300–900 score.
          </p>
        </div>

        {/* Step Indicator */}
        <div className="flex items-center gap-sm">
          {[1, 2, 3].map((s) => (
            <div key={s} className="flex-1 flex flex-col gap-xs">
              <div className={`h-2 rounded-full ${step >= s ? 'bg-secondary' : 'bg-surface-container'}`} />
              <span className={`font-label text-label-sm ${step === s ? 'text-primary' : 'text-on-surface-variant'}`}>
                {s === 1 ? '1. Credit usage' : s === 2 ? '2. Habits' : '3. Applications & goal'}
              </span>
            </div>
          ))}
        </div>

        {error && (
          <div role="alert" className="bg-danger-container text-on-danger-container border border-danger rounded-md p-md text-body-md">
            {error}
          </div>
        )}

        <section className="bg-surface border border-border rounded-lg p-lg flex flex-col gap-lg">
          {loading ? (
            <p className="text-on-surface-variant">Loading assessment...</p>
          ) : step === 1 ? (
            <>
              <OptionGroup
                label="Do you currently use credit cards?"
                value={form.usesCreditCards ? 'yes' : 'no'}
                options={[
                  { value: 'yes', label: 'Yes' },
                  { value: 'no', label: 'No' },
                ]}
                onChange={(v) =>
                  setForm((f) => ({
                    ...f,
                    usesCreditCards: v === 'yes',
                    paysCardInFull: v === 'no' ? 'not_applicable' : f.paysCardInFull === 'not_applicable' ? 'always' : f.paysCardInFull,
                    approxUtilisationBand:
                      v === 'no' ? 'not_applicable' : f.approxUtilisationBand === 'not_applicable' ? '10_to_30' : f.approxUtilisationBand,
                  }))
                }
              />

              <OptionGroup
                label="Do you currently have active loans (personal, home, vehicle, education)?"
                value={form.hasActiveLoans ? 'yes' : 'no'}
                options={[
                  { value: 'yes', label: 'Yes' },
                  { value: 'no', label: 'No' },
                ]}
                onChange={(v) =>
                  setForm((f) => ({
                    ...f,
                    hasActiveLoans: v === 'yes',
                    paysEmisOnTime: v === 'no' ? 'not_applicable' : f.paysEmisOnTime === 'not_applicable' ? 'always' : f.paysEmisOnTime,
                  }))
                }
              />

              {form.usesCreditCards && (
                <OptionGroup
                  label="What is your approximate credit card utilisation range?"
                  value={form.approxUtilisationBand}
                  options={[
                    { value: 'under_10', label: 'Under 10%' },
                    { value: '10_to_30', label: '10%–30%' },
                    { value: '30_to_50', label: '30%–50%' },
                    { value: 'over_50', label: 'Over 50%' },
                    { value: 'unknown', label: 'Not sure' },
                  ]}
                  onChange={(v) => setForm((f) => ({ ...f, approxUtilisationBand: v }))}
                />
              )}
            </>
          ) : step === 2 ? (
            <>
              {form.hasActiveLoans && (
                <OptionGroup
                  label="Do you generally pay EMIs on time?"
                  value={form.paysEmisOnTime}
                  options={[
                    { value: 'always', label: 'Always on time' },
                    { value: 'mostly', label: 'Mostly on time' },
                    { value: 'sometimes', label: 'Sometimes late' },
                    { value: 'missed_recently', label: 'Missed recently' },
                  ]}
                  onChange={(v) => setForm((f) => ({ ...f, paysEmisOnTime: v }))}
                />
              )}

              {form.usesCreditCards && (
                <OptionGroup
                  label="Do you usually pay your credit card bill in full?"
                  value={form.paysCardInFull}
                  options={[
                    { value: 'always', label: 'Always in full' },
                    { value: 'mostly', label: 'Mostly in full' },
                    { value: 'minimum_only', label: 'Minimum due only' },
                  ]}
                  onChange={(v) => setForm((f) => ({ ...f, paysCardInFull: v }))}
                />
              )}

              <OptionGroup
                label="Do you have any overdue payments right now?"
                value={form.hasOverduePayments}
                options={[
                  { value: 'no', label: 'No overdue' },
                  { value: 'past_resolved', label: 'Past (resolved)' },
                  { value: 'yes_currently', label: 'Yes, currently overdue' },
                  { value: 'unsure', label: 'Unsure' },
                ]}
                onChange={(v) => setForm((f) => ({ ...f, hasOverduePayments: v }))}
              />
            </>
          ) : (
            <>
              <OptionGroup
                label="How many new credit cards or loans have you applied for in the last 6–12 months?"
                value={form.recentCreditApplications}
                options={[
                  { value: 'none', label: 'None' },
                  { value: 'one_to_two', label: '1–2 applications' },
                  { value: 'three_plus', label: '3+ applications' },
                  { value: 'unsure', label: 'Unsure' },
                ]}
                onChange={(v) => setForm((f) => ({ ...f, recentCreditApplications: v }))}
              />

              <OptionGroup
                label="What is your primary credit-health goal right now?"
                value={form.primaryGoal}
                options={[
                  { value: 'lower_utilisation', label: 'Lower utilisation' },
                  { value: 'stay_on_time', label: 'Stay on time' },
                  { value: 'build_from_scratch', label: 'Build from scratch' },
                  { value: 'prepare_for_loan', label: 'Prepare for a loan' },
                  { value: 'review_errors', label: 'Review report errors' },
                  { value: 'general_education', label: 'Learn fundamentals' },
                ]}
                onChange={(v) => setForm((f) => ({ ...f, primaryGoal: v }))}
              />
            </>
          )}

          <div className="pt-md border-t border-border flex items-center justify-between gap-sm">
            {step === 1 ? (
              <Link href="/health" className="font-label text-label-lg text-on-surface-variant hover:text-on-surface">
                Cancel
              </Link>
            ) : (
              <button
                type="button"
                onClick={() => setStep((s) => (s === 3 ? 2 : 1))}
                className="px-md py-sm rounded border border-border bg-surface text-on-surface font-label text-label-lg hover:bg-background"
              >
                Back
              </button>
            )}

            {step < 3 ? (
              <button
                type="button"
                onClick={() => setStep((s) => (s === 1 ? 2 : 3))}
                className="px-md py-sm rounded bg-primary text-on-primary font-label text-label-lg hover:opacity-95"
              >
                Next step
              </button>
            ) : (
              <button
                type="button"
                disabled={saving}
                onClick={() => void handleSubmit()}
                className="px-md py-sm rounded bg-secondary text-on-secondary font-label text-label-lg hover:opacity-95 disabled:opacity-60"
              >
                {saving ? 'Saving...' : 'Save & view credit health'}
              </button>
            )}
          </div>
        </section>
      </div>
    </AppShell>
  );
}
