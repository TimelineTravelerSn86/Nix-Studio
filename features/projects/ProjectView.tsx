'use client';

import React from 'react';
import Link from 'next/link';
import { useParams, useRouter, useSearchParams } from 'next/navigation';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { RefreshCw } from 'lucide-react';
import { api } from '@/lib/api/client';
import type { ProjectAction } from '@/lib/api/types';
import { Button, ErrorState, Skeleton } from '@/components/ui/Primitives';
import { useFeedback } from '@/components/providers/Providers';
import { WorkspaceFilesPanel } from '@/features/terminal/WorkspaceFilesPanel';
import { getWorkspaceErrorInfo } from '@/lib/workspace/helpers';
import { OUTPUT_GROUPS } from '@/lib/projects/projects';

export function ProjectView() {
  const { name } = useParams<{ name: string }>();
  const sandbox = useSearchParams().get('sandbox') ?? 'main';
  const router = useRouter();
  const queryClient = useQueryClient();
  const { toast } = useFeedback();

  // inspecting evaluates the flake, so it happens on arrival and on request only
  const details = useQuery({
    queryKey: ['projects', sandbox, name],
    queryFn: () => api.inspectProject(name, sandbox),
    retry: false,
    staleTime: Infinity,
  });

  const run = useMutation({
    mutationFn: (body: { action: ProjectAction; output?: string }) =>
      api.runProject(name, { sandbox, ...body }),
    onSuccess: (started) => {
      toast({ tone: 'success', message: `Running ${started.command}` });
      queryClient.removeQueries({ queryKey: ['workspace', 'sessions'] });
      router.push(`/app/terminal?session=${encodeURIComponent(started.session)}`);
    },
    onError: (error) =>
      toast({ tone: 'danger', message: getWorkspaceErrorInfo(error).message }),
  });

  const act = (label: string, action: ProjectAction, output?: string) => (
    <Button
      key={action}
      variant="secondary"
      size="sm"
      disabled={run.isPending}
      onClick={() => run.mutate({ action, output })}
    >
      {label}
    </Button>
  );

  const data = details.data;
  return (
    <div className="mx-auto max-w-[1200px] space-y-6 px-4 py-8">
      <header className="flex flex-wrap items-end justify-between gap-4">
        <div className="min-w-0">
          <Link href="/app/projects" className="text-xs text-link hover:underline">
            All projects
          </Link>
          <h1 className="font-display text-2xl font-bold text-text">{name}</h1>
          <p className="truncate font-mono text-xs text-muted">~/projects/{name}</p>
          {data?.description && <p className="mt-1 text-sm text-muted">{data.description}</p>}
        </div>
        <div className="flex flex-wrap gap-2">
          <Button
            variant="quiet"
            size="sm"
            disabled={details.isFetching}
            onClick={() => void details.refetch()}
          >
            <RefreshCw className={`h-3.5 w-3.5 ${details.isFetching ? 'animate-spin' : ''}`} />
            Read flake again
          </Button>
          {act('Check', 'check')}
          {act('Update inputs', 'update')}
          {data?.formatter && act('Format', 'format')}
        </div>
      </header>

      <div className="grid gap-6 lg:grid-cols-2">
        <div className="min-w-0 space-y-6">
          {details.isFetching && !data ? (
            <div aria-busy="true" className="space-y-2">
              <p className="text-sm text-muted">Reading the flake. The first time downloads its inputs.</p>
              <Skeleton className="h-32 w-full" />
            </div>
          ) : details.error ? (
            <ErrorState
              title="The flake could not be read"
              message={getWorkspaceErrorInfo(details.error).message}
              onRetry={() => void details.refetch()}
              action={act('Read it in the terminal', 'show')}
            />
          ) : data ? (
            <>
              {OUTPUT_GROUPS.map((group) => {
                const outputs = data.outputs.filter((o) => o.kind === group.kind);
                if (!outputs.length) return null;
                return (
                  <section key={group.kind} aria-label={group.title}>
                    <h2 className="font-display text-base font-bold text-text">{group.title}</h2>
                    <ul className="mt-2 divide-y divide-border rounded-[10px] border border-border bg-surface">
                      {outputs.map((output) => (
                        <li key={output.name} className="flex flex-wrap items-center gap-2 px-3 py-2">
                          <span className="font-mono text-sm text-text">.#{output.name}</span>
                          <span className="text-xs text-muted">{output.title}</span>
                          <span className="ms-auto flex gap-2">
                            {group.actions.map((a) => act(a.label, a.action, output.name))}
                          </span>
                        </li>
                      ))}
                    </ul>
                  </section>
                );
              })}
              {!data.outputs.length && (
                <p className="text-sm text-muted">
                  This flake has no packages, shells, apps or checks for {data.system}.
                </p>
              )}
              <p className="text-xs text-muted">
                A build is linked at <code className="font-mono">~/result</code>. Then look at its{' '}
                <Link href="/app/closures" className="text-link hover:underline">
                  closure
                </Link>{' '}
                or{' '}
                <Link href="/app/diff" className="text-link hover:underline">
                  compare it
                </Link>
                .
              </p>
              {data.inputs.length > 0 && (
                <section aria-label="Locked inputs">
                  <h2 className="font-display text-base font-bold text-text">Locked inputs</h2>
                  <div className="mt-2 overflow-x-auto rounded-[10px] border border-border bg-surface">
                    <table className="w-full text-start text-xs">
                      <thead className="text-muted">
                        <tr>
                          {['Input', 'Source', 'Revision', 'Dated'].map((h) => (
                            <th key={h} scope="col" className="px-3 py-2 text-start font-medium">
                              {h}
                            </th>
                          ))}
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-border font-mono text-text">
                        {data.inputs.map((input) => (
                          <tr key={input.name}>
                            <td className="px-3 py-2">{input.name}</td>
                            <td className="px-3 py-2">{input.source}</td>
                            <td className="px-3 py-2" title={input.revision}>
                              {input.revision.slice(0, 12) || 'not a commit'}
                            </td>
                            <td className="px-3 py-2">
                              {input.modified
                                ? new Date(input.modified * 1000).toISOString().slice(0, 10)
                                : 'unknown'}
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </section>
              )}
            </>
          ) : null}
        </div>

        <div className="min-w-0">
          <WorkspaceFilesPanel
            key={`${sandbox}/${name}`}
            sandbox={sandbox}
            initialPath={`/root/projects/${name}`}
          />
        </div>
      </div>
    </div>
  );
}
