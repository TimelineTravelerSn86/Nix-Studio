'use client';

import React from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import {
  BookOpen,
  FilePlus2,
  Library,
  Network,
  Terminal,
  ArrowRight,
  Cpu,
  FlaskConical,
} from 'lucide-react';
import { api } from '@/lib/api/client';
import { Button, Skeleton, StatusChip } from '@/components/ui/Primitives';
import { formatRelativeTime } from '@/lib/format/format';
import { isWorkspaceMember } from '@/lib/workspace/helpers';
import { useFeedback } from '@/components/providers/Providers';

export default function StudioHomePage() {
  const router = useRouter();
  const queryClient = useQueryClient();
  const { toast } = useFeedback();

  const meQuery = useQuery({ queryKey: ['auth', 'me'], queryFn: api.getMe });
  const notebooksQuery = useQuery({
    queryKey: ['notebooks', { order: 'updated', limit: 5 }],
    queryFn: () => api.listNotebooks({ order: 'updated', limit: 5 }),
  });
  const catalogQuery = useQuery({
    queryKey: ['catalog', { level: 'beginner', limit: 3 }],
    queryFn: () => api.listCatalog({ level: 'beginner', limit: 3 }),
  });
  const runnerQuery = useQuery({ queryKey: ['runner', 'status'], queryFn: api.getRunnerStatus });

  const handleNewNotebook = async () => {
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

  const user = meQuery.data?.user;
  const notebooks = notebooksQuery.data?.items ?? [];
  const examples = catalogQuery.data?.items.slice(0, 3) ?? [];
  const runner = runnerQuery.data;
  const isMember = isWorkspaceMember(user?.kind);
  const runsRealNix = Boolean(runner?.nix_available || isMember);
  const isFirstTime = !notebooksQuery.isLoading && notebooks.length === 0;

  return (
    <div className="mx-auto max-w-[1040px] px-4 sm:px-6 py-8 space-y-10">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <h1 className="font-display text-3xl font-bold tracking-[-0.02em] text-text">
            Welcome{user?.name ? `, ${user.name}` : ''}
          </h1>
          <p className="mt-1 text-sm text-muted">
            {isMember
              ? 'Same result every time, and see why. Pick up a notebook, inspect a dependency closure, or open a live Nix sandbox terminal.'
              : 'Same result every time, and see why. Demo notebook cells are simulated; sign in with GitHub or Google for real Nix sandboxes.'}
          </p>
        </div>
        {isFirstTime ? (
          <Button asChild variant="primary" size="md">
            <Link href="/app/catalog">
              <Library className="h-4 w-4" />
              Start with an example
            </Link>
          </Button>
        ) : (
          <Button variant="primary" size="md" onClick={handleNewNotebook}>
            <FilePlus2 className="h-4 w-4" />
            New notebook
          </Button>
        )}
      </div>

      {/* Three actions */}
      <section aria-label="Quick actions" className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <button
          type="button"
          onClick={handleNewNotebook}
          className="group text-start rounded-[10px] border border-border bg-surface p-5 hover:border-border-strong hover:bg-raised/60 transition-colors cursor-pointer"
        >
          <BookOpen className="h-5 w-5 text-brand mb-3" strokeWidth={1.75} />
          <div className="font-display font-bold text-text">New notebook</div>
          <p className="mt-1 text-xs text-muted">
            Nix, Bash and Markdown cells with shared definitions and nixpkgs pinning.
          </p>
        </button>

        <Link
          href="/app/closures?sample=python"
          className="group rounded-[10px] border border-border bg-surface p-5 hover:border-border-strong hover:bg-raised/60 transition-colors"
        >
          <Network className="h-5 w-5 text-link mb-3" strokeWidth={1.75} />
          <div className="font-display font-bold text-text">Analyse a closure</div>
          <p className="mt-1 text-xs text-muted">
            See sizes, layers, and the shortest why-chain for any package.
          </p>
        </Link>

        <Link
          href="/app/terminal"
          className="group rounded-[10px] border border-border bg-surface p-5 hover:border-border-strong hover:bg-raised/60 transition-colors"
        >
          <Terminal className="h-5 w-5 text-teal mb-3" strokeWidth={1.75} />
          <div className="font-display font-bold text-text">Open terminal</div>
          <p className="mt-1 text-xs text-muted">
            {isMember
              ? 'Real NixOS sandboxes with xterm, live stats, and /root file editing.'
              : 'Isolated NixOS sandbox shells, live monitor, and /root file editor.'}
          </p>
        </Link>
      </section>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-8">
        {/* Recent notebooks */}
        <section className="space-y-3">
          <div className="flex items-center justify-between">
            <h2 className="font-display text-lg font-bold text-text">Recent notebooks</h2>
            <Link href="/app/notebooks" className="text-xs text-link hover:underline">
              View all
            </Link>
          </div>
          {notebooksQuery.isLoading ? (
            <div className="space-y-2">
              <Skeleton className="h-14 w-full" />
              <Skeleton className="h-14 w-full" />
            </div>
          ) : notebooks.length === 0 ? (
            <div className="rounded-[10px] border border-border bg-surface px-4 py-6 text-sm text-muted">
              No notebooks yet. Start from one of the beginner examples alongside.
            </div>
          ) : (
            <ul className="divide-y divide-border rounded-[10px] border border-border bg-surface overflow-hidden">
              {notebooks.map((nb) => (
                <li key={nb.id}>
                  <Link
                    href={`/app/notebooks/${nb.id}`}
                    className="flex items-center justify-between gap-3 px-4 py-3 hover:bg-raised/60 transition-colors"
                  >
                    <div className="min-w-0">
                      <div className="text-sm font-medium text-text truncate">{nb.title}</div>
                      <div className="text-xs text-muted tabular-nums">
                        {nb.cell_count} {nb.cell_count === 1 ? 'cell' : 'cells'} · updated{' '}
                        {formatRelativeTime(nb.updated_at)}
                      </div>
                    </div>
                    <ArrowRight className="h-4 w-4 text-muted shrink-0" />
                  </Link>
                </li>
              ))}
            </ul>
          )}
        </section>

        {/* Beginner examples */}
        <section className="space-y-3">
          <div className="flex items-center justify-between">
            <h2 className="font-display text-lg font-bold text-text">Beginner examples</h2>
            <Link href="/app/catalog" className="text-xs text-link hover:underline">
              Browse all 13
            </Link>
          </div>
          {catalogQuery.isLoading ? (
            <div className="space-y-2">
              <Skeleton className="h-14 w-full" />
              <Skeleton className="h-14 w-full" />
            </div>
          ) : (
            <ul className="divide-y divide-border rounded-[10px] border border-border bg-surface overflow-hidden">
              {examples.map((entry) => (
                <li key={entry.id}>
                  <Link
                    href={`/app/catalog/${entry.id}`}
                    className="flex items-center justify-between gap-3 px-4 py-3 hover:bg-raised/60 transition-colors"
                  >
                    <div className="min-w-0">
                      <div className="text-sm font-medium text-text truncate">{entry.title}</div>
                      <div className="text-xs text-muted truncate">{entry.summary}</div>
                    </div>
                    <span className="text-xs text-muted shrink-0">{entry.needs}</span>
                  </Link>
                </li>
              ))}
            </ul>
          )}
        </section>
      </div>

      {/* System state line */}
      <div className="pt-4 border-t border-border flex flex-wrap items-center justify-between gap-3 text-xs text-muted">
        <div className="flex items-center gap-2">
          {runsRealNix ? (
            <StatusChip tone="success" icon={<Cpu className="h-3 w-3" />}>
              Nix runner
            </StatusChip>
          ) : (
            <StatusChip tone="violet" icon={<FlaskConical className="h-3 w-3" />}>
              Simulated (demo)
            </StatusChip>
          )}
          <span>
            {isMember
              ? 'Signed-in workspace sandboxes run real Nix.'
              : runner?.nix_available
                ? 'Cells evaluate using Nix on this server.'
                : 'Demo account notebook cells are simulated. Demo accounts cannot use workspaces.'}
          </span>
        </div>
        <Link href="/status" className="text-link hover:underline">
          System status
        </Link>
      </div>
    </div>
  );
}
