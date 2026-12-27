'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { FolderGit2 } from 'lucide-react';
import { api } from '@/lib/api/client';
import { Button, EmptyState, ErrorState, Skeleton } from '@/components/ui/Primitives';
import { useFeedback } from '@/components/providers/Providers';
import { getWorkspaceErrorInfo } from '@/lib/workspace/helpers';
import { nameFromRepository, PROJECT_NAME_RE } from '@/lib/projects/projects';

const FIELD = 'w-full rounded-[6px] border border-border bg-bg px-3 py-2 text-sm text-text';

export function ProjectsView() {
  const router = useRouter();
  const queryClient = useQueryClient();
  const { toast } = useFeedback();
  const [sandbox, setSandbox] = useState('main');
  const [name, setName] = useState('');
  const [template, setTemplate] = useState('shell');
  const [url, setUrl] = useState('');

  const sandboxes = useQuery({
    queryKey: ['workspace', 'sandboxes'],
    queryFn: api.listSandboxes,
    retry: false,
  });
  const projects = useQuery({
    queryKey: ['projects', sandbox],
    queryFn: () => api.listProjects(sandbox),
    retry: false,
  });
  const templates = useQuery({
    queryKey: ['projects', 'templates'],
    queryFn: api.listProjectTemplates,
  });

  const href = (project: string) =>
    `/app/projects/${project}?sandbox=${encodeURIComponent(sandbox)}`;
  const onError = (error: unknown) =>
    toast({ tone: 'danger', message: getWorkspaceErrorInfo(error).message });

  const create = useMutation({
    mutationFn: () => api.createProject({ sandbox, name, template }),
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: ['projects', sandbox] });
      router.push(href(name));
    },
    onError,
  });
  const clone = useMutation({
    mutationFn: () => api.importProject({ sandbox, name: nameFromRepository(url), url }),
    onSuccess: (started) => {
      queryClient.removeQueries({ queryKey: ['workspace', 'sessions'] });
      router.push(`/app/terminal?session=${encodeURIComponent(started.session)}`);
    },
    onError,
  });

  const error = projects.error ? getWorkspaceErrorInfo(projects.error) : null;
  const imported = nameFromRepository(url);

  return (
    <div className="mx-auto max-w-[1200px] space-y-6 px-4 py-8">
      <header className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="font-display text-2xl font-bold text-text">Projects</h1>
          <p className="mt-1 max-w-[60ch] text-sm text-muted">
            Flakes in your sandbox. Build, run and check them, and see the exact command each time.
          </p>
        </div>
        <label className="text-xs text-muted">
          Sandbox
          <select
            value={sandbox}
            onChange={(e) => setSandbox(e.target.value)}
            className={`${FIELD} mt-1 min-w-40`}
          >
            {(sandboxes.data ?? ['main']).map((box) => (
              <option key={box}>{box}</option>
            ))}
          </select>
        </label>
      </header>

      {error ? (
        <ErrorState
          title="Projects are not available"
          message={error.message}
          onRetry={error.isForbidden ? undefined : () => void projects.refetch()}
          action={
            error.isForbidden ? (
              <Button asChild variant="primary" size="sm">
                <Link href="/sign-in?next=%2Fapp%2Fprojects">Sign in</Link>
              </Button>
            ) : undefined
          }
        />
      ) : (
        <div className="grid gap-6 lg:grid-cols-[1fr_360px]">
          <section aria-label="Your projects">
            {projects.isLoading ? (
              <Skeleton className="h-40 w-full" />
            ) : projects.data?.length ? (
              <ul className="divide-y divide-border rounded-[10px] border border-border bg-surface">
                {projects.data.map((project) => (
                  <li key={project}>
                    <Link
                      href={href(project)}
                      className="flex items-center gap-3 px-4 py-3 hover:bg-raised"
                    >
                      <FolderGit2 className="h-4 w-4 text-brand" />
                      <span className="font-mono text-sm text-text">{project}</span>
                      <span className="ms-auto font-mono text-xs text-muted">~/projects/{project}</span>
                    </Link>
                  </li>
                ))}
              </ul>
            ) : (
              <EmptyState
                title="No projects yet"
                description="Create one from a template, or clone a Git repository that has a flake.nix."
              />
            )}
          </section>

          <div className="space-y-6">
            <form
              className="space-y-3 rounded-[10px] border border-border bg-surface p-4"
              onSubmit={(e) => {
                e.preventDefault();
                create.mutate();
              }}
            >
              <h2 className="font-display text-base font-bold text-text">New project</h2>
              <label className="block text-xs text-muted">
                Name
                <input
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="my-tool"
                  className={`${FIELD} mt-1 font-mono`}
                />
              </label>
              <p className="text-xs text-muted">Lowercase letters, digits and hyphens.</p>
              <fieldset className="space-y-2">
                <legend className="text-xs text-muted">Template</legend>
                {templates.data?.map((t) => (
                  <label key={t.id} className="flex cursor-pointer items-start gap-2 text-sm">
                    <input
                      type="radio"
                      name="template"
                      className="mt-1"
                      checked={template === t.id}
                      onChange={() => setTemplate(t.id)}
                    />
                    <span>
                      <span className="block font-medium text-text">{t.title}</span>
                      <span className="block text-xs text-muted">{t.summary}</span>
                    </span>
                  </label>
                ))}
              </fieldset>
              <Button
                type="submit"
                variant="primary"
                size="sm"
                disabled={!PROJECT_NAME_RE.test(name) || create.isPending}
              >
                {create.isPending ? 'Creating...' : 'Create project'}
              </Button>
            </form>

            <form
              className="space-y-3 rounded-[10px] border border-border bg-surface p-4"
              onSubmit={(e) => {
                e.preventDefault();
                clone.mutate();
              }}
            >
              <h2 className="font-display text-base font-bold text-text">Clone a repository</h2>
              <label className="block text-xs text-muted">
                Git address
                <input
                  type="url"
                  value={url}
                  onChange={(e) => setUrl(e.target.value)}
                  placeholder="https://github.com/you/project"
                  className={`${FIELD} mt-1 font-mono`}
                />
              </label>
              <Button
                type="submit"
                variant="secondary"
                size="sm"
                disabled={!url.startsWith('https://') || !imported || clone.isPending}
              >
                Clone in terminal
              </Button>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
