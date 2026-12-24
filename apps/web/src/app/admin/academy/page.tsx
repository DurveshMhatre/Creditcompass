'use client';

import { useCallback, useEffect, useState } from 'react';
import { ApiClientError } from '@creditcompass/api-client';
import type { AcademyArticleDetailDto, CreateAcademyArticleInput } from '@creditcompass/contracts';
import { AppShell } from '@/components/AppShell';
import { createWebApiClient, getWebApiErrorMessage } from '@/lib/api';

export default function AdminAcademyCmsPage() {
  const [articles, setArticles] = useState<AcademyArticleDetailDto[]>([]);
  const [slug, setSlug] = useState('');
  const [title, setTitle] = useState('');
  const [summary, setSummary] = useState('');
  const [categorySlug, setCategorySlug] = useState('utilisation');
  const [readTimeMinutes, setReadTimeMinutes] = useState('5');
  const [bodyMarkdown, setBodyMarkdown] = useState('');
  const [status, setStatus] = useState<CreateAcademyArticleInput['status']>('draft');
  const [loading, setLoading] = useState(true);
  const [forbidden, setForbidden] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const getClient = useCallback(() => createWebApiClient(), []);

  const load = useCallback(async () => {
    setLoading(true);
    setForbidden(false);
    setError(null);
    try {
      setArticles(await getClient().adminListAcademyArticles());
    } catch (err) {
      if (err instanceof ApiClientError && err.status === 403) {
        setForbidden(true);
      } else {
        setError(getWebApiErrorMessage(err, 'Unable to load CMS articles.'));
      }
    } finally {
      setLoading(false);
    }
  }, [getClient]);

  useEffect(() => {
    void load();
  }, [load]);

  async function handleCreate(e: React.FormEvent) {
    e.preventDefault();
    setSaving(true);
    setError(null);
    try {
      await getClient().adminCreateAcademyArticle({
        slug: slug.trim().toLowerCase(),
        title: title.trim(),
        summary: summary.trim(),
        categorySlug,
        readTimeMinutes: Number(readTimeMinutes) || 5,
        bodyMarkdown: bodyMarkdown.trim(),
        status,
      });
      setSlug('');
      setTitle('');
      setSummary('');
      setBodyMarkdown('');
      await load();
    } catch (err) {
      setError(getWebApiErrorMessage(err, 'Unable to create article.'));
    } finally {
      setSaving(false);
    }
  }

  async function updateStatus(id: string, nextStatus: AcademyArticleDetailDto['status']) {
    try {
      await getClient().adminUpdateAcademyArticle(id, { status: nextStatus });
      await load();
    } catch (err) {
      setError(getWebApiErrorMessage(err, 'Unable to update status.'));
    }
  }

  async function handleDelete(id: string) {
    try {
      await getClient().adminDeleteAcademyArticle(id);
      await load();
    } catch (err) {
      setError(getWebApiErrorMessage(err, 'Unable to delete article.'));
    }
  }

  return (
    <AppShell
      title="Credit Academy CMS"
      subtitle="Protected admin workspace — requires server-side app_role = 'admin' verified by AdminGuard and RLS."
    >
      {loading ? (
        <div className="bg-surface border border-border rounded-lg p-xl text-on-surface-variant">
          Checking admin access...
        </div>
      ) : forbidden ? (
        <div role="alert" className="bg-warning-container text-on-warning-container border border-warning rounded-lg p-lg flex flex-col gap-xs">
          <h2 className="font-title text-title-md">Administrator access required (403)</h2>
          <p className="font-body text-body-md">
            Your account has standard user permissions. Only accounts with <code>app_role = &apos;admin&apos;</code>{' '}
            in PostgreSQL (set by the DB owner in Supabase SQL Editor) can manage Credit Academy articles.
          </p>
        </div>
      ) : (
        <>
          {error && (
            <div role="alert" className="bg-danger-container text-on-danger-container border border-danger rounded-md p-md text-body-md">
              {error}
            </div>
          )}

          <form onSubmit={(e) => void handleCreate(e)} className="bg-surface border border-border rounded-lg p-lg flex flex-col gap-md">
            <h2 className="font-title text-title-md text-on-surface">Create new guide</h2>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-md">
              <input
                required
                placeholder="slug (e.g. understanding-emi-ratios)"
                value={slug}
                onChange={(e) => setSlug(e.target.value)}
                className="rounded border border-border px-md py-sm text-body-md"
              />
              <input
                required
                placeholder="Title"
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                className="rounded border border-border px-md py-sm text-body-md"
              />
              <select
                value={categorySlug}
                onChange={(e) => setCategorySlug(e.target.value)}
                className="rounded border border-border px-md py-sm text-body-md"
              >
                <option value="utilisation">Utilisation</option>
                <option value="payment-habits">Payment Habits</option>
                <option value="credit-reports">Credit Reports</option>
                <option value="first-time-credit">First-Time Credit</option>
              </select>
              <div className="flex gap-sm">
                <input
                  type="number"
                  min={1}
                  max={60}
                  value={readTimeMinutes}
                  onChange={(e) => setReadTimeMinutes(e.target.value)}
                  className="w-28 rounded border border-border px-md py-sm text-body-md"
                  aria-label="Read time minutes"
                />
                <select
                  value={status}
                  onChange={(e) => setStatus(e.target.value as CreateAcademyArticleInput['status'])}
                  className="flex-1 rounded border border-border px-md py-sm text-body-md"
                >
                  <option value="draft">Draft</option>
                  <option value="published">Published</option>
                  <option value="archived">Archived</option>
                </select>
              </div>
              <input
                required
                placeholder="Short summary"
                value={summary}
                onChange={(e) => setSummary(e.target.value)}
                className="md:col-span-2 rounded border border-border px-md py-sm text-body-md"
              />
              <textarea
                required
                rows={5}
                placeholder="Body markdown (supports ## Heading, - Bullet, and paragraphs)"
                value={bodyMarkdown}
                onChange={(e) => setBodyMarkdown(e.target.value)}
                className="md:col-span-2 rounded border border-border px-md py-sm text-body-md"
              />
            </div>
            <div className="flex justify-end">
              <button
                type="submit"
                disabled={saving}
                className="px-md py-sm rounded bg-primary text-on-primary font-label text-label-lg disabled:opacity-60"
              >
                {saving ? 'Saving...' : 'Save article'}
              </button>
            </div>
          </form>

          <section className="bg-surface border border-border rounded-lg overflow-hidden divide-y divide-border">
            {articles.map((a) => (
              <div key={a.id} className="p-lg flex flex-col sm:flex-row sm:items-center justify-between gap-md">
                <div>
                  <p className="font-label text-label-lg text-on-surface">{a.title}</p>
                  <p className="font-body text-body-sm text-on-surface-variant">
                    {a.slug} · {a.categoryName} · <strong className="capitalize">{a.status}</strong>
                  </p>
                </div>
                <div className="flex flex-wrap items-center gap-sm shrink-0">
                  {a.status !== 'published' && (
                    <button
                      type="button"
                      onClick={() => void updateStatus(a.id, 'published')}
                      className="px-sm py-xs rounded bg-success-container text-on-success-container font-label text-label-md"
                    >
                      Publish
                    </button>
                  )}
                  {a.status === 'published' && (
                    <button
                      type="button"
                      onClick={() => void updateStatus(a.id, 'archived')}
                      className="px-sm py-xs rounded border border-border font-label text-label-md"
                    >
                      Archive
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() => void handleDelete(a.id)}
                    className="font-label text-label-md text-danger hover:underline"
                  >
                    Delete
                  </button>
                </div>
              </div>
            ))}
          </section>
        </>
      )}
    </AppShell>
  );
}
