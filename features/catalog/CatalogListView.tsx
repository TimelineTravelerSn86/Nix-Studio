'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import { useQuery } from '@tanstack/react-query';
import { ArrowRight, Search } from 'lucide-react';
import { api } from '@/lib/api/client';
import { ErrorState, Input, Skeleton } from '@/components/ui/Primitives';

export function CatalogListView() {
  const [q, setQ] = useState('');
  const [level, setLevel] = useState('');
  const [needs, setNeeds] = useState('');
  const [tag, setTag] = useState('');

  const catalogQuery = useQuery({
    queryKey: ['catalog', { q, level, needs, tag }],
    queryFn: () =>
      api.listCatalog({
        q: q || undefined,
        level: level || undefined,
        needs: needs || undefined,
        tag: tag || undefined,
        limit: 100,
      }),
  });

  const tagsQuery = useQuery({
    queryKey: ['catalog', 'tags'],
    queryFn: api.getCatalogTags,
  });

  const items = catalogQuery.data?.items ?? [];

  return (
    <div className="mx-auto max-w-[1040px] px-4 sm:px-6 py-8 space-y-6">
      <header className="space-y-1.5">
        <div className="text-[11px] font-mono uppercase tracking-[0.14em] text-muted">
          Library
        </div>
        <h1 className="font-display text-3xl sm:text-4xl font-bold tracking-[-0.03em] text-text leading-[1.1]">
          Catalog
        </h1>
        <p className="text-sm text-muted">
          Curated Nix examples you can inspect or copy directly into your notebooks.
        </p>
      </header>

      {/* Filters */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
        <div className="relative">
          <Search className="h-4 w-4 text-muted absolute start-3 top-1/2 -translate-y-1/2" />
          <Input
            type="search"
            value={q}
            onChange={(e) => setQ(e.target.value)}
            placeholder="Search examples..."
            aria-label="Search catalog entries"
            className="ps-9"
          />
        </div>
        <select
          aria-label="Filter by difficulty level"
          value={level}
          onChange={(e) => setLevel(e.target.value)}
          className="h-9 rounded-[6px] border border-border hover:border-border-strong bg-surface px-3 text-sm text-text transition-colors"
        >
          <option value="">All levels</option>
          <option value="beginner">Beginner</option>
          <option value="intermediate">Intermediate</option>
          <option value="advanced">Advanced</option>
        </select>
        <select
          aria-label="Filter by requirement"
          value={needs}
          onChange={(e) => setNeeds(e.target.value)}
          className="h-9 rounded-[6px] border border-border hover:border-border-strong bg-surface px-3 text-sm text-text transition-colors"
        >
          <option value="">Pure or nixpkgs</option>
          <option value="pure">Pure only</option>
          <option value="nixpkgs">Needs nixpkgs</option>
        </select>
        <select
          aria-label="Filter by tag"
          value={tag}
          onChange={(e) => setTag(e.target.value)}
          className="h-9 rounded-[6px] border border-border hover:border-border-strong bg-surface px-3 text-sm text-text transition-colors"
        >
          <option value="">All tags</option>
          {(tagsQuery.data ?? []).map((t) => (
            <option key={t.tag} value={t.tag}>
              {t.tag} ({t.count})
            </option>
          ))}
        </select>
      </div>

      {/* Rows (not tiles) */}
      {catalogQuery.isLoading ? (
        <div className="space-y-2">
          <Skeleton className="h-16 w-full" />
          <Skeleton className="h-16 w-full" />
          <Skeleton className="h-16 w-full" />
        </div>
      ) : catalogQuery.isError ? (
        <ErrorState
          message={catalogQuery.error instanceof Error ? catalogQuery.error.message : 'Failed to load catalog.'}
          onRetry={() => catalogQuery.refetch()}
        />
      ) : items.length === 0 ? (
        <div className="rounded-[10px] border border-border bg-surface px-6 py-10 text-center text-sm text-muted">
          No catalog entries match those filters.
        </div>
      ) : (
        <ul className="panel-surface divide-y divide-border rounded-[14px] border border-border overflow-hidden">
          {items.map((entry) => (
            <li key={entry.id}>
              <Link
                href={`/app/catalog/${entry.id}`}
                className="group flex flex-col sm:flex-row sm:items-center justify-between gap-2 px-5 py-4 hover:bg-raised/50 transition-colors"
              >
                <div className="min-w-0 space-y-1">
                  <div className="font-display text-base font-bold text-text group-hover:text-brand transition-colors">
                    {entry.title}
                  </div>
                  <p className="text-sm text-muted max-w-[66ch]">{entry.summary}</p>
                  <div className="text-xs text-muted flex flex-wrap items-center gap-x-2 gap-y-0.5 tabular-nums">
                    <span className="capitalize">{entry.level}</span>
                    <span aria-hidden="true">·</span>
                    <span>{entry.needs === 'pure' ? 'Pure' : 'Needs nixpkgs'}</span>
                    <span aria-hidden="true">·</span>
                    <span>
                      {entry.cell_count} {entry.cell_count === 1 ? 'cell' : 'cells'}
                    </span>
                    {entry.has_closure && (
                      <>
                        <span aria-hidden="true">·</span>
                        <span className="text-link">Includes closure</span>
                      </>
                    )}
                    {entry.has_diff && (
                      <>
                        <span aria-hidden="true">·</span>
                        <span className="text-teal">Includes diff</span>
                      </>
                    )}
                  </div>
                </div>
                <ArrowRight
                  className="h-4 w-4 text-muted shrink-0 hidden sm:block transition-transform duration-150 group-hover:translate-x-0.5 group-hover:text-text"
                  strokeWidth={1.5}
                />
              </Link>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
