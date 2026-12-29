'use client';

import React from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import {
  ArrowRight,
  BookOpen,
  Cpu,
  FilePlus2,
  FlaskConical,
  FolderGit2,
  GitCompare,
  Library,
  Network,
  Terminal,
} from 'lucide-react';
import { api } from '@/lib/api/client';
import { SpotlightCard } from '@/components/marketing/SpotlightCard';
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
    <div className="mx-auto max-w-[1120px] px-4 sm:px-6 py-8 sm:py-10 space-y-10">
      {/* Studio greeting */}
      <header className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div className="space-y-2">
          <div className="text-[11px] font-mono uppercase tracking-[0.14em] text-muted">
            Workspace
          </div>
          <h1 className="font-display text-3xl sm:text-4xl font-bold tracking-[-0.03em] text-text leading-[1.1]">
            Welcome{user?.name ? `, ${user.name}` : ''}
          </h1>
          <p className="text-sm text-muted max-w-[64ch] leading-relaxed">
            {isMember
              ? 'Same result every time, and see why. Pick up a notebook, inspect a dependency closure, or open a live Nix sandbox terminal.'
              : 'Same result every time, and see why. Demo notebook cells are simulated; sign in with GitHub or Google for real Nix sandboxes.'}
          </p>
        </div>
        <div className="flex items-center gap-2 shrink-0">
          {isFirstTime ? (
            <Button asChild variant="primary" size="md">
              <Link href="/app/catalog">
                <Library className="h-4 w-4" strokeWidth={1.5} />
                Start with an example
              </Link>
            </Button>
          ) : (
            <Button variant="primary" size="md" onClick={handleNewNotebook}>
              <FilePlus2 className="h-4 w-4" strokeWidth={1.5} />
              New notebook
            </Button>
          )}
        </div>
      </header>

      {/* Six-card signature spotlight launchpad */}
      <section aria-label="Quick actions" className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
        <SpotlightCard className="hover:border-border-strong">
          <button
            type="button"
            onClick={handleNewNotebook}
            className="group w-full h-full flex flex-col justify-between text-start p-5 cursor-pointer rounded-[14px]"
          >
            <div>
              <div className="flex items-center justify-between gap-2 mb-4">
                <span className="inline-flex h-9 w-9 items-center justify-center rounded-[8px] border border-border bg-raised">
                  <BookOpen className="h-4 w-4 text-brand" strokeWidth={1.5} />
                </span>
                <ArrowRight
                  className="h-4 w-4 text-muted transition-transform duration-150 group-hover:translate-x-0.5 group-hover:text-brand"
                  strokeWidth={1.5}
                />
              </div>
              <div className="font-display text-base font-bold text-text">New notebook</div>
              <p className="mt-1.5 text-xs text-muted leading-relaxed">
                Nix, Bash and Markdown cells with shared definitions and nixpkgs pinning.
              </p>
            </div>
          </button>
        </SpotlightCard>

        <SpotlightCard className="hover:border-border-strong">
          <Link
            href="/app/closures?sample=python"
            className="group w-full h-full flex flex-col justify-between p-5 rounded-[14px]"
          >
            <div>
              <div className="flex items-center justify-between gap-2 mb-4">
                <span className="inline-flex h-9 w-9 items-center justify-center rounded-[8px] border border-border bg-raised">
                  <Network className="h-4 w-4 text-link" strokeWidth={1.5} />
                </span>
                <ArrowRight
                  className="h-4 w-4 text-muted transition-transform duration-150 group-hover:translate-x-0.5 group-hover:text-link"
                  strokeWidth={1.5}
                />
              </div>
              <div className="font-display text-base font-bold text-text">Analyse a closure</div>
              <p className="mt-1.5 text-xs text-muted leading-relaxed">
                See sizes, layers, weight treemaps, and the shortest why-chain for any package.
              </p>
            </div>
          </Link>
        </SpotlightCard>

        <SpotlightCard className="hover:border-border-strong">
          <Link
            href="/app/diff?example=hello"
            className="group w-full h-full flex flex-col justify-between p-5 rounded-[14px]"
          >
            <div>
              <div className="flex items-center justify-between gap-2 mb-4">
                <span className="inline-flex h-9 w-9 items-center justify-center rounded-[8px] border border-border bg-raised">
                  <GitCompare className="h-4 w-4 text-teal" strokeWidth={1.5} />
                </span>
                <ArrowRight
                  className="h-4 w-4 text-muted transition-transform duration-150 group-hover:translate-x-0.5 group-hover:text-teal"
                  strokeWidth={1.5}
                />
              </div>
              <div className="font-display text-base font-bold text-text">Compare a diff</div>
              <p className="mt-1.5 text-xs text-muted leading-relaxed">
                Spot flag edits, upgraded inputs, rebuilt dependents, and byte deltas.
              </p>
            </div>
          </Link>
        </SpotlightCard>

        <SpotlightCard className="hover:border-border-strong">
          <Link
            href="/app/terminal"
            className="group w-full h-full flex flex-col justify-between p-5 rounded-[14px]"
          >
            <div>
              <div className="flex items-center justify-between gap-2 mb-4">
                <span className="inline-flex h-9 w-9 items-center justify-center rounded-[8px] border border-border bg-raised">
                  <Terminal className="h-4 w-4 text-teal" strokeWidth={1.5} />
                </span>
                <ArrowRight
                  className="h-4 w-4 text-muted transition-transform duration-150 group-hover:translate-x-0.5 group-hover:text-teal"
                  strokeWidth={1.5}
                />
              </div>
              <div className="font-display text-base font-bold text-text">Open terminal</div>
              <p className="mt-1.5 text-xs text-muted leading-relaxed">
                {isMember
                  ? 'Real NixOS sandboxes with xterm, live stats, and /root file editing.'
                  : 'Isolated NixOS sandbox shells, live monitor, and /root file editor.'}
              </p>
            </div>
          </Link>
        </SpotlightCard>

        <SpotlightCard className="hover:border-border-strong">
          <Link
            href="/app/projects"
            className="group w-full h-full flex flex-col justify-between p-5 rounded-[14px]"
          >
            <div>
              <div className="flex items-center justify-between gap-2 mb-4">
                <span className="inline-flex h-9 w-9 items-center justify-center rounded-[8px] border border-border bg-raised">
                  <FolderGit2 className="h-4 w-4 text-brand" strokeWidth={1.5} />
                </span>
                <ArrowRight
                  className="h-4 w-4 text-muted transition-transform duration-150 group-hover:translate-x-0.5 group-hover:text-brand"
                  strokeWidth={1.5}
                />
              </div>
              <div className="font-display text-base font-bold text-text">Flake projects</div>
              <p className="mt-1.5 text-xs text-muted leading-relaxed">
                Scaffold from templates, import Git repositories, and run flake checks.
              </p>
            </div>
          </Link>
        </SpotlightCard>

        <SpotlightCard className="hover:border-border-strong">
          <Link
            href="/app/catalog"
            className="group w-full h-full flex flex-col justify-between p-5 rounded-[14px]"
          >
            <div>
              <div className="flex items-center justify-between gap-2 mb-4">
                <span className="inline-flex h-9 w-9 items-center justify-center rounded-[8px] border border-border bg-raised">
                  <Library className="h-4 w-4 text-link" strokeWidth={1.5} />
                </span>
                <ArrowRight
                  className="h-4 w-4 text-muted transition-transform duration-150 group-hover:translate-x-0.5 group-hover:text-link"
                  strokeWidth={1.5}
                />
              </div>
              <div className="font-display text-base font-bold text-text">Browse catalog</div>
              <p className="mt-1.5 text-xs text-muted leading-relaxed">
                Open curated Nix examples directly as notebooks with expected outputs.
              </p>
            </div>
          </Link>
        </SpotlightCard>
      </section>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-8">
        {/* Recent notebooks */}
        <section className="space-y-3">
          <div className="flex items-center justify-between">
            <h2 className="font-display text-lg font-bold tracking-[-0.02em] text-text">
              Recent notebooks
            </h2>
            <Link href="/app/notebooks" className="text-xs text-link hover:underline font-medium">
              View all
            </Link>
          </div>
          {notebooksQuery.isLoading ? (
            <div className="space-y-2">
              <Skeleton className="h-14 w-full" />
              <Skeleton className="h-14 w-full" />
            </div>
          ) : notebooks.length === 0 ? (
            <div className="panel-surface rounded-[14px] border border-border px-5 py-7 text-sm text-muted">
              No notebooks yet. Start from one of the beginner examples alongside.
            </div>
          ) : (
            <ul className="panel-surface divide-y divide-border rounded-[14px] border border-border overflow-hidden">
              {notebooks.map((nb) => (
                <li key={nb.id}>
                  <Link
                    href={`/app/notebooks/${nb.id}`}
                    className="group flex items-center justify-between gap-3 px-4 py-3.5 hover:bg-raised/55 transition-colors"
                  >
                    <div className="min-w-0">
                      <div className="text-sm font-medium text-text truncate group-hover:text-brand transition-colors">
                        {nb.title}
                      </div>
                      <div className="mt-0.5 text-xs text-muted tabular-nums">
                        {nb.cell_count} {nb.cell_count === 1 ? 'cell' : 'cells'} · updated{' '}
                        {formatRelativeTime(nb.updated_at)}
                      </div>
                    </div>
                    <ArrowRight
                      className="h-4 w-4 text-muted shrink-0 transition-transform duration-150 group-hover:translate-x-0.5 group-hover:text-text"
                      strokeWidth={1.5}
                    />
                  </Link>
                </li>
              ))}
            </ul>
          )}
        </section>

        {/* Beginner examples */}
        <section className="space-y-3">
          <div className="flex items-center justify-between">
            <h2 className="font-display text-lg font-bold tracking-[-0.02em] text-text">
              Beginner examples
            </h2>
            <Link href="/app/catalog" className="text-xs text-link hover:underline font-medium">
              Browse all 13
            </Link>
          </div>
          {catalogQuery.isLoading ? (
            <div className="space-y-2">
              <Skeleton className="h-14 w-full" />
              <Skeleton className="h-14 w-full" />
            </div>
          ) : (
            <ul className="panel-surface divide-y divide-border rounded-[14px] border border-border overflow-hidden">
              {examples.map((entry) => (
                <li key={entry.id}>
                  <Link
                    href={`/app/catalog/${entry.id}`}
                    className="group flex items-center justify-between gap-3 px-4 py-3.5 hover:bg-raised/55 transition-colors"
                  >
                    <div className="min-w-0">
                      <div className="text-sm font-medium text-text truncate group-hover:text-link transition-colors">
                        {entry.title}
                      </div>
                      <div className="mt-0.5 text-xs text-muted truncate">{entry.summary}</div>
                    </div>
                    <span className="text-[11px] font-mono text-muted shrink-0">{entry.needs}</span>
                  </Link>
                </li>
              ))}
            </ul>
          )}
        </section>
      </div>

      {/* System state line */}
      <footer className="pt-5 border-t border-border flex flex-wrap items-center justify-between gap-3 text-xs text-muted">
        <div className="flex flex-wrap items-center gap-2.5">
          {runsRealNix ? (
            <StatusChip tone="success" icon={<Cpu className="h-3 w-3" strokeWidth={1.5} />}>
              Nix runner
            </StatusChip>
          ) : (
            <StatusChip tone="violet" icon={<FlaskConical className="h-3 w-3" strokeWidth={1.5} />}>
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
        <Link href="/status" className="text-link hover:underline font-medium">
          System status
        </Link>
      </footer>
    </div>
  );
}
