import React from 'react';
import Link from 'next/link';
import type { Metadata } from 'next';
import { ArrowRight } from 'lucide-react';
import { BUNDLED_CATALOG } from '@/content/public';
import { StatusChip } from '@/components/ui/Primitives';
import type { Level } from '@/lib/api/types';

export const metadata: Metadata = {
  title: 'Examples',
  description: 'Browse the 13 curated Nix learning examples grouped by difficulty.',
  alternates: { canonical: '/examples' },
};

const LEVEL_ORDER: { key: Level; title: string; subtitle: string }[] = [
  { key: 'beginner', title: 'Beginner', subtitle: 'Hashes, derivations and your first builds.' },
  { key: 'intermediate', title: 'Intermediate', subtitle: 'Dependencies, outputs and development shells.' },
  { key: 'advanced', title: 'Advanced', subtitle: 'Comparing builds, overrides and mini-mkDerivation.' },
];

export default function ExamplesPage() {
  return (
    <div className="mx-auto max-w-[960px] px-4 sm:px-6 py-12 space-y-10">
      <div className="space-y-2">
        <h1 className="font-display text-3xl sm:text-4xl font-bold tracking-tight text-text">
          Examples
        </h1>
        <p className="text-base text-muted max-w-[60ch]">
          Thirteen curated Nix notebooks bundled as a read-only preview. Sign in to copy
          any example into your workspace and run it yourself.
        </p>
      </div>

      <div className="space-y-10">
        {LEVEL_ORDER.map((group) => {
          const items = BUNDLED_CATALOG.filter((e) => e.level === group.key);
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
