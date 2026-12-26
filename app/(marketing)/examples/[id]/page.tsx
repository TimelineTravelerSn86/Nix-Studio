import React from 'react';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import type { Metadata } from 'next';
import { AlertTriangle, ArrowLeft } from 'lucide-react';
import { getServerEnv } from '@/lib/env';
import type { EntryOut } from '@/lib/api/types';
import { Button, CopyButton, StatusChip } from '@/components/ui/Primitives';
import { SafeMarkdown } from '@/components/ui/SafeMarkdown';

export const dynamic = 'force-dynamic';

async function fetchEntry(id: string): Promise<
  | { state: 'unconfigured' }
  | { state: 'not_found' }
  | { state: 'error' }
  | { state: 'ok'; entry: EntryOut }
> {
  const { BACKEND_URL } = getServerEnv();
  if (!BACKEND_URL) return { state: 'unconfigured' };
  try {
    const res = await fetch(
      `${BACKEND_URL.replace(/\/+$/, '')}/api/catalog/${encodeURIComponent(id)}`,
      { cache: 'no-store' },
    );
    if (res.status === 404) return { state: 'not_found' };
    if (!res.ok) return { state: 'error' };
    return { state: 'ok', entry: (await res.json()) as EntryOut };
  } catch {
    return { state: 'error' };
  }
}

export async function generateMetadata({
  params,
}: {
  params: Promise<{ id: string }>;
}): Promise<Metadata> {
  const { id } = await params;
  const result = await fetchEntry(id);
  if (result.state !== 'ok') return { title: 'Example' };
  return {
    title: result.entry.title,
    description: result.entry.summary,
    alternates: { canonical: `/examples/${result.entry.id}` },
  };
}

export default async function ExampleDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  const result = await fetchEntry(id);

  if (result.state === 'not_found') notFound();

  if (result.state !== 'ok') {
    const isUnconfigured = result.state === 'unconfigured';
    return (
      <div className="mx-auto max-w-[860px] px-4 sm:px-6 py-10 space-y-6">
        <Link
          href="/examples"
          className="inline-flex items-center gap-1.5 text-sm text-muted hover:text-text"
        >
          <ArrowLeft className="h-4 w-4" />
          All examples
        </Link>
        <div
          role="alert"
          className="rounded-[12px] border border-warning/40 bg-surface p-5 flex items-start gap-3"
        >
          <AlertTriangle className="h-5 w-5 text-warning shrink-0 mt-0.5" />
          <div className="space-y-1">
            <h1 className="font-display text-lg font-bold text-text">
              {isUnconfigured ? 'Back end not configured' : 'Example unavailable'}
            </h1>
            <p className="text-sm text-muted">
              {isUnconfigured
                ? 'Set BACKEND_URL to load this example from the Nix Studio server.'
                : 'Could not reach the catalog endpoint on the server.'}
            </p>
          </div>
        </div>
      </div>
    );
  }

  const { entry } = result;
  const relatedResults = await Promise.all(entry.related.map((rid) => fetchEntry(rid)));
  const related = relatedResults
    .filter((r): r is { state: 'ok'; entry: EntryOut } => r.state === 'ok')
    .map((r) => r.entry);

  return (
    <div className="mx-auto max-w-[860px] px-4 sm:px-6 py-10 space-y-8">
      <Link
        href="/examples"
        className="inline-flex items-center gap-1.5 text-sm text-muted hover:text-text"
      >
        <ArrowLeft className="h-4 w-4" />
        All examples
      </Link>

      <header className="space-y-3 border-b border-border pb-6">
        <div className="flex flex-wrap items-center gap-2">
          <StatusChip tone="muted" className="capitalize">
            {entry.level}
          </StatusChip>
          <StatusChip tone={entry.needs === 'pure' ? 'success' : 'teal'}>
            {entry.needs === 'pure' ? 'pure' : 'needs nixpkgs'}
          </StatusChip>
        </div>
        <h1 className="font-display text-3xl font-bold tracking-tight text-text">
          {entry.title}
        </h1>
        <p className="text-base text-muted">{entry.summary}</p>
        <div className="pt-2">
          <Button asChild variant="primary" size="md">
            <Link href={`/sign-in?next=${encodeURIComponent(`/app/catalog/${entry.id}`)}`}>
              Open in your notebooks
            </Link>
          </Button>
        </div>
      </header>

      <div className="space-y-4">
        {entry.cells.map((cell, idx) => {
          if (cell.kind === 'markdown') {
            return (
              <div key={idx} className="nix-prose px-1">
                <SafeMarkdown source={cell.source} />
              </div>
            );
          }
          return (
            <section
              key={idx}
              className="rounded-[12px] border border-border bg-surface overflow-hidden"
            >
              <div className="flex items-center justify-between gap-2 border-b border-border bg-raised/60 px-3.5 py-2 text-xs">
                <div className="flex items-center gap-2 font-mono text-muted">
                  <span>[{idx + 1}]</span>
                  <span className="font-sans font-semibold text-text capitalize">
                    {cell.kind}
                  </span>
                  {cell.kind === 'nix' && <span>{cell.mode}</span>}
                  {cell.json_output && <span>--json</span>}
                </div>
                <CopyButton value={cell.source} label="Copy" />
              </div>
              <pre
                dir="ltr"
                className="p-4 font-mono text-[13.5px] leading-relaxed text-text overflow-x-auto no-ligatures"
              >
                {cell.source}
              </pre>
              {cell.expected && (
                <div className="border-t border-border bg-bg px-4 py-3 space-y-1">
                  <div className="text-[11px] font-medium text-muted">Expected output</div>
                  <pre
                    dir="ltr"
                    className="font-mono text-xs text-text whitespace-pre-wrap break-words no-ligatures"
                  >
                    {cell.expected}
                  </pre>
                </div>
              )}
            </section>
          );
        })}
      </div>

      {related.length > 0 && (
        <section className="border-t border-border pt-6 space-y-3">
          <h2 className="font-display text-lg font-bold text-text">Related examples</h2>
          <div className="flex flex-wrap gap-2">
            {related.map((rel) => (
              <Link
                key={rel.id}
                href={`/examples/${rel.id}`}
                className="rounded-[6px] border border-border bg-surface px-3 py-1.5 text-sm font-medium text-text hover:border-link hover:text-link transition-colors"
              >
                {rel.title}
              </Link>
            ))}
          </div>
        </section>
      )}
    </div>
  );
}
