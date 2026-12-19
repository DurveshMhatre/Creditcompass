'use client';

import { useCallback, useEffect, useState, type FormEvent } from 'react';
import Link from 'next/link';
import { ApiClientError, createApiClient } from '@creditcompass/api-client';
import type { CreditScoreEntryDto } from '@creditcompass/contracts';
import { SCORE_RANGE, formatIndianDate } from '@creditcompass/domain';
import { colors, radius, spacing } from '@creditcompass/design-tokens';
import { AppShell } from '@/components/AppShell';
import { getSupabaseBrowserClient } from '@/lib/supabase/client';

const API_BASE_URL = process.env.NEXT_PUBLIC_API_BASE_URL ?? 'http://127.0.0.1:4000';

const inputStyle = {
  width: '100%',
  boxSizing: 'border-box' as const,
  padding: `${spacing.sm}px 12px`,
  borderRadius: radius.sm,
  border: `1px solid ${colors.surface.border}`,
  fontSize: 14,
};

export default function ScoresPage() {
  const [items, setItems] = useState<CreditScoreEntryDto[]>([]);
  const [score, setScore] = useState('');
  const [provider, setProvider] = useState('Self-reported');
  const [date, setDate] = useState(() => new Date().toISOString().slice(0, 10));
  const [note, setNote] = useState('');
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [message, setMessage] = useState<string | null>(null);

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
      setItems(await client.listCreditScores());
    } catch (err) {
      setError(err instanceof ApiClientError ? err.message : 'Unable to load scores.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  async function handleAdd(e: FormEvent) {
    e.preventDefault();
    setError(null);
    setMessage(null);
    const num = Number(score);
    if (!Number.isInteger(num) || num < SCORE_RANGE.min || num > SCORE_RANGE.max) {
      setError(`Score must be an integer between ${SCORE_RANGE.min} and ${SCORE_RANGE.max}.`);
      return;
    }

    setSaving(true);
    try {
      await client.createCreditScore({
        score: num,
        provider: provider.trim(),
        recordedAt: new Date(`${date}T00:00:00.000Z`).toISOString(),
        note: note.trim() || undefined,
      });
      setScore('');
      setNote('');
      setMessage('Score entry saved (marked User-Provided).');
      await load();
    } catch (err) {
      setError(err instanceof ApiClientError ? err.message : 'Unable to save score.');
    } finally {
      setSaving(false);
    }
  }

  async function handleDelete(id: string) {
    if (!window.confirm('Delete this score entry from your history?')) return;
    setError(null);
    try {
      await client.deleteCreditScore(id);
      await load();
    } catch (err) {
      setError(err instanceof ApiClientError ? err.message : 'Unable to delete entry.');
    }
  }

  const latest = items[0] ?? null;
  const pct = latest
    ? Math.max(0, Math.min(100, Math.round(((latest.score - SCORE_RANGE.min) / (SCORE_RANGE.max - SCORE_RANGE.min)) * 100)))
    : 0;

  return (
    <AppShell
      title="Credit Score Tracker"
      subtitle={`India scale ${SCORE_RANGE.min}–${SCORE_RANGE.max} · Source-labelled history`}
    >
      <div style={{ display: 'grid', gap: spacing.md }}>
        <section
          style={{
            backgroundColor: colors.surface.card,
            border: `1px solid ${colors.surface.border}`,
            borderRadius: radius.lg,
            padding: spacing.lg,
          }}
        >
          {latest ? (
            <div>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: spacing.sm }}>
                <div style={{ fontSize: 44, fontWeight: 800, color: colors.navy[900] }}>
                  {latest.score}{' '}
                  <span style={{ fontSize: 15, fontWeight: 500, color: colors.text.muted }}>/ {SCORE_RANGE.max}</span>
                </div>
                <span
                  style={{
                    padding: '4px 10px',
                    borderRadius: radius.full,
                    backgroundColor: colors.teal[100],
                    color: colors.teal[600],
                    fontSize: 12,
                    fontWeight: 700,
                  }}
                >
                  User-Provided · {latest.provider}
                </span>
              </div>
              <div
                style={{
                  marginTop: spacing.sm,
                  height: 10,
                  borderRadius: radius.full,
                  backgroundColor: colors.surface.border,
                  overflow: 'hidden',
                }}
              >
                <div
                  style={{
                    width: `${pct}%`,
                    height: '100%',
                    background: `linear-gradient(90deg, ${colors.teal[600]}, ${colors.teal[400]})`,
                  }}
                />
              </div>
              <p style={{ color: colors.text.secondary, fontSize: 13, margin: `${spacing.sm}px 0 0` }}>
                Recorded {formatIndianDate(latest.recordedAt)} · <em>Not officially verified by CreditCompass</em>
              </p>
            </div>
          ) : (
            <p style={{ color: colors.text.muted, margin: 0 }}>
              No credit score added yet. Add a score you checked elsewhere to track changes over time.
            </p>
          )}
        </section>

      <section
        style={{
          backgroundColor: colors.surface.card,
          border: `1px solid ${colors.surface.border}`,
          borderRadius: radius.lg,
          padding: spacing.lg,
        }}
      >
        <h2 style={{ color: colors.navy[900], marginTop: 0 }}>Add Score Entry</h2>
        <form onSubmit={(e) => void handleAdd(e)} style={{ display: 'grid', gap: spacing.sm }}>
          <label style={{ display: 'grid', gap: 4, fontSize: 13 }}>
            Score ({SCORE_RANGE.min}–{SCORE_RANGE.max})
            <input
              type="number"
              min={SCORE_RANGE.min}
              max={SCORE_RANGE.max}
              value={score}
              onChange={(e) => setScore(e.target.value)}
              style={inputStyle}
              required
            />
          </label>
          <label style={{ display: 'grid', gap: 4, fontSize: 13 }}>
            Provider / source label
            <input value={provider} onChange={(e) => setProvider(e.target.value)} style={inputStyle} required />
          </label>
          <label style={{ display: 'grid', gap: 4, fontSize: 13 }}>
            Score date
            <input type="date" value={date} onChange={(e) => setDate(e.target.value)} style={inputStyle} required />
          </label>
          <label style={{ display: 'grid', gap: 4, fontSize: 13 }}>
            Note (optional)
            <input value={note} onChange={(e) => setNote(e.target.value)} style={inputStyle} />
          </label>

          {error && (
            <p role="alert" style={{ color: colors.status.danger, fontSize: 13, margin: 0 }}>
              {error}
            </p>
          )}
          {message && (
            <p role="status" style={{ color: colors.status.positive, fontSize: 13, margin: 0 }}>
              {message}
            </p>
          )}

          <button
            type="submit"
            disabled={saving}
            style={{
              justifySelf: 'start',
              padding: `${spacing.sm}px ${spacing.md}px`,
              borderRadius: radius.sm,
              border: 'none',
              backgroundColor: colors.navy[900],
              color: colors.text.inverse,
              fontWeight: 600,
              cursor: saving ? 'not-allowed' : 'pointer',
            }}
          >
            {saving ? 'Saving…' : 'Save Score'}
          </button>
        </form>
      </section>

      <section
        style={{
          backgroundColor: colors.surface.card,
          border: `1px solid ${colors.surface.border}`,
          borderRadius: radius.lg,
          padding: spacing.lg,
        }}
      >
        <h2 style={{ color: colors.navy[900], marginTop: 0 }}>Score History</h2>
        {loading ? (
          <p style={{ color: colors.text.muted }}>Loading history…</p>
        ) : items.length === 0 ? (
          <p style={{ color: colors.text.muted }}>No history entries yet.</p>
        ) : (
          <ul style={{ listStyle: 'none', padding: 0, margin: 0, display: 'grid', gap: spacing.xs }}>
            {items.map((item) => (
              <li
                key={item.id}
                style={{
                  display: 'flex',
                  justifyContent: 'space-between',
                  alignItems: 'center',
                  padding: spacing.sm,
                  borderRadius: radius.sm,
                  border: `1px solid ${colors.surface.border}`,
                }}
              >
                <div>
                  <strong style={{ color: colors.navy[900] }}>{item.score}</strong> ·{' '}
                  <span style={{ color: colors.text.secondary, fontSize: 13 }}>
                    {item.provider} ({item.source}) · {formatIndianDate(item.recordedAt)}
                  </span>
                  {item.note && (
                    <div style={{ color: colors.text.muted, fontSize: 12 }}>{item.note}</div>
                  )}
                </div>
                <button
                  type="button"
                  onClick={() => void handleDelete(item.id)}
                  style={{
                    color: colors.status.danger,
                    border: `1px solid ${colors.surface.border}`,
                    backgroundColor: colors.surface.card,
                    borderRadius: radius.sm,
                    padding: `${spacing.xs}px ${spacing.sm}px`,
                    cursor: 'pointer',
                    fontSize: 12,
                  }}
                >
                  Delete
                </button>
              </li>
            ))}
          </ul>
        )}
      </section>
      </div>
    </AppShell>
  );
}
