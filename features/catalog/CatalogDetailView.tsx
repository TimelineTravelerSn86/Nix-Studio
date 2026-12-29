'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { ArrowLeft, BookPlus, FilePlus2, GitCompare, Network } from 'lucide-react';
import { api } from '@/lib/api/client';
import { Button, CopyButton, ErrorState, Skeleton, StatusChip } from '@/components/ui/Primitives';
import { SafeMarkdown } from '@/components/ui/SafeMarkdown';
import { useFeedback } from '@/components/providers/Providers';

export function CatalogDetailView({ entryId }: { entryId: string }) {
  const router = useRouter();
  const queryClient = useQueryClient();
  const { toast } = useFeedback();

  const [selectedNotebookId, setSelectedNotebookId] = useState('');
  const [injecting, setInjecting] = useState(false);

  const entryQuery = useQuery({
    queryKey: ['catalog', entryId],
    queryFn: () => api.getCatalogEntry(entryId),
  });

  const notebooksQuery = useQuery({
    queryKey: ['notebooks', { limit: 50 }],
    queryFn: () => api.listNotebooks({ limit: 50 }),
  });

  const handleOpenAsNew = async () => {
    setInjecting(true);
    try {
      const res = await api.injectCatalogEntry(entryId, {});
      await queryClient.invalidateQueries({ queryKey: ['notebooks'] });
      toast({ tone: 'success', message: 'Opened in a new notebook.' });
      router.push(`/app/notebooks/${res.notebook_id}`);
    } catch (err) {
      toast({ tone: 'danger', message: err instanceof Error ? err.message : 'Could not create notebook.' });
      setInjecting(false);
    }
  };

  const handleAddToExisting = async () => {
    if (!selectedNotebookId) return;
    setInjecting(true);
    try {
      const res = await api.injectCatalogEntry(entryId, { notebook_id: selectedNotebookId });
      await queryClient.invalidateQueries({ queryKey: ['notebooks'] });
      const firstNewId = res.cells[0]?.id;
      toast({ tone: 'success', message: 'Cells added to notebook.' });
      router.push(`/app/notebooks/${res.notebook_id}${firstNewId ? `#cell-${firstNewId}` : ''}`);
    } catch (err) {
      toast({ tone: 'danger', message: err instanceof Error ? err.message : 'Could not add cells.' });
      setInjecting(false);
    }
  };

  if (entryQuery.isLoading) {
    return (
      <div className="mx-auto max-w-[860px] px-4 py-8 space-y-4">
        <Skeleton className="h-10 w-2/3" />
        <Skeleton className="h-40 w-full" />
      </div>
    );
  }

  if (entryQuery.isError || !entryQuery.data) {
    return (
      <div className="mx-auto max-w-[860px] px-4 py-8">
        <ErrorState
          message={entryQuery.error instanceof Error ? entryQuery.error.message : 'Example not found.'}
          action={
            <Button asChild variant="secondary" size="sm">
              <Link href="/app/catalog">
                Back to catalog
              </Link>
            </Button>
          }
        />
      </div>
    );
  }

  const entry = entryQuery.data;
  const notebooks = notebooksQuery.data?.items ?? [];

  return (
    <div className="mx-auto max-w-[860px] px-4 sm:px-6 py-8 space-y-8">
      <div className="space-y-4">
        <Link
          href="/app/catalog"
          className="inline-flex items-center gap-1.5 text-sm text-muted hover:text-text"
        >
          <ArrowLeft className="h-4 w-4" />
          Back to catalog
        </Link>

        <div className="space-y-1.5">
          <h1 className="font-display text-3xl sm:text-4xl font-bold tracking-[-0.03em] text-text leading-[1.1]">
            {entry.title}
          </h1>
          <p className="mt-2 text-base text-muted">{entry.summary}</p>
          <div className="mt-3 flex flex-wrap items-center gap-2 text-xs text-muted">
            <span className="capitalize">{entry.level}</span>
            <span aria-hidden="true">·</span>
            <span>{entry.needs === 'pure' ? 'Pure Nix' : 'Needs nixpkgs'}</span>
            <span aria-hidden="true">·</span>
            <span>{entry.tags.join(', ')}</span>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-3 pt-2">
          <Button variant="primary" disabled={injecting} onClick={handleOpenAsNew}>
            <FilePlus2 className="h-4 w-4" />
            Open as new notebook
          </Button>

          {notebooks.length > 0 && (
            <div className="flex items-center gap-2">
              <select
                aria-label="Choose notebook to add cells to"
                value={selectedNotebookId}
                onChange={(e) => setSelectedNotebookId(e.target.value)}
                className="h-9 rounded-[6px] border border-border hover:border-border-strong bg-surface px-3 text-sm text-text transition-colors"
              >
                <option value="">Add to notebook...</option>
                {notebooks.map((nb) => (
                  <option key={nb.id} value={nb.id}>
                    {nb.title}
                  </option>
                ))}
              </select>
              <Button
                variant="secondary"
                disabled={!selectedNotebookId || injecting}
                onClick={handleAddToExisting}
              >
                <BookPlus className="h-4 w-4" />
                Add
              </Button>
            </div>
          )}

          {entry.closure && (
            <Button asChild variant="secondary">
              <Link href={`/app/closures?sample=${encodeURIComponent(entry.closure.replace('sample:', ''))}`}>
                <Network className="h-4 w-4" />
                Inspect closure
              </Link>
            </Button>
          )}
          {entry.diff && entry.diff.length === 2 && (
            <Button asChild variant="secondary">
              <Link href="/app/diff?example=hello">
                <GitCompare className="h-4 w-4" />
                Compare diff
              </Link>
            </Button>
          )}
        </div>
      </div>

      {/* Read-only cells */}
      <div className="space-y-4">
        {entry.cells.map((cell, idx) => (
          <div
            key={idx}
            className="panel-surface rounded-[14px] border border-border overflow-hidden"
          >
            {cell.kind === 'markdown' ? (
              <div className="px-5 py-4">
                <SafeMarkdown source={cell.source} />
              </div>
            ) : (
              <>
                <div className="flex items-center justify-between border-b border-border bg-raised/40 px-3.5 py-1.5 text-xs text-muted">
                  <div className="flex items-center gap-2">
                    <span className="font-mono">{cell.kind}</span>
                    <StatusChip tone="muted">{cell.mode}</StatusChip>
                  </div>
                  <CopyButton value={cell.source} label="Copy" />
                </div>
                <pre
                  dir="ltr"
                  className="no-ligatures overflow-x-auto bg-bg/50 px-4 py-3 font-mono text-[13.5px] leading-relaxed text-text"
                >
                  <code>{cell.source}</code>
                </pre>
                {cell.expected && (
                  <div className="border-t border-border bg-bg px-4 py-2.5">
                    <div className="text-[11px] text-muted mb-1">Expected output</div>
                    <pre
                      dir="ltr"
                      className="no-ligatures font-mono text-[13px] text-success whitespace-pre-wrap"
                    >
                      {cell.expected.trimEnd()}
                    </pre>
                  </div>
                )}
              </>
            )}
          </div>
        ))}
      </div>

      {/* Related entries */}
      {entry.related.length > 0 && (
        <div className="pt-4 border-t border-border space-y-2">
          <h2 className="font-display text-base font-bold text-text">Related examples</h2>
          <div className="flex flex-wrap gap-3 text-sm">
            {entry.related.map((rel) => (
              <Link
                key={rel}
                href={`/app/catalog/${rel}`}
                className="text-link hover:underline"
              >
                {rel}
              </Link>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
