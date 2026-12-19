'use client';

import { useCallback, useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import { ApiClientError, createApiClient } from '@creditcompass/api-client';
import type { CreditSituation, OnboardingGoalCode } from '@creditcompass/contracts';
import { getSupabaseBrowserClient } from '@/lib/supabase/client';

const API_BASE_URL = process.env.NEXT_PUBLIC_API_BASE_URL ?? 'http://127.0.0.1:4000';

const GOALS: Array<{ code: OnboardingGoalCode; icon: string; title: string; desc: string }> = [
  { code: 'understand_scores', icon: 'speed', title: 'Understand credit scores', desc: 'Learn the 300–900 India scale clearly.' },
  { code: 'improve_credit_health', icon: 'trending_up', title: 'Improve credit health', desc: 'Build sustainable utilisation & payment habits.' },
  { code: 'track_score_changes', icon: 'show_chart', title: 'Track score changes', desc: 'Log self-reported scores and view history.' },
  { code: 'learn_responsible_usage', icon: 'credit_card', title: 'Responsible credit usage', desc: 'Understand statement dates and ratios.' },
  { code: 'understand_credit_reports', icon: 'description', title: 'Understand credit reports', desc: 'Spot discrepancies and track notes.' },
  { code: 'explore_education', icon: 'school', title: 'Explore credit education', desc: 'Short plain-language Indian credit guides.' },
];

const SITUATIONS: Array<{ code: CreditSituation; title: string; desc: string }> = [
  { code: 'know_score', title: 'I know my current credit score', desc: 'You can add it right after setup.' },
  { code: 'dont_know_score', title: "I don't know my current score", desc: "That's okay — learn how it works first." },
  { code: 'never_checked', title: 'I have never checked my score', desc: 'Start with simple fundamentals.' },
  { code: 'add_later', title: 'I prefer to add it later', desc: 'Skip for now and go straight in.' },
];

/**
 * Full-screen distraction-free Stitch Onboarding Flow (NO sidebar / NO navbar).
 * 1. Introduction -> 2. Financial Goals -> 3. Credit Profile -> 4. Completion -> /dashboard
 */
export default function OnboardingPage() {
  const router = useRouter();
  const [step, setStep] = useState(1);
  const [goals, setGoals] = useState<OnboardingGoalCode[]>([]);
  const [situation, setSituation] = useState<CreditSituation | null>(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const client = createApiClient({
    baseUrl: API_BASE_URL,
    timeoutMs: 10_000,
    getAccessToken: async () => {
      const supabase = getSupabaseBrowserClient();
      const { data } = (await supabase?.auth.getSession()) ?? { data: { session: null } };
      return data.session?.access_token ?? null;
    },
  });

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const state = await client.getOnboarding();
      setGoals(state.goals);
      setSituation(state.creditSituation);
    } catch (err) {
      setError(err instanceof ApiClientError ? err.message : 'Unable to load onboarding.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  function toggleGoal(code: OnboardingGoalCode) {
    setGoals((prev) => (prev.includes(code) ? prev.filter((g) => g !== code) : [...prev, code]));
  }

  async function saveGoals() {
    if (goals.length === 0) {
      setError('Select at least one goal to continue.');
      return;
    }
    setError(null);
    setSaving(true);
    try {
      await client.saveOnboardingGoals(goals);
      setStep(3);
    } catch (err) {
      setError(err instanceof ApiClientError ? err.message : 'Unable to save goals.');
    } finally {
      setSaving(false);
    }
  }

  async function saveSituation(val?: CreditSituation) {
    const selected = val ?? situation ?? 'add_later';
    setError(null);
    setSaving(true);
    try {
      await client.saveOnboardingSituation(selected);
      setSituation(selected);
      setStep(4);
    } catch (err) {
      setError(err instanceof ApiClientError ? err.message : 'Unable to save selection.');
    } finally {
      setSaving(false);
    }
  }

  async function complete() {
    setError(null);
    setSaving(true);
    try {
      await client.completeOnboarding();
      router.replace('/dashboard');
      router.refresh();
    } catch (err) {
      setError(err instanceof ApiClientError ? err.message : 'Unable to finish onboarding.');
    } finally {
      setSaving(false);
    }
  }

  const pct = (step / 4) * 100;

  return (
    <div className="min-h-screen bg-background text-on-background flex flex-col justify-between p-md lg:p-lg">
      <header className="max-w-2xl w-full mx-auto flex flex-col gap-sm py-sm">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-sm">
            <div className="w-8 h-8 rounded bg-primary text-on-primary flex items-center justify-center">
              <span className="material-symbols-outlined text-[20px]" aria-hidden="true">trending_up</span>
            </div>
            <span className="font-headline text-headline-sm text-primary">CreditCompass</span>
          </div>
          <span className="font-label text-label-md text-on-surface-variant">Step {step} of 4</span>
        </div>
        <div className="w-full h-1.5 rounded-full bg-surface-container overflow-hidden">
          <div className="h-full bg-secondary transition-all duration-300" style={{ width: `${pct}%` }} />
        </div>
      </header>

      <main className="flex-1 flex items-center justify-center py-lg">
        <div className="max-w-2xl w-full bg-surface border border-border rounded-lg p-lg lg:p-xl flex flex-col gap-lg">
          {loading ? (
            <p className="font-body text-body-md text-on-surface-variant">Loading your setup…</p>
          ) : step === 1 ? (
            <>
              <div className="w-12 h-12 rounded-md bg-secondary-container text-secondary-text flex items-center justify-center">
                <span className="material-symbols-outlined text-[28px]" aria-hidden="true">verified_user</span>
              </div>
              <div className="flex flex-col gap-xs">
                <h1 className="font-headline text-headline-lg text-primary">Let&apos;s personalise your workspace</h1>
                <p className="font-body text-body-lg text-on-surface-variant">
                  Takes less than 60 seconds. CreditCompass is an educational platform — we never pull official
                  bureau reports or trigger hard credit enquiries.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setStep(2)}
                className="self-start inline-flex items-center gap-sm px-lg py-sm min-h-[44px] rounded bg-primary text-on-primary font-label text-label-lg hover:opacity-95"
              >
                <span>Continue</span>
                <span className="material-symbols-outlined text-[18px]" aria-hidden="true">arrow_forward</span>
              </button>
            </>
          ) : step === 2 ? (
            <>
              <div className="flex flex-col gap-xs">
                <h1 className="font-headline text-headline-md text-primary">What are your credit goals?</h1>
                <p className="font-body text-body-md text-on-surface-variant">Select one or more options.</p>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-sm">
                {GOALS.map((g) => {
                  const selected = goals.includes(g.code);
                  return (
                    <button
                      key={g.code}
                      type="button"
                      aria-pressed={selected}
                      onClick={() => toggleGoal(g.code)}
                      className={`text-left p-md rounded-md border flex flex-col gap-xs transition-colors ${
                        selected
                          ? 'border-secondary bg-secondary-container/60'
                          : 'border-border bg-surface hover:bg-background'
                      }`}
                    >
                      <span className="material-symbols-outlined text-[22px] text-secondary-text" aria-hidden="true">
                        {selected ? 'check_circle' : g.icon}
                      </span>
                      <span className="font-title text-title-md text-on-surface">{g.title}</span>
                      <span className="font-body text-body-sm text-on-surface-variant">{g.desc}</span>
                    </button>
                  );
                })}
              </div>
              <div className="flex items-center justify-between pt-sm">
                <button type="button" onClick={() => setStep(1)} className="px-md py-sm font-label text-label-lg text-on-surface-variant hover:text-on-surface">
                  Back
                </button>
                <button
                  type="button"
                  disabled={saving}
                  onClick={() => void saveGoals()}
                  className="inline-flex items-center gap-sm px-lg py-sm min-h-[44px] rounded bg-primary text-on-primary font-label text-label-lg hover:opacity-95 disabled:opacity-60"
                >
                  <span>{saving ? 'Saving…' : 'Continue'}</span>
                  <span className="material-symbols-outlined text-[18px]" aria-hidden="true">arrow_forward</span>
                </button>
              </div>
            </>
          ) : step === 3 ? (
            <>
              <div className="flex flex-col gap-xs">
                <h1 className="font-headline text-headline-md text-primary">Your current credit situation</h1>
                <p className="font-body text-body-md text-on-surface-variant">Optional — you can update this anytime.</p>
              </div>
              <div className="flex flex-col gap-sm">
                {SITUATIONS.map((s) => {
                  const selected = situation === s.code;
                  return (
                    <button
                      key={s.code}
                      type="button"
                      aria-pressed={selected}
                      onClick={() => setSituation(s.code)}
                      className={`text-left p-md rounded-md border flex items-center justify-between transition-colors ${
                        selected
                          ? 'border-secondary bg-secondary-container/60'
                          : 'border-border bg-surface hover:bg-background'
                      }`}
                    >
                      <div>
                        <div className="font-title text-title-md text-on-surface">{s.title}</div>
                        <div className="font-body text-body-sm text-on-surface-variant">{s.desc}</div>
                      </div>
                      <span className="material-symbols-outlined text-[20px] text-secondary-text" aria-hidden="true">
                        {selected ? 'radio_button_checked' : 'radio_button_unchecked'}
                      </span>
                    </button>
                  );
                })}
              </div>
              <div className="flex items-center justify-between pt-sm">
                <button type="button" onClick={() => setStep(2)} className="px-md py-sm font-label text-label-lg text-on-surface-variant hover:text-on-surface">
                  Back
                </button>
                <div className="flex items-center gap-sm">
                  <button
                    type="button"
                    disabled={saving}
                    onClick={() => void saveSituation('add_later')}
                    className="px-md py-sm font-label text-label-lg text-on-surface-variant hover:text-on-surface"
                  >
                    Skip
                  </button>
                  <button
                    type="button"
                    disabled={saving}
                    onClick={() => void saveSituation()}
                    className="inline-flex items-center gap-sm px-lg py-sm min-h-[44px] rounded bg-primary text-on-primary font-label text-label-lg hover:opacity-95 disabled:opacity-60"
                  >
                    <span>{saving ? 'Saving…' : 'Continue'}</span>
                    <span className="material-symbols-outlined text-[18px]" aria-hidden="true">arrow_forward</span>
                  </button>
                </div>
              </div>
            </>
          ) : (
            <>
              <div className="w-12 h-12 rounded-full bg-success-container text-success flex items-center justify-center">
                <span className="material-symbols-outlined text-[28px]" aria-hidden="true">check_circle</span>
              </div>
              <div className="flex flex-col gap-xs">
                <h1 className="font-headline text-headline-lg text-primary">You&apos;re all set!</h1>
                <p className="font-body text-body-lg text-on-surface-variant">
                  Saved {goals.length} goal{goals.length === 1 ? '' : 's'}. You can now track self-reported scores
                  on the 300–900 scale and manage report notes privately.
                </p>
              </div>
              <button
                type="button"
                disabled={saving}
                onClick={() => void complete()}
                className="self-start inline-flex items-center gap-sm px-lg py-sm min-h-[44px] rounded bg-primary text-on-primary font-label text-label-lg hover:opacity-95 disabled:opacity-60"
              >
                <span>{saving ? 'Opening dashboard…' : 'Go to Dashboard'}</span>
                <span className="material-symbols-outlined text-[18px]" aria-hidden="true">arrow_forward</span>
              </button>
            </>
          )}

          {error && (
            <p role="alert" className="font-body text-body-sm text-danger bg-danger-container px-sm py-xs rounded">
              {error}
            </p>
          )}
        </div>
      </main>

      <footer className="max-w-2xl w-full mx-auto text-center py-sm font-body text-body-sm text-on-surface-variant">
        CreditCompass · India (INR · Asia/Kolkata)
      </footer>
    </div>
  );
}
