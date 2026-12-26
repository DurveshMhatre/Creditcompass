'use client';

import { useCallback, useEffect, useMemo, useState, type FormEvent } from 'react';
import Link from 'next/link';
import type { CreditScoreEntryDto } from '@creditcompass/contracts';
import { SCORE_RANGE, formatIndianDate } from '@creditcompass/domain';
import { AppShell } from '@/components/AppShell';
import {
  RangeSelector,
  ScoreHistoryChart,
  filterScoresByRange,
  type ScoreRange,
} from '@/components/StitchCharts';
import {
  Icon,
  PageSection,
  SkeletonBlock,
  stitchAlertError,
  stitchAlertSuccess,
  stitchBtnPrimary,
  stitchBtnSecondary,
  stitchChipDanger,
  stitchChipPrimary,
  stitchChipSuccess,
  stitchChipWarning,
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

function scoreBand(score: number): { label: string; cls: string } {
  if (score >= 750) return { label: 'Strong', cls: stitchChipSuccess };
  if (score >= 650) return { label: 'Good', cls: stitchChipSuccess };
  if (score >= 550) return { label: 'Fair', cls: stitchChipWarning };
  return { label: 'Needs attention', cls: stitchChipDanger };
}

function sourceChip(item: CreditScoreEntryDto): { label: string; cls: string } {
  if (item.isOfficialBureauScore) return { label: 'Tracked entry', cls: stitchChipSuccess };
  if (item.source === 'illustrative') return { label: 'Illustrative sample', cls: stitchChipPrimary };
  if (item.source === 'app_calculated') return { label: 'App estimate', cls: stitchChipPrimary };
  if (item.source === 'bureau_provided') return { label: 'Tracked source', cls: stitchChipPrimary };
  return { label: 'Self-reported', cls: stitchChipPrimary };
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
  const [range, setRange] = useState<ScoreRange>('6M');

  const client = useMemo(() => createWebApiClient(), []);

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
  }, [client]);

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
      setMessage('Score entry saved with its source label.');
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

  const sortedDesc = useMemo(
    () =>
      [...items].sort(
        (a, b) => new Date(b.recordedAt).getTime() - new Date(a.recordedAt).getTime(),
      ),
    [items],
  );
  const latest = sortedDesc[0] ?? null;
  const previous = sortedDesc[1] ?? null;
  const deltaVsPrevious = latest && previous ? latest.score - previous.score : null;

  const sixMonth = useMemo(() => {
    const entries = filterScoresByRange(items, '6M');
    if (entries.length === 0) return null;
    const first = entries[0];
    const last = entries[entries.length - 1];
    const low = entries.reduce((min, entry) => (entry.score < min.score ? entry : min), first);
    return { low, netChange: last.score - first.score, first, last };
  }, [items]);

  const rangeSummary = useMemo(() => {
    const entries = filterScoresByRange(items, range);
    if (entries.length === 0) return null;
    return { count: entries.length, first: entries[0], last: entries[entries.length - 1] };
  }, [items, range]);

  const timeline = useMemo(
    () =>
      sortedDesc.map((item, index) => {
        const previousChronological = sortedDesc
          .slice(index + 1)
          .find(
            (candidate) =>
              new Date(candidate.recordedAt).getTime() < new Date(item.recordedAt).getTime(),
          );
        return {
          item,
          delta: previousChronological ? item.score - previousChronological.score : null,
        };
      }),
    [sortedDesc],
  );

  const latestBand = latest ? scoreBand(latest.score) : null;
  const latestSource = latest ? sourceChip(latest) : null;

  return (
    <AppShell
      title="Credit Score History"
      subtitle={`Illuminating how your illustrative score has evolved on the ${SCORE_RANGE.min}–${SCORE_RANGE.max} Indian scale. Scores are self-reported, app estimates or illustrative samples.`}
    >
      {error && (
        <div role="alert" className={`${stitchAlertError} flex flex-wrap items-center justify-between gap-sm`}>
          <span>{error}</span>
          <button
            type="button"
            onClick={() => void load()}
            className="font-label text-label-md underline underline-offset-2"
          >
            Try again
          </button>
        </div>
      )}
      {message && (
        <p role="status" className={stitchAlertSuccess}>
          {message}
        </p>
      )}

      {loading && items.length === 0 ? (
        <div className="flex flex-col gap-lg" aria-busy="true" aria-label="Loading credit score history">
          <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-lg">
            <SkeletonBlock className="h-40" />
            <SkeletonBlock className="h-40" />
            <SkeletonBlock className="h-40" />
            <SkeletonBlock className="h-40" />
          </div>
          <SkeletonBlock className="h-72 w-full" />
          <SkeletonBlock className="h-48 w-full" />
        </div>
      ) : (
        <>
          {/* Summary cards (Stitch 10._credit_score_history) */}
          <section
            aria-label="Credit score analysis"
            className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-lg"
          >
            <article className="bg-primary text-on-primary rounded-lg p-lg flex flex-col justify-between gap-sm shadow-card">
              <div className="flex items-start justify-between gap-sm">
                <h2 className="font-label text-label-md text-primary-container">
                  Current score
                </h2>
                {latestSource ? (
                  <span className={`${latestSource.cls} px-sm py-xs rounded-full font-label text-label-md`}>
                    {latestSource.label}
                  </span>
                ) : (
                  <span className="px-sm py-xs rounded-full bg-white/10 text-primary-container font-label text-label-md">
                    No score yet
                  </span>
                )}
              </div>
              {latest && latestBand ? (
                <>
                  <div className="flex flex-wrap items-end gap-sm">
                    <span className="font-headline text-[48px] leading-none text-on-primary tabular-nums">
                      {latest.score}
                    </span>
                    <span className={`${latestBand.cls} px-sm py-xs rounded-full font-label text-label-md`}>
                      {latestBand.label}
                    </span>
                  </div>
                  <p className="font-body text-body-sm text-primary-container">
                    {deltaVsPrevious !== null && previous
                      ? `${deltaVsPrevious > 0 ? `+${deltaVsPrevious}` : deltaVsPrevious} pts vs previous ${previous.score}`
                      : 'Only one entry recorded — no trend yet'}
                  </p>
                  <p className="font-body text-body-sm text-primary-container">
                    Recorded {formatIndianDate(latest.recordedAt)} · {latest.provider}
                  </p>
                </>
              ) : (
                <div className="flex flex-col gap-xs">
                  <span className="font-headline text-headline-md text-on-primary">—</span>
                  <p className="font-body text-body-sm text-primary-container">
                    Add a score you checked with a provider to start tracking.
                  </p>
                  <a
                    href="#add-score"
                    className="inline-flex items-center gap-xs self-start mt-xs px-md py-sm min-h-[40px] rounded bg-accent text-on-accent font-label text-label-md"
                  >
                    <Icon name="add" className="text-[18px]" />
                    Add score
                  </a>
                </div>
              )}
            </article>

            <article className="glass border border-border rounded-lg p-lg flex flex-col justify-between gap-sm">
              <h2 className="font-label text-label-md text-on-surface-variant">Previous score</h2>
              <span className="font-headline text-headline-lg text-on-surface tabular-nums">
                {previous ? previous.score : '—'}
              </span>
              <p className="font-body text-body-sm text-on-surface-variant">
                {previous
                  ? `${previous.provider} · ${formatIndianDate(previous.recordedAt)}`
                  : 'No earlier score entry recorded.'}
              </p>
            </article>

            <article className="glass border border-border rounded-lg p-lg flex flex-col justify-between gap-sm">
              <h2 className="font-label text-label-md text-on-surface-variant">6-month low</h2>
              <span className="font-headline text-headline-lg text-on-surface tabular-nums">
                {sixMonth ? sixMonth.low.score : '—'}
              </span>
              <p className="font-body text-body-sm text-on-surface-variant">
                {sixMonth
                  ? `Recorded ${formatIndianDate(sixMonth.low.recordedAt)} · ${sixMonth.low.provider}`
                  : 'No entries in the last 6 months.'}
              </p>
            </article>

            <article className="glass border border-border rounded-lg p-lg flex flex-col justify-between gap-sm">
              <h2 className="font-label text-label-md text-on-surface-variant">6-month net change</h2>
              <span
                className={`font-headline text-headline-lg tabular-nums ${
                  sixMonth && sixMonth.netChange > 0
                    ? 'text-secondary-text'
                    : sixMonth && sixMonth.netChange < 0
                      ? 'text-danger'
                      : 'text-on-surface'
                }`}
              >
                {sixMonth
                  ? sixMonth.netChange > 0
                    ? `+${sixMonth.netChange} pts`
                    : `${sixMonth.netChange} pts`
                  : '—'}
              </span>
              <p className="font-body text-body-sm text-on-surface-variant">
                {sixMonth
                  ? `From ${sixMonth.first.score} (${formatIndianDate(sixMonth.first.recordedAt)}) to ${sixMonth.last.score} (${formatIndianDate(sixMonth.last.recordedAt)}). Illustrative movement only.`
                  : 'Add at least two entries to see net change.'}
              </p>
            </article>
          </section>

          {/* Historical score trajectory */}
          <section className="glass border border-border rounded-lg p-lg lg:p-xl flex flex-col gap-md">
            <div className="flex flex-wrap items-start justify-between gap-sm">
              <div className="flex flex-col gap-xs">
                <h2 className="font-headline text-headline-sm text-on-surface">
                  Historical score trajectory
                </h2>
                <p className="font-body text-body-sm text-on-surface-variant">
                  {rangeSummary
                    ? `${rangeSummary.count} ${rangeSummary.count === 1 ? 'entry' : 'entries'} in ${range} · from ${rangeSummary.first.score} to ${rangeSummary.last.score}`
                    : 'Select a time range to inspect recorded score snapshots.'}
                </p>
              </div>
              <RangeSelector value={range} onChange={setRange} label="Score history time range" />
            </div>

            {items.length === 0 ? (
              <div className="rounded-lg border border-dashed border-border p-lg flex flex-col items-center gap-sm text-center">
                <Icon name="trending_up" className="text-[28px] text-on-surface-variant" />
                <p className="font-title text-title-md text-on-surface">
                  No score history recorded yet
                </p>
                <p className="font-body text-body-sm text-on-surface-variant max-w-md">
                  Add a self-reported score to see how your illustrative trajectory changes over
                  time. Not a credit bureau score.
                </p>
                <a
                  href="#add-score"
                  className="inline-flex items-center gap-xs px-md py-sm min-h-[44px] rounded bg-primary text-on-primary font-label text-label-lg"
                >
                  <Icon name="add" className="text-[18px]" />
                  Add score entry
                </a>
              </div>
            ) : (
              <div className="rounded-md glass-soft border border-border p-sm sm:p-md">
                <ScoreHistoryChart
                  entries={items}
                  range={range}
                  ariaLabel={`Credit score history trajectory for ${range}`}
                />
              </div>
            )}
            <p className="font-body text-body-sm text-on-surface-variant">
              Illustrative, app-estimated or self-reported history.
              CreditCompass does not guarantee score movements.
            </p>
          </section>

          {/* Add score entry */}
          <PageSection
            title="Add score entry"
            subtitle="Log a score you checked elsewhere with its source label and date. CreditCompass stores the entry as you record it."
            className="scroll-mt-24"
          >
            <form
              id="add-score"
              onSubmit={(e) => void handleAdd(e)}
              className="grid grid-cols-1 gap-md md:grid-cols-2"
            >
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

              <div className="md:col-span-2">
                <button type="submit" disabled={saving} className={stitchBtnPrimary}>
                  <Icon name="add" className="text-[18px]" />
                  {saving ? 'Saving…' : 'Save Score'}
                </button>
              </div>
            </form>
          </PageSection>

          {/* Score events timeline */}
          <section className="glass border border-border rounded-lg p-lg lg:p-xl flex flex-col gap-md">
            <div className="flex flex-wrap items-start justify-between gap-sm">
              <div className="flex flex-col gap-xs">
                <h2 className="font-headline text-headline-sm text-on-surface">
                  Score events timeline
                </h2>
                <p className="font-body text-body-sm text-on-surface-variant">
                  Each recorded score entry with its change from the prior chronological entry.
                  Edit or remove entries you previously logged.
                </p>
              </div>
              <span className="font-label text-label-md text-on-surface-variant">
                {items.length} {items.length === 1 ? 'entry' : 'entries'}
              </span>
            </div>

            {items.length === 0 ? (
              <p className="font-body text-body-md text-on-surface-variant">
                No history entries yet. Add a score above to begin your timeline.
              </p>
            ) : (
              <ol className="list-none p-0 m-0 flex flex-col gap-md">
                {timeline.map(({ item, delta }) => (
                  <li key={item.id} className="rounded-lg border border-border glass-soft p-md">
                    {editingId === item.id ? (
                      <form onSubmit={(e) => void saveEdit(item, e)} className="flex flex-col gap-md">
                        <strong className="font-label text-label-lg text-on-surface">
                          Edit score entry
                        </strong>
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
                      <div className="flex flex-wrap items-start justify-between gap-md">
                        <div className="flex min-w-0 flex-1 items-start gap-sm">
                          <span
                            className={`inline-flex min-w-[64px] items-center justify-center rounded-full px-sm py-xs font-label text-label-md tabular-nums shrink-0 ${
                              delta === null
                                ? stitchChipPrimary
                                : delta > 0
                                  ? stitchChipSuccess
                                  : delta < 0
                                    ? stitchChipDanger
                                    : stitchChipPrimary
                            }`}
                          >
                            {delta === null
                              ? 'Start'
                              : `${delta > 0 ? '+' : ''}${delta} pts`}
                          </span>
                          <div className="min-w-0 flex-1 flex flex-col gap-xs">
                            <p className="font-label text-label-lg text-on-surface">
                              <span className="tabular-nums text-headline-sm font-bold mr-xs">
                                {item.score}
                              </span>
                              {item.provider}
                            </p>
                            <div className="flex flex-wrap items-center gap-xs">
                              <span className={`${sourceChip(item).cls} self-start`}>
                                {sourceChip(item).label}
                              </span>
                              <span className="font-body text-body-sm text-on-surface-variant">
                                {formatIndianDate(item.recordedAt)}
                              </span>
                            </div>
                            {item.note ? (
                              <p className="font-body text-body-sm text-on-surface-variant">
                                {item.note}
                              </p>
                            ) : null}
                          </div>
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
                            className="inline-flex min-h-[36px] items-center gap-xs rounded border border-border glass-soft px-sm py-xs font-label text-label-md text-on-danger-container hover:bg-danger-container disabled:opacity-60"
                          >
                            <Icon name="delete" className="text-[16px]" />
                            {busyId === item.id ? '…' : 'Delete'}
                          </button>
                        </div>
                      </div>
                    )}
                  </li>
                ))}
              </ol>
            )}
          </section>

          <p className="font-body text-body-sm text-on-surface-variant">
            Want to review your broader credit health?{' '}
            <Link href="/health" className="text-secondary-text underline underline-offset-2 hover:text-primary">
              Open Credit Health
            </Link>
          </p>
        </>
      )}
    </AppShell>
  );
}
