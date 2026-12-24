'use client';

import { useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import type { AcademyArticleSummaryDto, AcademyCategoryDto } from '@creditcompass/contracts';
import { AppShell } from '@/components/AppShell';
import { createWebApiClient, getWebApiErrorMessage } from '@/lib/api';

export default function CreditAcademyPage() {
  const [categories, setCategories] = useState<AcademyCategoryDto[]>([]);
  const [articles, setArticles] = useState<AcademyArticleSummaryDto[]>([]);
  const [selectedCat, setSelectedCat] = useState('');
  const [search, setSearch] = useState('');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const client = createWebApiClient();
      const [cats, arts] = await Promise.all([
        client.listAcademyCategories(),
        client.listAcademyArticles({
          category: selectedCat || undefined,
          q: search.trim() || undefined,
        }),
      ]);
      setCategories(cats);
      setArticles(arts);
    } catch (err) {
      setError(getWebApiErrorMessage(err, 'Unable to load Credit Academy.'));
    } finally {
      setLoading(false);
    }
  }, [selectedCat, search]);

  useEffect(() => {
    void load();
  }, [load]);

  return (
    <AppShell
      title="Credit Academy"
      subtitle="Mode 1 Learn — clear, honest Indian credit education served live from PostgreSQL."
    >
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-md">
        <input
          type="search"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          placeholder="Search guides (e.g., utilisation, statement date)..."
          className="w-full md:max-w-md rounded border border-border bg-surface px-md py-sm text-body-md text-on-surface"
        />
        <Link
          href="/admin/academy"
          className="font-label text-label-md text-on-surface-variant hover:text-primary"
        >
          Manage CMS (Admin) →
        </Link>
      </div>

      {/* Category Pills */}
      <div className="flex flex-wrap gap-xs">
        <button
          type="button"
          onClick={() => setSelectedCat('')}
          className={`px-md py-xs rounded-full font-label text-label-md border ${
            selectedCat === ''
              ? 'bg-primary text-on-primary border-primary'
              : 'bg-surface text-on-surface border-border hover:bg-background'
          }`}
        >
          All topics
        </button>
        {categories.map((cat) => (
          <button
            key={cat.slug}
            type="button"
            onClick={() => setSelectedCat(cat.slug)}
            className={`px-md py-xs rounded-full font-label text-label-md border ${
              selectedCat === cat.slug
                ? 'bg-primary text-on-primary border-primary'
                : 'bg-surface text-on-surface border-border hover:bg-background'
            }`}
          >
            {cat.name}
          </button>
        ))}
      </div>

      {error && (
        <div role="alert" className="bg-danger-container text-on-danger-container border border-danger rounded-md p-md text-body-md">
          {error}
        </div>
      )}

      {loading ? (
        <div className="bg-surface border border-border rounded-lg p-xl text-on-surface-variant">
          Loading published guides...
        </div>
      ) : articles.length === 0 ? (
        <div className="bg-surface border border-border rounded-lg p-xl text-center text-on-surface-variant">
          No published guides match your filter right now.
        </div>
      ) : (
        <section className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-lg items-stretch">
          {articles.map((article) => (
            <article
              key={article.id}
              className="bg-surface border border-border rounded-lg p-lg flex flex-col justify-between gap-md h-full"
            >
              <div className="flex flex-col gap-xs">
                <div className="flex flex-wrap items-center justify-between gap-xs">
                  <span className="font-label text-label-md text-secondary-text">
                    {article.categoryName} · {article.readTimeMinutes} min read
                  </span>
                  {article.completed && (
                    <span className="font-label text-label-sm bg-success-container text-on-success-container px-xs py-0.5 rounded-full">
                      Read
                    </span>
                  )}
                </div>
                <h2 className="font-title text-title-md text-on-surface">{article.title}</h2>
                <p className="font-body text-body-sm text-on-surface-variant">{article.summary}</p>
              </div>
              <div className="flex items-center justify-between gap-sm">
                <Link
                  href={`/academy/${article.slug}`}
                  className="font-label text-label-lg text-secondary-text hover:underline"
                >
                  Read guide →
                </Link>
                {article.bookmarked && (
                  <span className="material-symbols-outlined text-[18px] text-primary" aria-label="Bookmarked">
                    bookmark
                  </span>
                )}
              </div>
            </article>
          ))}
        </section>
      )}
    </AppShell>
  );
}
