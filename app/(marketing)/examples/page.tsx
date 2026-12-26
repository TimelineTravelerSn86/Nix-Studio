import React from 'react';
import Link from 'next/link';
import type { Metadata } from 'next';
import { AlertTriangle, ArrowRight } from 'lucide-react';
import { getServerEnv } from '@/lib/env';
import { StatusChip } from '@/components/ui/Primitives';
import type { CatalogPageOut, Level } from '@/lib/api/types';

export const dynamic = 'force-dynamic';

export const metadata: Metadata = {
  title: 'Examples',
  description: 'Browse curated Nix learning examples grouped by difficulty.',
  alternates: { canonical: '/examples' },
};

const LEVEL_ORDER: { key: Level; title: string; subtitle: string }[] = [
  { key: 'beginner', title: 'Beginner', subtitle: 'Hashes, derivations and your first builds.' },
  { key: 'intermediate', title: 'Intermediate', subtitle: 'Dependencies, outputs and development shells.' },
  { key: 'advanced', title: 'Advanced', subtitle: 'Comparing builds, overrides and mini-mkDerivation.' },
];

async function fetchCatalog(): Promise<
  | { state: 'unconfigured' }
  | { state: 'error' }
  | { state: 'ok'; data: CatalogPageOut }
> {
  const { BACKEND_URL } = getServerEnv();
  if (!BACKEND_URL) return { state: 'unconfigured' };
  try {
    const res = await fetch(`${BACKEND_URL.replace(/\/+$/, '')}/api/catalog?limit=100`, {
      cache: 'no-store',
    });
    if (!res.ok) return { state: 'error' };
    return { state: 'ok', data: (await res.json()) as CatalogPageOut };
  } catch {
    return { state: 'error' };
  }
}

export default async function ExamplesPage() {
  const result = await fetchCatalog();

  if (result.state !== 'ok') {
    const isUnconfigured = result.state === 'unconfigured';
    return (
      <div className="mx-auto max-w-[960px] px-4 sm:px-6 py-12 space-y-8">
        <div className="space-y-2">
          <div className="flex flex-wrap items-center gap-2.5">
            <h1 className="font-display text-3xl sm:text-4xl font-bold tracking-tight text-text">
              Examples
            </h1>
            {isUnconfigured && <StatusChip tone="warning">Back end not configured</StatusChip>}
          </div>
          <p className="text-base text-muted max-w-[60ch]">
            Curated Nix notebooks served directly from the Nix Studio back end.
          </p>
        </div>

        <div
          role="alert"
          className="rounded-[12px] border border-warning/40 bg-surface p-5 flex items-start gap-3"
        >
          <AlertTriangle className="h-5 w-5 text-warning shrink-0 mt-0.5" />
          <div className="space-y-1">
            <h2 className="font-display text-lg font-bold text-text">
              {isUnconfigured ? 'Back end not configured' : 'Examples unavailable'}
            </h2>
            <p className="text-sm text-muted">
              {isUnconfigured
                ? 'Set BACKEND_URL to load curated examples from the Nix Studio server.'
                : 'Could not reach the catalog endpoint on the server.'}
            </p>
          </div>
        </div>
      </div>
    );
  }

  const catalog = result.data.items;

  return (
    <div className="mx-auto max-w-[960px] px-4 sm:px-6 py-12 space-y-10">
      <div className="space-y-2">
        <h1 className="font-display text-3xl sm:text-4xl font-bold tracking-tight text-text">
          Examples
        </h1>
        <p className="text-base text-muted max-w-[60ch]">
          Curated Nix notebooks grouped by difficulty. Sign in to copy any example into your
          workspace and run it yourself.
        </p>
      </div>

      <div className="space-y-10">
        {LEVEL_ORDER.map((group) => {
          const items = catalog.filter((e) => e.level === group.key);
          if (items.length === 0) return null;
          return (
            <section key={group.key} className="space-y-3">
              <div>
                <h2 className="font-display text-xl font-bold text-text">{group.title}</h2>
                <p className="text-sm text-muted">{group.subtitle}</p>
              </div>
              <div className="rounded-[12px] border border-border bg-surface divide-y divide-border">
                {items.map((entry) => (
                  <Link
                    key={entry.id}
                    href={`/examples/${entry.id}`}
                    className="group flex flex-wrap items-center justify-between gap-4 px-5 py-4 hover:bg-raised/50 transition-colors"
                  >
                    <div className="min-w-0 flex-1 space-y-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="font-display text-base font-bold text-text group-hover:text-link transition-colors">
                          {entry.title}
                        </span>
                        <StatusChip tone={entry.needs === 'pure' ? 'success' : 'teal'}>
                          {entry.needs === 'pure' ? 'pure' : 'needs nixpkgs'}
                        </StatusChip>
                      </div>
                      <p className="text-sm text-muted">{entry.summary}</p>
                    </div>
                    <div className="flex items-center gap-3 text-xs text-muted tabular-nums shrink-0">
                      <span>{entry.cell_count} cells</span>
                      <ArrowRight className="h-4 w-4 text-muted group-hover:text-link transition-colors" />
                    </div>
                  </Link>
                ))}
              </div>
            </section>
          );
        })}
      </div>
    </div>
  );
}
