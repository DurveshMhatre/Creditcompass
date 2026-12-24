'use client';

import { useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import { useParams } from 'next/navigation';
import type { AcademyArticleDetailDto } from '@creditcompass/contracts';
import { AppShell } from '@/components/AppShell';
import { MarkdownContent } from '@/components/MarkdownContent';
import { createWebApiClient, getWebApiErrorMessage, getWebSessionAccessToken } from '@/lib/api';

export default function ArticleDetailsPage() {
  const params = useParams<{ slug: string }>();
  const slug = params?.slug ?? '';
  const [article, setArticle] = useState<AcademyArticleDetailDto | null>(null);
  const [signedIn, setSignedIn] = useState(false);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const getClient = useCallback(
    () =>
      createWebApiClient({
        getAccessToken: async () => {
          const token = await getWebSessionAccessToken();
          setSignedIn(Boolean(token));
          return token;
        },
      }),
    [],
  );

  const load = useCallback(async () => {
    if (!slug) return;
    setLoading(true);
    setError(null);
    try {
      setArticle(await getClient().getAcademyArticle(slug));
    } catch (err) {
      setError(getWebApiErrorMessage(err, 'Unable to load article.'));
    } finally {
      setLoading(false);
    }
  }, [getClient, slug]);

  useEffect(() => {
    void load();
  }, [load]);

  async function toggleBookmark() {
    if (!article || !signedIn) return;
    try {
      const res = await getClient().toggleAcademyBookmark(article.id);
      setArticle((prev) => (prev ? { ...prev, bookmarked: res.bookmarked } : prev));
    } catch (err) {
      setError(getWebApiErrorMessage(err, 'Unable to update bookmark.'));
    }
  }

  async function markComplete() {
    if (!article || !signedIn) return;
    try {
      await getClient().markAcademyCompleted(article.id);
      setArticle((prev) => (prev ? { ...prev, completed: true } : prev));
    } catch (err) {
      setError(getWebApiErrorMessage(err, 'Unable to mark complete.'));
    }
  }

  return (
    <AppShell
      title={article?.title ?? 'Article'}
      subtitle={article ? `${article.categoryName} · ${article.readTimeMinutes} min read` : 'Credit Academy guide'}
    >
      <div>
        <Link href="/academy" className="inline-flex items-center gap-xs font-label text-label-lg text-secondary-text hover:underline">
          <span className="material-symbols-outlined text-[18px]" aria-hidden="true">arrow_back</span>
          <span>Back to Credit Academy</span>
        </Link>
      </div>

      {error && (
        <div role="alert" className="bg-danger-container text-on-danger-container border border-danger rounded-md p-md text-body-md">
          {error}
        </div>
      )}

      {loading ? (
        <div className="bg-surface border border-border rounded-lg p-xl text-on-surface-variant">
          Loading guide...
        </div>
      ) : article ? (
        <article className="bg-surface border border-border rounded-lg p-lg lg:p-xl flex flex-col gap-lg">
          <div className="flex flex-wrap items-center justify-between gap-md pb-md border-b border-border">
            <p className="font-body text-body-lg text-on-surface max-w-2xl">{article.summary}</p>
            {signedIn && (
              <div className="flex flex-wrap items-center gap-sm">
                <button
                  type="button"
                  onClick={() => void toggleBookmark()}
                  className="px-md py-xs rounded border border-border bg-surface text-on-surface font-label text-label-md hover:bg-background"
                >
                  {article.bookmarked ? 'Bookmarked' : 'Bookmark'}
                </button>
                <button
                  type="button"
                  onClick={() => void markComplete()}
                  disabled={article.completed}
                  className={`px-md py-xs rounded font-label text-label-md ${
                    article.completed
                      ? 'bg-success-container text-on-success-container'
                      : 'bg-primary text-on-primary hover:opacity-95'
                  }`}
                >
                  {article.completed ? 'Completed' : 'Mark as read'}
                </button>
              </div>
            )}
          </div>

          <MarkdownContent content={article.bodyMarkdown} />

          <footer className="pt-lg border-t border-border flex flex-wrap items-center justify-between gap-md">
            <span className="font-body text-body-sm text-on-surface-variant">
              Educational content only. Not financial advice or official credit bureau guidance.
            </span>
            <Link
              href="/reminders/new"
              className="inline-flex items-center gap-xs px-md py-sm rounded bg-primary text-on-primary font-label text-label-md hover:opacity-95"
            >
              Set a due-date reminder
            </Link>
          </footer>
        </article>
      ) : null}
    </AppShell>
  );
}
