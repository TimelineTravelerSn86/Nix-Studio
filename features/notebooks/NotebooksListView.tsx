'use client';

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import { useRouter, useSearchParams } from 'next/navigation';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import * as Dialog from '@radix-ui/react-dialog';
import {
  Copy,
  FilePlus2,
  Library,
  Search,
  Trash2,
  Upload,
  X,
  AlertTriangle,
} from 'lucide-react';
import { api } from '@/lib/api/client';
import {
  Button,
  EmptyState,
  ErrorState,
  Input,
  Skeleton,
} from '@/components/ui/Primitives';
import { formatRelativeTime } from '@/lib/format/format';
import { LIMITS } from '@/content/site';
import { useFeedback } from '@/components/providers/Providers';
import type { NotebookSummaryOut } from '@/lib/api/types';

export function NotebooksListView() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const queryClient = useQueryClient();
  const { toast } = useFeedback();

  const qParam = searchParams.get('q') ?? '';
  const tagParam = searchParams.get('tag') ?? '';
  const orderParam = searchParams.get('order') ?? 'updated';
  const offsetParam = Number.parseInt(searchParams.get('offset') ?? '0', 10) || 0;
  const limit = 20;

  const [searchInput, setSearchInput] = useState(qParam);
  const [importOpen, setImportOpen] = useState(false);
  const [importWarnings, setImportWarnings] = useState<string[]>([]);
  const [importing, setImporting] = useState(false);
  const [deleteTarget, setDeleteTarget] = useState<NotebookSummaryOut | null>(null);
  const [deleting, setDeleting] = useState(false);

  const updateParams = (updates: Record<string, string | null>) => {
    const sp = new URLSearchParams(searchParams.toString());
    for (const [k, v] of Object.entries(updates)) {
      if (!v) sp.delete(k);
      else sp.set(k, v);
    }
    const qs = sp.toString();
    router.replace(`/app/notebooks${qs ? `?${qs}` : ''}`);
  };

  useEffect(() => {
    const timer = setTimeout(() => {
      if (searchInput !== qParam) {
        updateParams({ q: searchInput || null, offset: null });
      }
    }, 250);
    return () => clearTimeout(timer);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [searchInput]);

  const listQuery = useQuery({
    queryKey: ['notebooks', { q: qParam, tag: tagParam, order: orderParam, limit, offset: offsetParam }],
    queryFn: () =>
      api.listNotebooks({
        q: qParam || undefined,
        tag: tagParam || undefined,
        order: orderParam,
        limit,
        offset: offsetParam,
      }),
  });

  const tagsQuery = useQuery({
    queryKey: ['tags'],
    queryFn: api.listTags,
  });

  const handleCreate = async () => {
    try {
      const nb = await api.createNotebook({
        title: 'Untitled',
        cells: [{ kind: 'nix', source: 'let x = 2; in x * 21' }],
      });
      await queryClient.invalidateQueries({ queryKey: ['notebooks'] });
      router.push(`/app/notebooks/${nb.id}`);
    } catch (err) {
      toast({
        tone: 'danger',
        message: err instanceof Error ? err.message : 'Could not create notebook.',
      });
    }
  };

  const handleDuplicate = async (nb: NotebookSummaryOut) => {
    try {
      await api.duplicateNotebook(nb.id);
      await queryClient.invalidateQueries({ queryKey: ['notebooks'] });
      toast({ tone: 'success', message: 'Notebook duplicated.' });
    } catch (err) {
      toast({
        tone: 'danger',
        message: err instanceof Error ? err.message : 'Could not duplicate notebook.',
      });
    }
  };

  const handleDelete = async () => {
    if (!deleteTarget) return;
    setDeleting(true);
    try {
      await api.deleteNotebook(deleteTarget.id);
      await queryClient.invalidateQueries({ queryKey: ['notebooks'] });
      await queryClient.invalidateQueries({ queryKey: ['tags'] });
      toast({ tone: 'success', message: 'Notebook deleted.' });
      setDeleteTarget(null);
    } catch (err) {
      toast({
        tone: 'danger',
        message: err instanceof Error ? err.message : 'Could not delete notebook.',
      });
    } finally {
      setDeleting(false);
    }
  };

  const handleFileImport = async (file: File | undefined) => {
    if (!file) return;
    if (file.size > LIMITS.importBytes) {
      toast({ tone: 'danger', message: 'File exceeds the 5 MiB import limit.' });
      return;
    }
    setImporting(true);
    setImportWarnings([]);
    try {
      const content = await file.text();
      const res = await api.importNotebook({
        content,
        filename: file.name,
      });
      await queryClient.invalidateQueries({ queryKey: ['notebooks'] });
      if (res.warnings.length > 0) {
        setImportWarnings(res.warnings);
      } else {
        setImportOpen(false);
        toast({ tone: 'success', message: `Imported "${res.notebook.title}".` });
        router.push(`/app/notebooks/${res.notebook.id}`);
      }
    } catch (err) {
      toast({
        tone: 'danger',
        message: err instanceof Error ? err.message : 'Import failed.',
      });
    } finally {
      setImporting(false);
    }
  };

  const items = listQuery.data?.items ?? [];
  const total = listQuery.data?.total ?? 0;

  return (
    <div className="mx-auto max-w-[1080px] px-4 sm:px-6 py-8 space-y-6">
      <header className="flex flex-wrap items-end justify-between gap-4">
        <div className="space-y-1.5">
          <div className="text-[11px] font-mono uppercase tracking-[0.14em] text-muted">
            Workspace
          </div>
          <h1 className="font-display text-3xl sm:text-4xl font-bold tracking-[-0.03em] text-text leading-[1.1]">
            Notebooks
          </h1>
          <p className="text-sm text-muted">
            Write Nix, Bash and Markdown cells with shared definitions, saved output and revision tracking.
          </p>
        </div>
        <div className="flex items-center gap-2">
          <Button variant="secondary" size="md" onClick={() => setImportOpen(true)}>
            <Upload className="h-4 w-4" />
            Import
          </Button>
          <Button variant="primary" size="md" onClick={handleCreate}>
            <FilePlus2 className="h-4 w-4" />
            New notebook
          </Button>
        </div>
      </header>

      {/* Filters */}
      <div className="flex flex-col sm:flex-row gap-3">
        <div className="relative flex-1">
          <Search className="h-4 w-4 text-muted absolute start-3 top-1/2 -translate-y-1/2" />
          <Input
            type="search"
            value={searchInput}
            onChange={(e) => setSearchInput(e.target.value)}
            placeholder="Filter by title..."
            aria-label="Filter notebooks by title"
            className="ps-9"
          />
        </div>
        <select
          aria-label="Filter by tag"
          value={tagParam}
          onChange={(e) => updateParams({ tag: e.target.value || null, offset: null })}
          className="h-9 rounded-[6px] border border-border hover:border-border-strong bg-surface px-3 text-sm text-text transition-colors"
        >
          <option value="">All tags</option>
          {(tagsQuery.data ?? []).map((t) => (
            <option key={t.tag} value={t.tag}>
              {t.tag} ({t.count})
            </option>
          ))}
        </select>
        <select
          aria-label="Sort notebooks"
          value={orderParam}
          onChange={(e) => updateParams({ order: e.target.value })}
          className="h-9 rounded-[6px] border border-border hover:border-border-strong bg-surface px-3 text-sm text-text transition-colors"
        >
          <option value="updated">Recently updated</option>
          <option value="created">Recently created</option>
          <option value="title">Title (A–Z)</option>
        </select>
      </div>

      {/* List */}
      {listQuery.isLoading ? (
        <div className="space-y-2">
          <Skeleton className="h-12 w-full" />
          <Skeleton className="h-12 w-full" />
          <Skeleton className="h-12 w-full" />
        </div>
      ) : listQuery.isError ? (
        <ErrorState
          message={listQuery.error instanceof Error ? listQuery.error.message : 'Failed to load notebooks.'}
          onRetry={() => listQuery.refetch()}
        />
      ) : items.length === 0 ? (
        <EmptyState
          title="No notebooks yet."
          description="Start from an example or write your own."
          action={
            <>
              <Button variant="primary" size="md" onClick={handleCreate}>
                New notebook
              </Button>
              <Button asChild variant="secondary" size="md">
                <Link href="/app/catalog">
                  <Library className="h-4 w-4" />
                  Browse examples
                </Link>
              </Button>
            </>
          }
        />
      ) : (
        <>
          {/* Wide table */}
          <div className="hidden md:block panel-surface rounded-[14px] border border-border overflow-x-auto">
            <table className="w-full text-sm">
              <thead className="border-b border-border bg-raised/45 text-xs text-muted">
                <tr>
                  <th className="py-2.5 ps-4 pe-4 text-start font-medium">Title</th>
                  <th className="py-2.5 px-4 text-start font-medium">Tags</th>
                  <th className="py-2.5 px-4 text-end font-medium">Cells</th>
                  <th className="py-2.5 px-4 text-end font-medium">Updated</th>
                  <th className="py-2.5 ps-4 pe-4 text-end font-medium">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border">
                {items.map((nb) => (
                  <tr key={nb.id} className="group hover:bg-raised/45 transition-colors">
                    <td className="py-3 ps-4 pe-4 font-medium">
                      <Link
                        href={`/app/notebooks/${nb.id}`}
                        className="text-text hover:text-brand transition-colors"
                      >
                        {nb.title}
                      </Link>
                    </td>
                    <td className="py-3 px-4 text-xs text-muted">
                      {nb.tags.length > 0 ? nb.tags.join(' · ') : '—'}
                    </td>
                    <td className="py-3 px-4 text-end tabular-nums text-muted font-mono text-xs">
                      {nb.cell_count}
                    </td>
                    <td className="py-3 px-4 text-end tabular-nums text-muted text-xs">
                      {formatRelativeTime(nb.updated_at)}
                    </td>
                    <td className="py-3 ps-4 pe-4 text-end">
                      <div className="inline-flex items-center gap-1 md:opacity-0 md:group-hover:opacity-100 md:group-focus-within:opacity-100 transition-opacity duration-150">
                        <Button
                          variant="quiet"
                          size="icon"
                          aria-label={`Duplicate ${nb.title}`}
                          title="Duplicate notebook"
                          onClick={() => handleDuplicate(nb)}
                        >
                          <Copy className="h-3.5 w-3.5" strokeWidth={1.5} />
                        </Button>
                        <Button
                          variant="quiet"
                          size="icon"
                          aria-label={`Delete ${nb.title}`}
                          title="Delete notebook"
                          onClick={() => setDeleteTarget(nb)}
                          className="hover:text-danger"
                        >
                          <Trash2 className="h-3.5 w-3.5" strokeWidth={1.5} />
                        </Button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          {/* Narrow list */}
          <ul className="md:hidden panel-surface rounded-[14px] border border-border divide-y divide-border overflow-hidden">
            {items.map((nb) => (
              <li key={nb.id} className="p-4 flex items-start justify-between gap-3">
                <div className="min-w-0">
                  <Link
                    href={`/app/notebooks/${nb.id}`}
                    className="font-medium text-text hover:text-link block truncate"
                  >
                    {nb.title}
                  </Link>
                  <div className="mt-1 text-xs text-muted tabular-nums">
                    {nb.cell_count} {nb.cell_count === 1 ? 'cell' : 'cells'} ·{' '}
                    {formatRelativeTime(nb.updated_at)}
                    {nb.tags.length > 0 ? ` · ${nb.tags.join(', ')}` : ''}
                  </div>
                </div>
                <div className="flex items-center gap-1 shrink-0">
                  <Button
                    variant="quiet"
                    size="icon"
                    aria-label={`Duplicate ${nb.title}`}
                    onClick={() => handleDuplicate(nb)}
                  >
                    <Copy className="h-4 w-4" />
                  </Button>
                  <Button
                    variant="quiet"
                    size="icon"
                    aria-label={`Delete ${nb.title}`}
                    onClick={() => setDeleteTarget(nb)}
                    className="hover:text-danger"
                  >
                    <Trash2 className="h-4 w-4" />
                  </Button>
                </div>
              </li>
            ))}
          </ul>

          {/* Pagination */}
          {total > limit && (
            <div className="flex items-center justify-between text-xs text-muted">
              <span className="tabular-nums">
                Showing {offsetParam + 1}–{Math.min(offsetParam + items.length, total)} of {total}
              </span>
              <div className="flex items-center gap-2">
                <Button
                  variant="secondary"
                  size="sm"
                  disabled={offsetParam === 0}
                  onClick={() =>
                    updateParams({ offset: String(Math.max(0, offsetParam - limit)) })
                  }
                >
                  Previous
                </Button>
                <Button
                  variant="secondary"
                  size="sm"
                  disabled={offsetParam + limit >= total}
                  onClick={() => updateParams({ offset: String(offsetParam + limit) })}
                >
                  Next
                </Button>
              </div>
            </div>
          )}
        </>
      )}

      {/* Import dialog */}
      <Dialog.Root open={importOpen} onOpenChange={setImportOpen}>
        <Dialog.Portal>
          <Dialog.Overlay className="fixed inset-0 z-50 bg-black/55 backdrop-blur-[2px]" />
          <Dialog.Content className="fixed left-1/2 top-1/2 z-50 w-[min(480px,calc(100vw-2rem))] -translate-x-1/2 -translate-y-1/2 rounded-[14px] border border-border bg-surface p-6 shadow-2xl space-y-4 panel-surface outline-none focus:outline-none focus-visible:outline-none">
            <div className="flex items-center justify-between">
              <Dialog.Title className="font-display text-lg font-bold text-text">
                Import notebook
              </Dialog.Title>
              <Dialog.Close asChild>
                <Button variant="quiet" size="icon" aria-label="Close import dialog">
                  <X className="h-4 w-4" />
                </Button>
              </Dialog.Close>
            </div>
            <p className="text-sm text-muted">
              Choose a <code className="font-mono text-xs">.ipynb</code>,{' '}
              <code className="font-mono text-xs">.json</code> or{' '}
              <code className="font-mono text-xs">.nix</code> file (up to 5 MiB).
            </p>
            <label
              onDragOver={(e) => e.preventDefault()}
              onDrop={(e) => {
                e.preventDefault();
                handleFileImport(e.dataTransfer.files[0]);
              }}
              className="flex flex-col items-center justify-center rounded-[10px] border border-dashed border-border-strong bg-surface px-6 py-8 text-center cursor-pointer hover:bg-bg/50 transition-colors"
            >
              <Upload className="h-6 w-6 text-muted mb-2" />
              <span className="text-sm font-medium text-text">
                {importing ? 'Importing...' : 'Drop a file here or click to choose'}
              </span>
              <input
                type="file"
                accept=".ipynb,.json,.nix"
                disabled={importing}
                onChange={(e) => handleFileImport(e.target.files?.[0])}
                className="sr-only"
              />
            </label>
            {importWarnings.length > 0 && (
              <div className="rounded-[8px] border border-warning/30 bg-warning/[0.06] p-3 text-xs text-warning space-y-1">
                <div className="font-semibold flex items-center gap-1.5">
                  <AlertTriangle className="h-3.5 w-3.5" strokeWidth={1.5} />
                  Import warnings
                </div>
                <ul className="list-disc ps-4">
                  {importWarnings.map((w, i) => (
                    <li key={i}>{w}</li>
                  ))}
                </ul>
              </div>
            )}
          </Dialog.Content>
        </Dialog.Portal>
      </Dialog.Root>

      {/* Delete confirmation */}
      <Dialog.Root open={Boolean(deleteTarget)} onOpenChange={(o) => !o && setDeleteTarget(null)}>
        <Dialog.Portal>
          <Dialog.Overlay className="fixed inset-0 z-50 bg-black/55 backdrop-blur-[2px]" />
          <Dialog.Content className="fixed left-1/2 top-1/2 z-50 w-[min(420px,calc(100vw-2rem))] -translate-x-1/2 -translate-y-1/2 rounded-[14px] border border-border bg-surface p-6 shadow-2xl space-y-4 panel-surface outline-none focus:outline-none focus-visible:outline-none">
            <Dialog.Title className="font-display text-lg font-bold text-text">
              Delete notebook
            </Dialog.Title>
            <p className="text-sm text-muted">
              Delete <strong className="text-text">{deleteTarget?.title}</strong> and all its cells
              and saved outputs? This cannot be undone.
            </p>
            <div className="flex justify-end gap-2">
              <Button variant="secondary" onClick={() => setDeleteTarget(null)}>
                Cancel
              </Button>
              <Button variant="danger" disabled={deleting} onClick={handleDelete}>
                {deleting ? 'Deleting...' : 'Delete notebook'}
              </Button>
            </div>
          </Dialog.Content>
        </Dialog.Portal>
      </Dialog.Root>
    </div>
  );
}
