'use client';

import React, { useMemo, useState } from 'react';
import Link from 'next/link';
import * as Dialog from '@radix-ui/react-dialog';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import {
  AlertTriangle,
  ExternalLink,
  FolderGit2,
  GitBranch,
  Plus,
  RefreshCw,
  Terminal,
  X,
} from 'lucide-react';
import { api } from '@/lib/api/client';
import { isApiError } from '@/lib/api/errors';
import type { StartedOut } from '@/lib/api/types';
import { getWorkspaceErrorInfo } from '@/lib/workspace/helpers';
import { validateGitUrl, validateProjectName } from '@/lib/projects/helpers';
import {
  Button,
  EmptyState,
  ErrorState,
  Input,
  Skeleton,
} from '@/components/ui/Primitives';
import { useFeedback } from '@/components/providers/Providers';
import { ProjectDetailPanel } from './ProjectDetailPanel';

export function ProjectsView() {
  const queryClient = useQueryClient();
  const { toast } = useFeedback();

  const [selectedSandbox, setSelectedSandbox] = useState('main');
  const [selectedProject, setSelectedProject] = useState<string | null>(null);

  // Dialog states
  const [createOpen, setCreateOpen] = useState(false);
  const [newName, setNewName] = useState('');
  const [newTemplate, setNewTemplate] = useState('');
  const [createError, setCreateError] = useState<string | null>(null);
  const [creating, setCreating] = useState(false);

  const [importOpen, setImportOpen] = useState(false);
  const [importName, setImportName] = useState('');
  const [importUrl, setImportUrl] = useState('');
  const [importError, setImportError] = useState<string | null>(null);
  const [importing, setImporting] = useState(false);

  const [renameOpen, setRenameOpen] = useState(false);
  const [renameValue, setRenameValue] = useState('');
  const [renameError, setRenameError] = useState<string | null>(null);
  const [renaming, setRenaming] = useState(false);

  const [deleteOpen, setDeleteOpen] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [lastImport, setLastImport] = useState<StartedOut | null>(null);

  const sandboxesQuery = useQuery({
    queryKey: ['workspace', 'sandboxes'],
    queryFn: api.listSandboxes,
    retry: false,
  });

  const sandboxes = useMemo(
    () => sandboxesQuery.data ?? [],
    [sandboxesQuery.data],
  );
  const effectiveSandbox = sandboxes.includes(selectedSandbox)
    ? selectedSandbox
    : sandboxes[0] ?? 'main';

  const templatesQuery = useQuery({
    queryKey: ['projects', 'templates'],
    queryFn: api.listProjectTemplates,
    retry: false,
  });

  const noSandboxes =
    sandboxesQuery.isFetched && !sandboxesQuery.isError && sandboxes.length === 0;
  const projectsQuery = useQuery({
    queryKey: ['projects', effectiveSandbox],
    queryFn: () => api.listProjects(effectiveSandbox),
    enabled: sandboxes.length > 0,
    retry: false,
  });

  const projects = useMemo(
    () => projectsQuery.data ?? [],
    [projectsQuery.data],
  );
  const activeProject =
    selectedProject && projects.includes(selectedProject)
      ? selectedProject
      : projects[0] ?? null;

  const accessError = sandboxesQuery.error ?? projectsQuery.error;
  const accessErrorInfo = accessError ? getWorkspaceErrorInfo(accessError) : null;

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    const nameErr = validateProjectName(newName);
    if (nameErr) {
      setCreateError(nameErr);
      return;
    }
    const chosenTemplate = newTemplate || templatesQuery.data?.[0]?.id || '';
    if (!chosenTemplate) {
      setCreateError('Select a template.');
      return;
    }
    setCreating(true);
    setCreateError(null);
    try {
      const updated = await api.createProject({
        sandbox: effectiveSandbox,
        name: newName.trim(),
        template: chosenTemplate,
      });
      queryClient.setQueryData(['projects', effectiveSandbox], updated);
      setSelectedProject(newName.trim());
      setCreateOpen(false);
      setNewName('');
      toast({ tone: 'success', message: `Created project "${newName.trim()}".` });
    } catch (err) {
      setCreateError(isApiError(err) ? err.message : 'Could not create project.');
    } finally {
      setCreating(false);
    }
  };

  const handleImport = async (e: React.FormEvent) => {
    e.preventDefault();
    const nameErr = validateProjectName(importName);
    if (nameErr) {
      setImportError(nameErr);
      return;
    }
    const urlErr = validateGitUrl(importUrl);
    if (urlErr) {
      setImportError(urlErr);
      return;
    }
    setImporting(true);
    setImportError(null);
    try {
      const started = await api.importProject({
        sandbox: effectiveSandbox,
        name: importName.trim(),
        url: importUrl.trim(),
      });
      setLastImport(started);
      setImportOpen(false);
      setImportName('');
      setImportUrl('');
      toast({
        tone: 'success',
        message: 'Cloning started in terminal.',
      });
      await queryClient.invalidateQueries({ queryKey: ['projects', effectiveSandbox] });
    } catch (err) {
      setImportError(isApiError(err) ? err.message : 'Could not import repository.');
    } finally {
      setImporting(false);
    }
  };

  const handleRename = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeProject) return;
    const err = validateProjectName(renameValue);
    if (err) {
      setRenameError(err);
      return;
    }
    setRenaming(true);
    setRenameError(null);
    try {
      await api.renameProject(activeProject, {
        sandbox: effectiveSandbox,
        to: renameValue.trim(),
      });
      await queryClient.invalidateQueries({ queryKey: ['projects', effectiveSandbox] });
      setSelectedProject(renameValue.trim());
      setRenameOpen(false);
      toast({ tone: 'success', message: `Renamed to "${renameValue.trim()}".` });
    } catch (err2) {
      setRenameError(isApiError(err2) ? err2.message : 'Could not rename project.');
    } finally {
      setRenaming(false);
    }
  };

  const handleDelete = async () => {
    if (!activeProject) return;
    setDeleting(true);
    try {
      await api.deleteProject(activeProject, effectiveSandbox);
      await queryClient.invalidateQueries({ queryKey: ['projects', effectiveSandbox] });
      setSelectedProject(null);
      setDeleteOpen(false);
      toast({ tone: 'info', message: `Deleted project "${activeProject}".` });
    } catch (err) {
      toast({
        tone: 'danger',
        message: isApiError(err) ? err.message : 'Could not delete project.',
      });
    } finally {
      setDeleting(false);
    }
  };

  return (
    <div className="mx-auto max-w-[1240px] px-4 sm:px-6 py-7 space-y-6">
      <header className="flex flex-wrap items-end justify-between gap-4">
        <div className="space-y-1.5">
          <div className="text-[11px] font-mono uppercase tracking-[0.14em] text-muted">
            Workspace
          </div>
          <h1 className="font-display text-3xl sm:text-4xl font-bold tracking-[-0.03em] text-text leading-[1.1]">
            Projects
          </h1>
          <p className="text-sm text-muted">
            Create flake projects from templates, import Git repositories, inspect outputs, and run Nix actions in your sandbox.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {sandboxes.length > 0 && (
            <select
              aria-label="Sandbox"
              value={effectiveSandbox}
              onChange={(e) => {
                setSelectedSandbox(e.target.value);
                setSelectedProject(null);
              }}
              className="h-9 rounded-[6px] border border-border hover:border-border-strong bg-surface px-2.5 font-mono text-xs text-text transition-colors"
            >
              {sandboxes.map((sb) => (
                <option key={sb} value={sb}>
                  {sb}
                </option>
              ))}
            </select>
          )}
          <Button
            variant="secondary"
            size="sm"
            disabled={Boolean(accessErrorInfo) || noSandboxes}
            onClick={() => setImportOpen(true)}
          >
            <GitBranch className="h-3.5 w-3.5" />
            Import Git
          </Button>
          <Button
            variant="primary"
            size="sm"
            disabled={Boolean(accessErrorInfo) || noSandboxes}
            onClick={() => {
              setNewTemplate(templatesQuery.data?.[0]?.id ?? '');
              setCreateOpen(true);
            }}
          >
            <Plus className="h-3.5 w-3.5" />
            New project
          </Button>
        </div>
      </header>

      {lastImport && (
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-[12px] border border-success/30 bg-success/[0.06] px-4 py-3 text-xs">
          <div className="min-w-0 space-y-0.5">
            <div className="font-medium text-success">Repository clone started in terminal</div>
            <code className="block font-mono text-text truncate">{lastImport.command}</code>
          </div>
          <div className="flex items-center gap-1.5">
            <Button asChild variant="secondary" size="sm">
              <Link href={`/app/terminal?session=${encodeURIComponent(lastImport.session)}`}>
                <Terminal className="h-3.5 w-3.5" />
                Open terminal
                <ExternalLink className="h-3 w-3" />
              </Link>
            </Button>
            <Button
              variant="quiet"
              size="icon"
              aria-label="Dismiss clone notice"
              onClick={() => setLastImport(null)}
            >
              <X className="h-3.5 w-3.5" />
            </Button>
          </div>
        </div>
      )}

      {accessErrorInfo ? (
        <div className="rounded-[12px] border border-border bg-surface p-6 space-y-3">
          <ErrorState message={accessErrorInfo.message} />
          {accessErrorInfo.isForbidden && (
            <Button asChild variant="primary" size="sm">
              <Link href="/sign-in?next=%2Fapp%2Fprojects">Sign in with GitHub or Google</Link>
            </Button>
          )}
        </div>
      ) : noSandboxes ? (
        <EmptyState
          title="No sandboxes available"
          description="Create a sandbox in Terminal first to store and run flake projects."
          action={
            <Button asChild variant="primary">
              <Link href="/app/terminal">
                <Terminal className="h-4 w-4" />
                Open terminal
              </Link>
            </Button>
          }
        />
      ) : sandboxesQuery.isLoading || projectsQuery.isLoading ? (
        <div className="grid grid-cols-1 lg:grid-cols-[260px_1fr] gap-6">
          <Skeleton className="h-56 w-full" />
          <Skeleton className="h-72 w-full" />
        </div>
      ) : projects.length === 0 ? (
        <EmptyState
          title="No projects in this sandbox yet"
          description="Start from a Nix flake template or clone an existing Git repository."
          action={
            <Button
              variant="primary"
              onClick={() => {
                setNewTemplate(templatesQuery.data?.[0]?.id ?? '');
                setCreateOpen(true);
              }}
            >
              <Plus className="h-4 w-4" />
              New project
            </Button>
          }
        />
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-[248px_1fr] gap-6 items-start">
          <aside className="panel-surface rounded-[14px] border border-border p-3 space-y-2">
            <div className="flex items-center justify-between px-2">
              <span className="text-xs font-medium text-muted tabular-nums">
                {projects.length} {projects.length === 1 ? 'project' : 'projects'}
              </span>
              <Button
                variant="quiet"
                size="icon"
                aria-label="Refresh projects"
                onClick={() =>
                  void queryClient.invalidateQueries({ queryKey: ['projects', effectiveSandbox] })
                }
              >
                <RefreshCw className="h-3.5 w-3.5" strokeWidth={1.5} />
              </Button>
            </div>
            <ul className="space-y-0.5">
              {projects.map((name) => (
                <li key={name}>
                  <button
                    type="button"
                    onClick={() => setSelectedProject(name)}
                    className={`w-full flex items-center gap-2 rounded-[6px] px-2.5 py-2 text-start text-[13px] font-mono cursor-pointer transition-colors ${
                      activeProject === name
                        ? 'bg-raised text-text font-semibold'
                        : 'text-muted hover:text-text hover:bg-raised/50'
                    }`}
                  >
                    <FolderGit2
                      className={`h-4 w-4 shrink-0 ${
                        activeProject === name ? 'text-brand' : 'text-muted'
                      }`}
                      strokeWidth={1.5}
                    />
                    <span className="truncate">{name}</span>
                  </button>
                </li>
              ))}
            </ul>
          </aside>

          {activeProject && (
            <ProjectDetailPanel
              key={`${effectiveSandbox}:${activeProject}`}
              sandbox={effectiveSandbox}
              projectName={activeProject}
              onRenameClick={() => {
                setRenameValue(activeProject);
                setRenameError(null);
                setRenameOpen(true);
              }}
              onDeleteClick={() => setDeleteOpen(true)}
            />
          )}
        </div>
      )}

      {/* Create project dialog */}
      <Dialog.Root open={createOpen} onOpenChange={setCreateOpen}>
        <Dialog.Portal>
          <Dialog.Overlay className="fixed inset-0 z-50 bg-black/55 backdrop-blur-[2px]" />
          <Dialog.Content className="fixed left-1/2 top-1/2 z-50 w-[min(480px,calc(100vw-2rem))] -translate-x-1/2 -translate-y-1/2 rounded-[14px] border border-border bg-surface p-5 shadow-2xl panel-surface outline-none focus:outline-none focus-visible:outline-none">
            <form onSubmit={handleCreate} className="space-y-4">
              <div>
                <Dialog.Title className="font-display text-lg font-bold text-text">
                  New project
                </Dialog.Title>
                <Dialog.Description className="mt-1 text-sm text-muted">
                  Create a flake project in sandbox <code className="font-mono text-text">{effectiveSandbox}</code>.
                </Dialog.Description>
              </div>
              {createError && <ErrorState message={createError} />}
              <div className="space-y-1">
                <label htmlFor="new-project-name" className="text-xs font-medium text-muted">
                  Project name
                </label>
                <Input
                  id="new-project-name"
                  value={newName}
                  onChange={(e) => setNewName(e.target.value)}
                  placeholder="my-nix-app"
                  maxLength={40}
                  className="font-mono text-xs"
                  autoFocus
                />
              </div>
              <div className="space-y-1.5">
                <span className="text-xs font-medium text-muted">Template</span>
                <div className="max-h-52 space-y-1.5 overflow-y-auto">
                  {(templatesQuery.data ?? []).map((tpl) => {
                    const selected = (newTemplate || templatesQuery.data?.[0]?.id) === tpl.id;
                    return (
                      <button
                        key={tpl.id}
                        type="button"
                        onClick={() => setNewTemplate(tpl.id)}
                        className={`w-full rounded-[8px] border px-3 py-2 text-start cursor-pointer transition-colors ${
                          selected
                            ? 'border-brand bg-brand/10'
                            : 'border-border bg-surface hover:bg-raised/60'
                        }`}
                      >
                        <div className="text-sm font-medium text-text">{tpl.title}</div>
                        <div className="text-xs text-muted">{tpl.summary}</div>
                      </button>
                    );
                  })}
                </div>
              </div>
              <div className="flex justify-end gap-2">
                <Button variant="secondary" size="sm" type="button" onClick={() => setCreateOpen(false)}>
                  Cancel
                </Button>
                <Button variant="primary" size="sm" type="submit" disabled={creating}>
                  {creating ? 'Creating...' : 'Create project'}
                </Button>
              </div>
            </form>
          </Dialog.Content>
        </Dialog.Portal>
      </Dialog.Root>

      {/* Import Git dialog */}
      <Dialog.Root open={importOpen} onOpenChange={setImportOpen}>
        <Dialog.Portal>
          <Dialog.Overlay className="fixed inset-0 z-50 bg-black/55 backdrop-blur-[2px]" />
          <Dialog.Content className="fixed left-1/2 top-1/2 z-50 w-[min(460px,calc(100vw-2rem))] -translate-x-1/2 -translate-y-1/2 rounded-[14px] border border-border bg-surface p-5 shadow-2xl panel-surface outline-none focus:outline-none focus-visible:outline-none">
            <form onSubmit={handleImport} className="space-y-4">
              <div>
                <Dialog.Title className="font-display text-lg font-bold text-text">
                  Import Git repository
                </Dialog.Title>
                <Dialog.Description className="mt-1 text-sm text-muted">
                  Clone a repository inside a terminal session in{' '}
                  <code className="font-mono text-text">{effectiveSandbox}</code>.
                </Dialog.Description>
              </div>
              {importError && <ErrorState message={importError} />}
              <div className="space-y-1">
                <label htmlFor="import-project-name" className="text-xs font-medium text-muted">
                  Project name
                </label>
                <Input
                  id="import-project-name"
                  value={importName}
                  onChange={(e) => setImportName(e.target.value)}
                  placeholder="my-repo"
                  maxLength={40}
                  className="font-mono text-xs"
                  autoFocus
                />
              </div>
              <div className="space-y-1">
                <label htmlFor="import-project-url" className="text-xs font-medium text-muted">
                  Repository URL
                </label>
                <Input
                  id="import-project-url"
                  value={importUrl}
                  onChange={(e) => setImportUrl(e.target.value)}
                  placeholder="https://github.com/org/repo.git"
                  maxLength={300}
                  className="font-mono text-xs"
                />
              </div>
              <div className="flex justify-end gap-2">
                <Button variant="secondary" size="sm" type="button" onClick={() => setImportOpen(false)}>
                  Cancel
                </Button>
                <Button variant="primary" size="sm" type="submit" disabled={importing}>
                  {importing ? 'Starting clone...' : 'Clone repository'}
                </Button>
              </div>
            </form>
          </Dialog.Content>
        </Dialog.Portal>
      </Dialog.Root>

      {/* Rename project dialog */}
      <Dialog.Root open={renameOpen} onOpenChange={setRenameOpen}>
        <Dialog.Portal>
          <Dialog.Overlay className="fixed inset-0 z-50 bg-black/55 backdrop-blur-[2px]" />
          <Dialog.Content className="fixed left-1/2 top-1/2 z-50 w-[min(420px,calc(100vw-2rem))] -translate-x-1/2 -translate-y-1/2 rounded-[14px] border border-border bg-surface p-5 shadow-2xl panel-surface outline-none focus:outline-none focus-visible:outline-none">
            <form onSubmit={handleRename} className="space-y-4">
              <Dialog.Title className="font-display text-lg font-bold text-text">
                Rename project
              </Dialog.Title>
              {renameError && <ErrorState message={renameError} />}
              <Input
                value={renameValue}
                onChange={(e) => setRenameValue(e.target.value)}
                aria-label="New project name"
                maxLength={40}
                className="font-mono text-xs"
                autoFocus
              />
              <div className="flex justify-end gap-2">
                <Button variant="secondary" size="sm" type="button" onClick={() => setRenameOpen(false)}>
                  Cancel
                </Button>
                <Button variant="primary" size="sm" type="submit" disabled={renaming}>
                  {renaming ? 'Renaming...' : 'Rename'}
                </Button>
              </div>
            </form>
          </Dialog.Content>
        </Dialog.Portal>
      </Dialog.Root>

      {/* Delete project dialog */}
      <Dialog.Root open={deleteOpen} onOpenChange={setDeleteOpen}>
        <Dialog.Portal>
          <Dialog.Overlay className="fixed inset-0 z-50 bg-black/55 backdrop-blur-[2px]" />
          <Dialog.Content className="fixed left-1/2 top-1/2 z-50 w-[min(420px,calc(100vw-2rem))] -translate-x-1/2 -translate-y-1/2 rounded-[14px] border border-danger/35 bg-surface p-5 shadow-2xl panel-surface outline-none focus:outline-none focus-visible:outline-none">
            <div className="flex items-start gap-3">
              <AlertTriangle className="h-5 w-5 text-danger shrink-0 mt-0.5" />
              <div>
                <Dialog.Title className="font-display text-lg font-bold text-text">
                  Delete project
                </Dialog.Title>
                <Dialog.Description className="mt-1 text-sm text-muted">
                  Delete <code className="font-mono text-text">{activeProject}</code> and all of
                  its files from sandbox <code className="font-mono text-text">{effectiveSandbox}</code>?
                  This cannot be undone.
                </Dialog.Description>
              </div>
            </div>
            <div className="mt-5 flex justify-end gap-2">
              <Button variant="secondary" size="sm" onClick={() => setDeleteOpen(false)}>
                Cancel
              </Button>
              <Button variant="danger" size="sm" disabled={deleting} onClick={() => void handleDelete()}>
                {deleting ? 'Deleting...' : 'Delete project'}
              </Button>
            </div>
          </Dialog.Content>
        </Dialog.Portal>
      </Dialog.Root>
    </div>
  );
}
