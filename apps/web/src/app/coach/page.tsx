'use client';

import { useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import type {
  AiAvailabilityDto,
  AiConversationDto,
  AiMessageDto,
  AiPlanDto,
} from '@creditcompass/contracts';
import { AppShell } from '@/components/AppShell';
import { MarkdownContent } from '@/components/MarkdownContent';
import { createWebApiClient, getWebApiErrorMessage } from '@/lib/api';

const SUGGESTED_TOPICS = [
  'What is credit utilisation and why does 30% matter in India?',
  'Explain statement closing date vs payment due date.',
  'Should I close an older unused credit card?',
  'What is the difference between a bureau score and Credit Health?',
];

export default function AiCoachPage() {
  const [availability, setAvailability] = useState<AiAvailabilityDto | null>(null);
  const [conversations, setConversations] = useState<AiConversationDto[]>([]);
  const [activeConvId, setActiveConvId] = useState<string | null>(null);
  const [messages, setMessages] = useState<AiMessageDto[]>([]);
  const [plans, setPlans] = useState<AiPlanDto[]>([]);
  const [mode, setMode] = useState<'educational' | 'personalized'>('educational');
  const [input, setInput] = useState('');
  const [planGoal, setPlanGoal] = useState('');
  const [showPlans, setShowPlans] = useState(false);
  const [sending, setSending] = useState(false);
  const [generatingPlan, setGeneratingPlan] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const getClient = useCallback(
    () => createWebApiClient({ timeoutMs: 30_000 }),
    [],
  );

  const loadAll = useCallback(async () => {
    setError(null);
    try {
      const client = getClient();
      const [statusRes, convList, planList] = await Promise.all([
        client.getAiAvailability(),
        client.listAiConversations(),
        client.listAiPlans(),
      ]);
      setAvailability(statusRes);
      setConversations(convList);
      setPlans(planList);
      if (convList[0]) {
        setActiveConvId(convList[0].id);
        setMessages(await client.getAiMessages(convList[0].id));
      }
    } catch (err) {
      setError(getWebApiErrorMessage(err, 'Unable to load AI Credit Coach.'));
    }
  }, [getClient]);

  useEffect(() => {
    void loadAll();
  }, [loadAll]);

  async function selectConversation(id: string) {
    setActiveConvId(id);
    setError(null);
    try {
      setMessages(await getClient().getAiMessages(id));
    } catch (err) {
      setError(getWebApiErrorMessage(err, 'Unable to load messages.'));
    }
  }

  async function startNewConversation() {
    setError(null);
    try {
      const conv = await getClient().createAiConversation({ mode });
      setConversations((prev) => [conv, ...prev]);
      setActiveConvId(conv.id);
      setMessages([]);
    } catch (err) {
      setError(getWebApiErrorMessage(err, 'Unable to create conversation.'));
    }
  }

  async function deleteConv(id: string) {
    try {
      await getClient().deleteAiConversation(id);
      const next = conversations.filter((c) => c.id !== id);
      setConversations(next);
      if (activeConvId === id) {
        const nextId = next[0]?.id ?? null;
        setActiveConvId(nextId);
        setMessages(nextId ? await getClient().getAiMessages(nextId) : []);
      }
    } catch (err) {
      setError(getWebApiErrorMessage(err, 'Unable to delete conversation.'));
    }
  }

  async function toggleConsent() {
    if (!availability) return;
    try {
      const nextVal = !availability.consentEnabled;
      const updated = await getClient().updateAiConsent({ personalizedContextEnabled: nextVal });
      setAvailability({
        ...availability,
        consentEnabled: updated.personalizedContextEnabled,
        consentUpdatedAt: updated.updatedAt,
      });
      if (!nextVal) setMode('educational');
    } catch (err) {
      setError(getWebApiErrorMessage(err, 'Unable to update consent.'));
    }
  }

  async function sendText(text: string) {
    const clean = text.trim();
    if (!clean || sending) return;
    setSending(true);
    setError(null);
    try {
      const client = getClient();
      let convId = activeConvId;
      if (!convId) {
        const created = await client.createAiConversation({ mode });
        setConversations((prev) => [created, ...prev]);
        setActiveConvId(created.id);
        convId = created.id;
      }
      setInput('');
      const res = await client.sendAiMessage(convId, { content: clean, mode });
      setMessages((prev) => {
        const map = new Map(prev.map((m) => [m.id, m]));
        map.set(res.userMessage.id, res.userMessage);
        map.set(res.assistantMessage.id, res.assistantMessage);
        return Array.from(map.values());
      });
      const updatedStatus = await client.getAiAvailability();
      setAvailability(updatedStatus);
    } catch (err) {
      setError(getWebApiErrorMessage(err, 'Unable to send message.'));
    } finally {
      setSending(false);
    }
  }

  async function generatePlan(e: React.FormEvent) {
    e.preventDefault();
    if (planGoal.trim().length < 3) return;
    setGeneratingPlan(true);
    setError(null);
    try {
      const plan = await getClient().generateAiPlan({
        goal: planGoal.trim(),
        usePersonalizedContext: mode === 'personalized' && Boolean(availability?.consentEnabled),
      });
      setPlans((prev) => [plan, ...prev]);
      setPlanGoal('');
    } catch (err) {
      setError(getWebApiErrorMessage(err, 'Unable to generate plan.'));
    } finally {
      setGeneratingPlan(false);
    }
  }

  async function acceptAction(planId: string, idx: number) {
    try {
      const updated = await getClient().acceptAiPlanActions(planId, { actionIndexes: [idx] });
      setPlans((prev) => prev.map((p) => (p.id === planId ? updated : p)));
    } catch (err) {
      setError(getWebApiErrorMessage(err, 'Unable to accept plan action.'));
    }
  }

  async function submitFeedback(messageId: string, rating: 'helpful' | 'not_helpful') {
    setError(null);
    try {
      await getClient().submitAiFeedback(messageId, { rating });
    } catch (err) {
      setError(getWebApiErrorMessage(err, 'Unable to submit feedback.'));
    }
  }

  return (
    <AppShell
      title="AI Credit Coach"
      subtitle="Hybrid educational & consent-based personalised assistant — grounded in Credit Academy and your permitted data."
    >
      {/* Status & Consent Strip */}
      <section className="bg-surface border border-border rounded-lg p-md flex flex-col lg:flex-row lg:items-center justify-between gap-md">
        <div className="flex flex-wrap items-center gap-sm text-body-sm">
          <span
            className={`font-label text-label-md px-sm py-xs rounded-full ${
              availability?.available
                ? 'bg-success-container text-on-success-container'
                : 'bg-warning-container text-on-warning-container'
            }`}
          >
            {availability?.available ? 'AI Provider Ready' : 'AI Key Not Configured'}
          </span>
          {availability && (
            <span className="text-on-surface-variant">
              Quota: {availability.dailyUsed}/{availability.dailyLimit} today · Primary: {availability.primaryProvider}
            </span>
          )}
        </div>

        <div className="flex flex-wrap items-center gap-md">
          <label className="inline-flex items-center gap-xs cursor-pointer font-label text-label-md text-on-surface">
            <input
              type="checkbox"
              checked={Boolean(availability?.consentEnabled)}
              onChange={() => void toggleConsent()}
              className="rounded border-outline text-primary focus:ring-primary"
            />
            <span>Allow personalised context</span>
          </label>

          <div className="flex items-center gap-xs bg-background border border-border rounded p-xs">
            <button
              type="button"
              onClick={() => setMode('educational')}
              className={`px-sm py-xs rounded font-label text-label-sm ${
                mode === 'educational' ? 'bg-primary text-on-primary' : 'text-on-surface-variant'
              }`}
            >
              Educational
            </button>
            <button
              type="button"
              disabled={!availability?.consentEnabled}
              onClick={() => setMode('personalized')}
              className={`px-sm py-xs rounded font-label text-label-sm disabled:opacity-40 ${
                mode === 'personalized' ? 'bg-secondary text-on-secondary' : 'text-on-surface-variant'
              }`}
            >
              Personalised
            </button>
          </div>

          <button
            type="button"
            onClick={() => setShowPlans((v) => !v)}
            className="px-md py-xs rounded border border-border bg-surface font-label text-label-md text-on-surface hover:bg-background"
          >
            {showPlans ? 'Back to Chat' : `Improvement Plans (${plans.length})`}
          </button>
        </div>
      </section>

      {error && (
        <div role="alert" className="bg-danger-container text-on-danger-container border border-danger rounded-md p-md text-body-md">
          {error}
        </div>
      )}

      {showPlans ? (
        <div className="flex flex-col gap-lg">
          <form onSubmit={(e) => void generatePlan(e)} className="bg-surface border border-border rounded-lg p-lg flex flex-col sm:flex-row gap-sm">
            <input
              required
              minLength={3}
              value={planGoal}
              onChange={(e) => setPlanGoal(e.target.value)}
              placeholder="Goal (e.g., Lower my card utilisation below 30% over 3 months)"
              className="flex-1 rounded border border-border bg-surface px-md py-sm text-body-md"
            />
            <button
              type="submit"
              disabled={generatingPlan}
              className="px-md py-sm rounded bg-primary text-on-primary font-label text-label-lg disabled:opacity-60"
            >
              {generatingPlan ? 'Generating...' : 'Generate Plan'}
            </button>
          </form>

          {plans.length === 0 ? (
            <div className="bg-surface border border-border rounded-lg p-xl text-center text-on-surface-variant">
              No plans yet. Enter a goal above to propose actions you can approve into your Action Tracker.
            </div>
          ) : (
            plans.map((plan) => (
              <article key={plan.id} className="bg-surface border border-border rounded-lg p-lg flex flex-col gap-md">
                <div>
                  <h2 className="font-title text-title-md text-primary">{plan.title}</h2>
                  <p className="font-body text-body-md text-on-surface-variant mt-xs">{plan.summary}</p>
                </div>
                <div className="flex flex-col gap-sm">
                  {plan.proposedActions.map((act, idx) => (
                    <div key={`${plan.id}-${idx}`} className="border border-border rounded-md p-md flex flex-col sm:flex-row sm:items-center justify-between gap-sm">
                      <div>
                        <p className="font-label text-label-lg text-on-surface">{act.title}</p>
                        <p className="font-body text-body-sm text-on-surface-variant">
                          {act.description} · {act.timeframe} · {act.priority}
                        </p>
                      </div>
                      {act.accepted ? (
                        <Link href="/actions" className="font-label text-label-md text-secondary-text hover:underline shrink-0">
                          Added to Tracker →
                        </Link>
                      ) : (
                        <button
                          type="button"
                          onClick={() => void acceptAction(plan.id, idx)}
                          className="px-md py-xs rounded bg-secondary text-on-secondary font-label text-label-md shrink-0"
                        >
                          Accept to Tracker
                        </button>
                      )}
                    </div>
                  ))}
                </div>
              </article>
            ))
          )}
        </div>
      ) : (
        /* Chat Layout (matches Stitch 21._ai_credit_coach) */
        <div className="grid grid-cols-1 lg:grid-cols-4 gap-lg items-start">
          <aside className="bg-surface border border-border rounded-lg p-md flex flex-col gap-md">
            <button
              type="button"
              onClick={() => void startNewConversation()}
              className="w-full py-sm rounded bg-primary text-on-primary font-label text-label-md"
            >
              + New conversation
            </button>

            <div className="flex flex-col gap-xs">
              <h2 className="font-title text-title-md text-on-surface">Suggested topics</h2>
              {SUGGESTED_TOPICS.map((topic) => (
                <button
                  key={topic}
                  type="button"
                  onClick={() => void sendText(topic)}
                  className="text-left p-sm rounded border border-border bg-background hover:border-secondary font-body text-body-sm text-on-surface"
                >
                  {topic}
                </button>
              ))}
            </div>

            {conversations.length > 0 && (
              <div className="flex flex-col gap-xs pt-sm border-t border-border">
                <h2 className="font-label text-label-md text-on-surface-variant">Recent chats</h2>
                {conversations.map((conv) => (
                  <div key={conv.id} className="flex items-center justify-between gap-xs">
                    <button
                      type="button"
                      onClick={() => void selectConversation(conv.id)}
                      className={`flex-1 text-left truncate text-body-sm px-xs py-xs rounded ${
                        activeConvId === conv.id ? 'bg-primary-container text-primary font-medium' : 'text-on-surface-variant hover:bg-background'
                      }`}
                    >
                      {conv.title}
                    </button>
                    <button
                      type="button"
                      aria-label={`Delete ${conv.title}`}
                      onClick={() => void deleteConv(conv.id)}
                      className="text-danger text-label-sm px-xs"
                    >
                      ×
                    </button>
                  </div>
                ))}
              </div>
            )}
          </aside>

          <section className="lg:col-span-3 bg-surface border border-border rounded-lg flex flex-col overflow-hidden">
            <div className="p-lg flex flex-col gap-md min-h-[380px] max-h-[540px] overflow-y-auto">
              {messages.length === 0 ? (
                <div className="text-center text-on-surface-variant my-auto flex flex-col gap-xs">
                  <p className="font-title text-title-md text-on-surface">Ask a credit-health question</p>
                  <p className="font-body text-body-sm">
                    Educational mode works without sharing any personal financial data. Never enter card numbers, CVVs, OTPs, or passwords.
                  </p>
                </div>
              ) : (
                messages.map((msg) =>
                  msg.role === 'user' ? (
                    <div key={msg.id} className="flex justify-end">
                      <div className="max-w-prose bg-primary text-on-primary rounded-lg px-md py-sm font-body text-body-md">
                        {msg.content}
                      </div>
                    </div>
                  ) : (
                    <div key={msg.id} className="flex items-start gap-sm">
                      <div className="w-8 h-8 rounded-full bg-secondary-container text-secondary-text flex items-center justify-center shrink-0">
                        <span className="material-symbols-outlined text-[18px]" aria-hidden="true">smart_toy</span>
                      </div>
                      <div className="min-w-0 max-w-prose bg-background border border-border rounded-lg p-md flex flex-col gap-xs">
                        <span className="font-label text-label-md text-secondary-text">
                          CreditCompass Coach {msg.provider ? `· ${msg.provider}` : ''}
                        </span>
                        <MarkdownContent content={msg.content} />
                        {msg.contextSummary && (
                          <span className="font-body text-body-sm text-on-surface-variant italic">
                            {msg.contextSummary}
                          </span>
                        )}
                        {msg.academyRefs.length > 0 && (
                          <div className="flex flex-wrap gap-sm pt-xs">
                            {msg.academyRefs.map((ref) => (
                              <Link
                                key={ref.slug}
                                href={`/academy/${ref.slug}`}
                                className="font-label text-label-sm text-secondary-text hover:underline"
                              >
                                Guide: {ref.title} →
                              </Link>
                            ))}
                          </div>
                        )}
                        {msg.status === 'completed' && (
                          <div className="flex items-center gap-sm pt-xs">
                            <button
                              type="button"
                              onClick={() => void submitFeedback(msg.id, 'helpful')}
                              className="text-label-sm text-on-surface-variant hover:text-primary"
                            >
                              Helpful
                            </button>
                            <button
                              type="button"
                              onClick={() => void submitFeedback(msg.id, 'not_helpful')}
                              className="text-label-sm text-on-surface-variant hover:text-danger"
                            >
                              Not helpful
                            </button>
                          </div>
                        )}
                      </div>
                    </div>
                  ),
                )
              )}
            </div>

            <form
              onSubmit={(e) => {
                e.preventDefault();
                void sendText(input);
              }}
              className="p-md border-t border-border bg-background flex items-center gap-sm"
            >
              <input
                type="text"
                value={input}
                onChange={(e) => setInput(e.target.value)}
                placeholder="Ask about credit utilisation, EMIs, or reports..."
                className="flex-1 rounded border border-border bg-surface px-md py-sm text-body-md text-on-surface"
              />
              <button
                type="submit"
                disabled={sending || !input.trim()}
                className="inline-flex items-center gap-xs px-md py-sm rounded bg-primary text-on-primary font-label text-label-lg disabled:opacity-60"
              >
                <span>{sending ? 'Sending...' : 'Send'}</span>
              </button>
            </form>
          </section>
        </div>
      )}
    </AppShell>
  );
}
