'use client';

import { useCallback, useEffect, useState, type FormEvent } from 'react';
import Link from 'next/link';
import type { CreditScoreEntryDto } from '@creditcompass/contracts';
import { SCORE_RANGE, formatIndianDate } from '@creditcompass/domain';
import { AppShell } from '@/components/AppShell';
import {
  Icon,
  PageSection,
  SkeletonBlock,
  stitchAlertError,
  stitchAlertSuccess,
  stitchBtnPrimary,
  stitchBtnSecondary,
  stitchChipPrimary,
  stitchInput,
  stitchLabel,
} from '@/components/StitchUI';
import { createWebApiClient, getWebApiErrorMessage } from '@/lib/api';

const DATE_PATTERN = /^\d{4}-\d{2}-\d{2}$/;

function dateInputToIso(value: string): string | null {
  const trimmed = value.trim();
  if (!DATE_PATTERN.test(trimmed)) return null;
  const parsed = new Date(`${trimmed}T00:00:00.000Z`);
  if (Number.isNaN(parsed.getTime())) return null;
  return parsed.toISOString();
}

export default function ScoresPage() {
  const [items, setItems] = useState<CreditScoreEntryDto[]>([]);
  const [score, setScore] = useState('');
  const [provider, setProvider] = useState('Self-reported');
  const [date, setDate] = useState(() => new Date().toISOString().slice(0, 10));
  const [note, setNote] = useState('');
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editScore, setEditScore] = useState('');
  const [editProvider, setEditProvider] = useState('');
  const [editDate, setEditDate] = useState('');
  const [editNote, setEditNote] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [message, setMessage] = useState<string | null>(null);

  const client = createWebApiClient();

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      setItems(await client.listCreditScores());
    } catch (err) {
      setError(getWebApiErrorMessage(err, 'Unable to load scores.'));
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
    const recordedAt = dateInputToIso(date);
    if (!recordedAt) {
      setError('Enter a valid score date as YYYY-MM-DD.');
      return;
    }
    if (!provider.trim()) {
      setError('Enter a provider or source label.');
      return;
    }

    setSaving(true);
    try {
      await client.createCreditScore({
        score: num,
        provider: provider.trim(),
        recordedAt,
        note: note.trim() || undefined,
      });
      setScore('');
      setNote('');
      setMessage('Score entry saved (marked User-Provided).');
      await load();
    } catch (err) {
      setError(getWebApiErrorMessage(err, 'Unable to save score.'));
    } finally {
      setSaving(false);
    }
  }

  function startEdit(item: CreditScoreEntryDto) {
    setError(null);
    setMessage(null);
    setEditingId(item.id);
    setEditScore(String(item.score));
    setEditProvider(item.provider);
    setEditDate(item.recordedAt.slice(0, 10));
    setEditNote(item.note ?? '');
  }

  function cancelEdit() {
    setEditingId(null);
    setError(null);
  }

  async function saveEdit(item: CreditScoreEntryDto, e: FormEvent) {
    e.preventDefault();
    setError(null);
    setMessage(null);
    const num = Number(editScore);
    if (!Number.isInteger(num) || num < SCORE_RANGE.min || num > SCORE_RANGE.max) {
      setError(`Score must be an integer between ${SCORE_RANGE.min} and ${SCORE_RANGE.max}.`);
      return;
    }
    const recordedAt = dateInputToIso(editDate);
    if (!recordedAt) {
      setError('Enter a valid score date as YYYY-MM-DD.');
      return;
    }
    if (!editProvider.trim()) {
      setError('Enter a provider or source label.');
      return;
    }

    setBusyId(item.id);
    try {
      await client.updateCreditScore(item.id, {
        score: num,
        provider: editProvider.trim(),
        recordedAt,
        note: editNote.trim() ? editNote.trim() : null,
        expectedVersion: item.version,
      });
      setEditingId(null);
      setMessage('Score entry updated.');
      await load();
    } catch (err) {
      setError(getWebApiErrorMessage(err, 'Unable to update score.'));
    } finally {
      setBusyId(null);
    }
  }

  async function handleDelete(item: CreditScoreEntryDto) {
    if (!window.confirm('Delete this score entry from your history?')) return;
    setError(null);
    setMessage(null);
    setBusyId(item.id);
    try {
      await client.deleteCreditScore(item.id);
      if (editingId === item.id) setEditingId(null);
      await load();
    } catch (err) {
      setError(getWebApiErrorMessage(err, 'Unable to delete entry.'));
    } finally {
      setBusyId(null);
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
      <div className="flex flex-col gap-lg">
        <PageSection
          title="Latest recorded score"
          subtitle="Scores are self-reported unless clearly marked as bureau-provided. CreditCompass does not pull bureau data."
        >
          {latest ? (
            <div className="flex flex-col gap-sm">
              <div className="flex flex-wrap items-center justify-between gap-sm">
                <p className="font-headline text-display-lg-mobile text-primary tabular-nums">
                  {latest.score}{' '}
                  <span className="font-body text-body-md text-on-surface-variant">/ {SCORE_RANGE.max}</span>
                </p>
                <span className={stitchChipPrimary}>
                  <Icon name="verified" className="text-[16px]" />
                  {latest.isOfficialBureauScore ? 'Bureau-provided' : 'User-Provided'} · {latest.provider}
                </span>
              </div>
              <div className="h-2.5 w-full overflow-hidden rounded-full bg-surface-container" aria-hidden="true">
                <div
                  className="h-full rounded-full bg-secondary"
                  style={{ width: `${pct}%` }}
                />
              </div>
              <p className="font-body text-body-sm text-on-surface-variant">
                Recorded {formatIndianDate(latest.recordedAt)} · <em>Not officially verified by CreditCompass</em>
              </p>
            </div>
          ) : (
            <p className="font-body text-body-md text-on-surface-variant">
              No credit score added yet. Add a score you checked elsewhere to track changes over time.
            </p>
          )}
        </PageSection>

        <PageSection title="Add score entry" subtitle="Log a score you checked with a bureau or provider.">
          <form onSubmit={(e) => void handleAdd(e)} className="grid grid-cols-1 gap-md md:grid-cols-2">
            <div className="flex flex-col gap-xs">
              <label htmlFor="score-value" className={stitchLabel}>
                Score ({SCORE_RANGE.min}–{SCORE_RANGE.max})
              </label>
              <input
                id="score-value"
                type="number"
                min={SCORE_RANGE.min}
                max={SCORE_RANGE.max}
                value={score}
                onChange={(e) => setScore(e.target.value)}
                className={stitchInput}
                required
              />
            </div>
            <div className="flex flex-col gap-xs">
              <label htmlFor="score-provider" className={stitchLabel}>
                Provider / source label
              </label>
              <input
                id="score-provider"
                value={provider}
                onChange={(e) => setProvider(e.target.value)}
                className={stitchInput}
                required
              />
            </div>
            <div className="flex flex-col gap-xs">
              <label htmlFor="score-date" className={stitchLabel}>
                Score date
              </label>
              <input
                id="score-date"
                type="date"
                value={date}
                onChange={(e) => setDate(e.target.value)}
                className={stitchInput}
                required
              />
            </div>
            <div className="flex flex-col gap-xs">
              <label htmlFor="score-note" className={stitchLabel}>
                Note (optional)
              </label>
              <input
                id="score-note"
                value={note}
                onChange={(e) => setNote(e.target.value)}
                className={stitchInput}
              />
            </div>

            {error && (
              <p role="alert" className={`${stitchAlertError} md:col-span-2`}>
                {error}
              </p>
            )}
            {message && (
              <p role="status" className={`${stitchAlertSuccess} md:col-span-2`}>
                {message}
              </p>
            )}

            <div className="md:col-span-2">
              <button type="submit" disabled={saving} className={stitchBtnPrimary}>
                <Icon name="add" className="text-[18px]" />
                {saving ? 'Saving…' : 'Save Score'}
              </button>
            </div>
          </form>
        </PageSection>

        <PageSection title="Score history" subtitle="Edit or remove entries you previously recorded.">
          {loading ? (
            <div className="flex flex-col gap-sm" aria-busy="true" aria-label="Loading score history">
              <SkeletonBlock className="h-16 w-full" />
              <SkeletonBlock className="h-16 w-full" />
              <SkeletonBlock className="h-16 w-full" />
            </div>
          ) : items.length === 0 ? (
            <div className="flex flex-col items-center gap-sm rounded-lg border border-dashed border-border p-lg text-center">
              <Icon name="trending_up" className="text-[26px] text-on-surface-variant" />
              <p className="font-body text-body-md text-on-surface-variant">No history entries yet.</p>
            </div>
          ) : (
            <ul className="flex list-none flex-col gap-sm p-0">
              {items.map((item) => (
                <li key={item.id} className="rounded-lg border border-border bg-surface p-md">
                  {editingId === item.id ? (
                    <form onSubmit={(e) => void saveEdit(item, e)} className="flex flex-col gap-md">
                      <strong className="font-label text-label-lg text-on-surface">Edit score entry</strong>
                      <div className="grid grid-cols-1 gap-md md:grid-cols-2">
                        <div className="flex flex-col gap-xs">
                          <label htmlFor={`edit-score-${item.id}`} className={stitchLabel}>
                            Score ({SCORE_RANGE.min}–{SCORE_RANGE.max})
                          </label>
                          <input
                            id={`edit-score-${item.id}`}
                            type="number"
                            min={SCORE_RANGE.min}
                            max={SCORE_RANGE.max}
                            value={editScore}
                            onChange={(e) => setEditScore(e.target.value)}
                            className={stitchInput}
                            required
                          />
                        </div>
                        <div className="flex flex-col gap-xs">
                          <label htmlFor={`edit-provider-${item.id}`} className={stitchLabel}>
                            Provider / source label
                          </label>
                          <input
                            id={`edit-provider-${item.id}`}
                            value={editProvider}
                            onChange={(e) => setEditProvider(e.target.value)}
                            className={stitchInput}
                            required
                          />
                        </div>
                        <div className="flex flex-col gap-xs">
                          <label htmlFor={`edit-date-${item.id}`} className={stitchLabel}>
                            Score date
                          </label>
                          <input
                            id={`edit-date-${item.id}`}
                            type="date"
                            value={editDate}
                            onChange={(e) => setEditDate(e.target.value)}
                            className={stitchInput}
                            required
                          />
                        </div>
                        <div className="flex flex-col gap-xs">
                          <label htmlFor={`edit-note-${item.id}`} className={stitchLabel}>
                            Note (optional)
                          </label>
                          <input
                            id={`edit-note-${item.id}`}
                            value={editNote}
                            onChange={(e) => setEditNote(e.target.value)}
                            className={stitchInput}
                          />
                        </div>
                      </div>
                      <div className="flex flex-wrap gap-sm">
                        <button
                          type="button"
                          disabled={busyId === item.id}
                          onClick={cancelEdit}
                          className={stitchBtnSecondary}
                        >
                          Cancel
                        </button>
                        <button type="submit" disabled={busyId === item.id} className={stitchBtnPrimary}>
                          {busyId === item.id ? 'Saving…' : 'Save Changes'}
                        </button>
                      </div>
                    </form>
                  ) : (
                    <div className="flex flex-wrap items-center justify-between gap-sm">
                      <div className="min-w-0">
                        <p className="font-label text-label-lg text-on-surface">
                          <span className="tabular-nums">{item.score}</span> ·{' '}
                          <span className="font-body text-body-sm text-on-surface-variant">
                            {item.provider} ({item.source}) · {formatIndianDate(item.recordedAt)}
                          </span>
                        </p>
                        {item.note && (
                          <p className="mt-xs font-body text-body-sm text-on-surface-variant">{item.note}</p>
                        )}
                      </div>
                      <div className="flex shrink-0 gap-xs">
                        <button
                          type="button"
                          disabled={busyId === item.id}
                          onClick={() => startEdit(item)}
                          className={`${stitchBtnSecondary} min-h-[36px] px-sm py-xs`}
                        >
                          <Icon name="edit" className="text-[16px]" />
                          Edit
                        </button>
                        <button
                          type="button"
                          disabled={busyId === item.id}
                          onClick={() => void handleDelete(item)}
                          className="inline-flex min-h-[36px] items-center gap-xs rounded border border-border bg-surface px-sm py-xs font-label text-label-md text-on-danger-container hover:bg-danger-container disabled:opacity-60"
                        >
                          <Icon name="delete" className="text-[16px]" />
                          {busyId === item.id ? '…' : 'Delete'}
                        </button>
                      </div>
                    </div>
                  )}
                </li>
              ))}
            </ul>
          )}
        </PageSection>

        <p className="font-body text-body-sm text-on-surface-variant">
          Want to review your broader credit health?{' '}
          <Link href="/health" className="text-secondary-text underline underline-offset-2 hover:text-primary">
            Open Credit Health
          </Link>
        </p>
      </div>
    </AppShell>
  );
}
