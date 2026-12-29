'use client';

import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import Link from 'next/link';
import * as Dialog from '@radix-ui/react-dialog';
import {
  AlertTriangle,
  ArrowUp,
  ChevronRight,
  FileCode2,
  Folder,
  Pencil,
  RefreshCw,
  Save,
  Trash2,
  X,
} from 'lucide-react';
import { api } from '@/lib/api/client';
import { CodeCellEditor } from '@/components/editor/CodeCellEditor';
import { Button, Input, Skeleton, StatusChip } from '@/components/ui/Primitives';
import { useFeedback } from '@/components/providers/Providers';
import {
  WORKSPACE_ROOT,
  getWorkspaceErrorInfo,
  languageFromFilePath,
  parentWorkspacePath,
  parseWorkspaceEntries,
  workspaceBreadcrumbs,
} from '@/lib/workspace/helpers';

type PendingAction =
  | { type: 'open-file'; path: string }
  | { type: 'close-file' }
  | { type: 'browse-dir'; path: string };

interface WorkspaceFilesPanelProps {
  sandbox: string | null;
  onDirtyChange?: (dirty: boolean) => void;
}

export function WorkspaceFilesPanel({
  sandbox,
  onDirtyChange,
}: WorkspaceFilesPanelProps) {
  const { toast } = useFeedback();

  const [dirPath, setDirPath] = useState(WORKSPACE_ROOT);
  const [rawEntries, setRawEntries] = useState<string[]>([]);
  const [listLoading, setListLoading] = useState(false);
  const [listError, setListError] = useState<{
    isForbidden: boolean;
    message: string;
  } | null>(null);
  const [refreshTick, setRefreshTick] = useState(0);

  const [openFilePath, setOpenFilePath] = useState<string | null>(null);
  const [savedContent, setSavedContent] = useState('');
  const [draftContent, setDraftContent] = useState('');
  const [fileLoading, setFileLoading] = useState(false);
  const [fileError, setFileError] = useState<{
    isForbidden: boolean;
    message: string;
  } | null>(null);
  const [saving, setSaving] = useState(false);

  const [pendingAction, setPendingAction] = useState<PendingAction | null>(null);
  const [renameOpen, setRenameOpen] = useState(false);
  const [renameTarget, setRenameTarget] = useState('');
  const [deleteOpen, setDeleteOpen] = useState(false);
  const [fileActionBusy, setFileActionBusy] = useState(false);
  const [dialogError, setDialogError] = useState<string | null>(null);

  const isDirty = openFilePath !== null && draftContent !== savedContent;

  useEffect(() => {
    onDirtyChange?.(isDirty);
  }, [isDirty, onDirtyChange]);

  // Browser refresh / navigation guard for unsaved edits
  useEffect(() => {
    if (!isDirty) return;
    const onBeforeUnload = (e: BeforeUnloadEvent) => {
      e.preventDefault();
      e.returnValue = '';
    };
    window.addEventListener('beforeunload', onBeforeUnload);
    return () => window.removeEventListener('beforeunload', onBeforeUnload);
  }, [isDirty]);

  useEffect(() => {
    if (!sandbox) return;
    let cancelled = false;
    Promise.resolve().then(() => {
      if (cancelled) return;
      setListLoading(true);
      setListError(null);
    });

    api
      .listWorkspaceFiles(sandbox, dirPath)
      .then((names) => {
        if (cancelled) return;
        setRawEntries(names);
        setListError(null);
      })
      .catch((err) => {
        if (cancelled) return;
        setListError(getWorkspaceErrorInfo(err));
      })
      .finally(() => {
        if (!cancelled) setListLoading(false);
      });

    return () => {
      cancelled = true;
    };
  }, [sandbox, dirPath, refreshTick]);

  const loadFile = useCallback(
    async (filePath: string) => {
      if (!sandbox) return;
      setFileLoading(true);
      setFileError(null);
      try {
        const res = await api.readWorkspaceFile(sandbox, filePath);
        setOpenFilePath(res.path || filePath);
        setSavedContent(res.content);
        setDraftContent(res.content);
      } catch (err) {
        setFileError(getWorkspaceErrorInfo(err));
      } finally {
        setFileLoading(false);
      }
    },
    [sandbox],
  );

  const saveCurrentFile = useCallback(async (): Promise<boolean> => {
    if (!sandbox || !openFilePath || saving) return false;
    if (draftContent.length > 1_000_000) {
      const msg = 'Files larger than 1,000,000 characters cannot be saved here.';
      setFileError({ isForbidden: false, message: msg });
      toast({ tone: 'danger', message: msg });
      return false;
    }
    setSaving(true);
    setFileError(null);
    try {
      await api.writeWorkspaceFile({
        sandbox,
        path: openFilePath,
        content: draftContent,
      });
      setSavedContent(draftContent);
      toast({ tone: 'success', message: `Saved ${openFilePath}` });
      setRefreshTick((n) => n + 1);
      return true;
    } catch (err) {
      const info = getWorkspaceErrorInfo(err);
      setFileError(info);
      toast({ tone: 'danger', message: info.message });
      return false;
    } finally {
      setSaving(false);
    }
  }, [draftContent, openFilePath, sandbox, saving, toast]);

  const handleRenameCurrentFile = useCallback(async (e: React.FormEvent) => {
    e.preventDefault();
    if (!sandbox || !openFilePath || fileActionBusy) return;
    const nextPath = renameTarget.trim();
    if (!nextPath || nextPath === openFilePath) {
      setRenameOpen(false);
      return;
    }
    setFileActionBusy(true);
    setDialogError(null);
    try {
      await api.renameWorkspaceFile({ sandbox, path: openFilePath, to: nextPath });
      setOpenFilePath(nextPath);
      setRenameOpen(false);
      setRefreshTick((n) => n + 1);
      toast({ tone: 'success', message: `Renamed to ${nextPath}` });
    } catch (err) {
      const info = getWorkspaceErrorInfo(err);
      setDialogError(info.message);
      toast({ tone: 'danger', message: info.message });
    } finally {
      setFileActionBusy(false);
    }
  }, [fileActionBusy, openFilePath, renameTarget, sandbox, toast]);

  const handleDeleteCurrentFile = useCallback(async () => {
    if (!sandbox || !openFilePath || fileActionBusy) return;
    const target = openFilePath;
    setFileActionBusy(true);
    setDialogError(null);
    try {
      await api.deleteWorkspaceFile(sandbox, target);
      setDeleteOpen(false);
      setOpenFilePath(null);
      setSavedContent('');
      setDraftContent('');
      setRefreshTick((n) => n + 1);
      toast({ tone: 'info', message: `Deleted ${target}` });
    } catch (err) {
      const info = getWorkspaceErrorInfo(err);
      setDialogError(info.message);
      toast({ tone: 'danger', message: info.message });
    } finally {
      setFileActionBusy(false);
    }
  }, [fileActionBusy, openFilePath, sandbox, toast]);

  const executeAction = useCallback(
    async (action: PendingAction) => {
      if (action.type === 'open-file') {
        await loadFile(action.path);
      } else if (action.type === 'close-file') {
        setOpenFilePath(null);
        setSavedContent('');
        setDraftContent('');
        setFileError(null);
      } else if (action.type === 'browse-dir') {
        setDirPath(action.path);
      }
    },
    [loadFile],
  );

  const requestAction = useCallback(
    (action: PendingAction) => {
      if (isDirty) {
        setPendingAction(action);
        return;
      }
      void executeAction(action);
    },
    [executeAction, isDirty],
  );

  // Global Ctrl+S / Cmd+S fallback when focus is inside file panel
  const panelRef = useRef<HTMLElement>(null);
  useEffect(() => {
    if (!openFilePath) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 's') {
        const active = document.activeElement;
        if (panelRef.current && active && panelRef.current.contains(active)) {
          e.preventDefault();
          void saveCurrentFile();
        }
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [openFilePath, saveCurrentFile]);

  const entries = useMemo(
    () => parseWorkspaceEntries(dirPath, rawEntries),
    [dirPath, rawEntries],
  );
  const breadcrumbs = useMemo(() => workspaceBreadcrumbs(dirPath), [dirPath]);

  return (
    <section
      ref={panelRef}
      aria-label="Workspace files"
      className="panel-surface rounded-[14px] border border-border p-4 space-y-3"
    >
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-2 min-w-0">
          <Folder className="h-4 w-4 text-brand shrink-0" />
          <h2 className="font-display text-sm font-bold text-text truncate">Files</h2>
          {sandbox && (
            <span className="font-mono text-xs text-muted truncate">({sandbox})</span>
          )}
        </div>
        <div className="flex items-center gap-1">
          {sandbox && dirPath !== WORKSPACE_ROOT && (
            <Button
              variant="quiet"
              size="icon"
              aria-label="Parent folder"
              title="Parent folder"
              onClick={() =>
                requestAction({ type: 'browse-dir', path: parentWorkspacePath(dirPath) })
              }
            >
              <ArrowUp className="h-3.5 w-3.5" />
            </Button>
          )}
          <Button
            variant="quiet"
            size="icon"
            aria-label="Refresh files"
            title="Refresh files"
            disabled={!sandbox || listLoading}
            onClick={() => setRefreshTick((n) => n + 1)}
          >
            <RefreshCw className={`h-3.5 w-3.5 ${listLoading ? 'animate-spin' : ''}`} />
          </Button>
        </div>
      </div>

      {!sandbox ? (
        <p className="rounded-[8px] border border-border bg-bg/60 px-3 py-4 text-xs text-muted text-center">
          Select or create a sandbox to browse <code className="font-mono">/root</code>.
        </p>
      ) : (
        <>
          {/* Breadcrumbs */}
          <nav aria-label="Workspace path" className="flex flex-wrap items-center gap-1 text-xs font-mono">
            {breadcrumbs.map((crumb, idx) => (
              <React.Fragment key={crumb.path}>
                {idx > 0 && <ChevronRight className="h-3 w-3 text-muted shrink-0" />}
                <button
                  type="button"
                  onClick={() => requestAction({ type: 'browse-dir', path: crumb.path })}
                  className={`rounded px-1.5 py-0.5 cursor-pointer transition-colors ${
                    crumb.path === dirPath
                      ? 'bg-raised text-text font-semibold'
                      : 'text-muted hover:text-text'
                  }`}
                >
                  /{crumb.label}
                </button>
              </React.Fragment>
            ))}
          </nav>

          {/* Directory listing */}
          {listLoading ? (
            <div className="space-y-1.5" aria-busy="true">
              <Skeleton className="h-7 w-full" />
              <Skeleton className="h-7 w-full" />
              <Skeleton className="h-7 w-4/5" />
            </div>
          ) : listError ? (
            <div
              role="alert"
              className="rounded-[8px] border border-danger/30 bg-danger/[0.06] p-3 text-xs space-y-2"
            >
              <p className="text-danger">{listError.message}</p>
              {listError.isForbidden ? (
                <Button asChild variant="primary" size="sm">
                  <Link href="/sign-in?next=%2Fapp%2Fterminal">Sign in</Link>
                </Button>
              ) : (
                <Button
                  variant="secondary"
                  size="sm"
                  onClick={() => setRefreshTick((n) => n + 1)}
                >
                  Retry
                </Button>
              )}
            </div>
          ) : entries.length === 0 ? (
            <p className="rounded-[8px] border border-border bg-bg/60 px-3 py-4 text-xs text-muted text-center">
              This directory is empty.
            </p>
          ) : (
            <ul className="max-h-52 overflow-y-auto divide-y divide-border rounded-[8px] border border-border bg-bg/40">
              {entries.map((entry) => {
                const activeFile = !entry.isDir && openFilePath === entry.fullPath;
                return (
                  <li key={entry.raw}>
                    <button
                      type="button"
                      onClick={() => {
                        if (entry.isDir) {
                          requestAction({ type: 'browse-dir', path: entry.fullPath });
                        } else {
                          requestAction({ type: 'open-file', path: entry.fullPath });
                        }
                      }}
                      className={`w-full flex items-center gap-2 px-3 py-1.5 text-start font-mono text-xs cursor-pointer transition-colors ${
                        activeFile
                          ? 'bg-raised text-brand font-semibold'
                          : 'text-text hover:bg-raised/60'
                      }`}
                    >
                      {entry.isDir ? (
                        <Folder className="h-3.5 w-3.5 text-brand shrink-0" />
                      ) : (
                        <FileCode2 className="h-3.5 w-3.5 text-link shrink-0" />
                      )}
                      <span className="truncate">{entry.raw}</span>
                    </button>
                  </li>
                );
              })}
            </ul>
          )}

          {/* Open file editor */}
          {(fileLoading || fileError || openFilePath) && (
            <div className="space-y-2 border-t border-border pt-3">
              {fileLoading ? (
                <Skeleton className="h-44 w-full" />
              ) : (
                <>
                  {openFilePath && (
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div className="flex items-center gap-2 min-w-0">
                        <span
                          className="font-mono text-xs font-medium text-text truncate"
                          title={openFilePath}
                        >
                          {openFilePath}
                        </span>
                        {isDirty && (
                          <StatusChip tone="warning">Unsaved</StatusChip>
                        )}
                      </div>
                      <div className="flex items-center gap-1.5">
                        <Button
                          variant={isDirty ? 'primary' : 'secondary'}
                          size="sm"
                          disabled={saving || !isDirty}
                          onClick={() => void saveCurrentFile()}
                          title="Save file (Ctrl+S)"
                        >
                          <Save className="h-3.5 w-3.5" />
                          {saving ? 'Saving...' : 'Save'}
                        </Button>
                        <Button
                          variant="quiet"
                          size="icon"
                          aria-label="Rename file"
                          title="Rename file"
                          disabled={saving || fileActionBusy}
                          onClick={() => {
                            setRenameTarget(openFilePath);
                            setDialogError(null);
                            setRenameOpen(true);
                          }}
                        >
                          <Pencil className="h-3.5 w-3.5" />
                        </Button>
                        <Button
                          variant="quiet"
                          size="icon"
                          aria-label="Delete file"
                          title="Delete file"
                          disabled={saving || fileActionBusy}
                          className="hover:text-danger"
                          onClick={() => {
                            setDialogError(null);
                            setDeleteOpen(true);
                          }}
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </Button>
                        <Button
                          variant="quiet"
                          size="icon"
                          aria-label="Close file"
                          title="Close file"
                          onClick={() => requestAction({ type: 'close-file' })}
                        >
                          <X className="h-3.5 w-3.5" />
                        </Button>
                      </div>
                    </div>
                  )}

                  {fileError && (
                    <div
                      role="alert"
                      className="rounded-[8px] border border-danger/30 bg-danger/[0.06] p-2.5 text-xs space-y-2"
                    >
                      <p className="text-danger">{fileError.message}</p>
                      {fileError.isForbidden && (
                        <Button asChild variant="primary" size="sm">
                          <Link href="/sign-in?next=%2Fapp%2Fterminal">Sign in</Link>
                        </Button>
                      )}
                    </div>
                  )}

                  {openFilePath && (
                    <div className="rounded-[8px] border border-border overflow-hidden max-h-[340px] overflow-y-auto">
                      <CodeCellEditor
                        value={draftContent}
                        language={languageFromFilePath(openFilePath)}
                        onChange={setDraftContent}
                        onSave={() => void saveCurrentFile()}
                        ariaLabel={`Edit ${openFilePath}`}
                      />
                    </div>
                  )}

                  {openFilePath && (
                    <p className="text-[11px] text-muted">
                      Press <kbd className="rounded border border-border px-1 font-mono">Ctrl+S</kbd>{' '}
                      or <kbd className="rounded border border-border px-1 font-mono">⌘S</kbd> to save.
                    </p>
                  )}
                </>
              )}
            </div>
          )}
        </>
      )}

      {/* Unsaved changes confirmation dialog */}
      <Dialog.Root
        open={Boolean(pendingAction)}
        onOpenChange={(open) => {
          if (!open && !saving) setPendingAction(null);
        }}
      >
        <Dialog.Portal>
          <Dialog.Overlay className="fixed inset-0 z-50 bg-black/60 backdrop-blur-[2px]" />
          <Dialog.Content className="panel-surface fixed left-1/2 top-1/2 z-50 w-[min(430px,calc(100vw-2rem))] -translate-x-1/2 -translate-y-1/2 rounded-[14px] border border-border bg-surface p-5 shadow-2xl outline-none focus:outline-none focus-visible:outline-none">
            <div className="flex items-start gap-3">
              <AlertTriangle className="h-5 w-5 text-warning shrink-0 mt-0.5" />
              <div>
                <Dialog.Title className="font-display text-lg font-bold text-text">
                  Unsaved changes
                </Dialog.Title>
                <Dialog.Description className="mt-1 text-sm text-muted">
                  You have unsaved edits in{' '}
                  <code className="font-mono text-text">{openFilePath}</code>. Save them before
                  leaving this file?
                </Dialog.Description>
              </div>
            </div>

            <div className="mt-5 flex flex-wrap justify-end gap-2">
              <Button
                variant="secondary"
                size="sm"
                disabled={saving}
                onClick={() => setPendingAction(null)}
              >
                Cancel
              </Button>
              <Button
                variant="danger"
                size="sm"
                disabled={saving}
                onClick={() => {
                  const action = pendingAction;
                  setPendingAction(null);
                  if (action) void executeAction(action);
                }}
              >
                Discard changes
              </Button>
              <Button
                variant="primary"
                size="sm"
                disabled={saving}
                onClick={async () => {
                  const action = pendingAction;
                  const ok = await saveCurrentFile();
                  if (ok && action) {
                    setPendingAction(null);
                    await executeAction(action);
                  }
                }}
              >
                {saving ? 'Saving...' : 'Save and continue'}
              </Button>
            </div>
          </Dialog.Content>
        </Dialog.Portal>
      </Dialog.Root>

      {/* Rename file dialog */}
      <Dialog.Root
        open={renameOpen}
        onOpenChange={(open) => {
          if (!open && !fileActionBusy) setRenameOpen(false);
        }}
      >
        <Dialog.Portal>
          <Dialog.Overlay className="fixed inset-0 z-50 bg-black/60 backdrop-blur-[2px]" />
          <Dialog.Content className="panel-surface fixed left-1/2 top-1/2 z-50 w-[min(430px,calc(100vw-2rem))] -translate-x-1/2 -translate-y-1/2 rounded-[14px] border border-border bg-surface p-5 shadow-2xl outline-none focus:outline-none focus-visible:outline-none">
            <form onSubmit={handleRenameCurrentFile} className="space-y-4">
              <div>
                <Dialog.Title className="font-display text-lg font-bold text-text">
                  Rename file
                </Dialog.Title>
                <Dialog.Description className="mt-1 text-sm text-muted">
                  Enter the new path for{' '}
                  <code className="font-mono text-text">{openFilePath}</code>.
                </Dialog.Description>
              </div>
              {dialogError && (
                <p
                  role="alert"
                  className="rounded-[8px] border border-danger/40 bg-danger/10 px-3 py-2 text-xs text-danger"
                >
                  {dialogError}
                </p>
              )}
              <Input
                value={renameTarget}
                onChange={(e) => setRenameTarget(e.target.value)}
                aria-label="New file path"
                className="font-mono text-xs"
                autoFocus
              />
              <div className="flex justify-end gap-2">
                <Button
                  variant="secondary"
                  size="sm"
                  type="button"
                  disabled={fileActionBusy}
                  onClick={() => setRenameOpen(false)}
                >
                  Cancel
                </Button>
                <Button
                  variant="primary"
                  size="sm"
                  type="submit"
                  disabled={fileActionBusy || !renameTarget.trim()}
                >
                  {fileActionBusy ? 'Renaming...' : 'Rename'}
                </Button>
              </div>
            </form>
          </Dialog.Content>
        </Dialog.Portal>
      </Dialog.Root>

      {/* Delete file dialog */}
      <Dialog.Root
        open={deleteOpen}
        onOpenChange={(open) => {
          if (!open && !fileActionBusy) setDeleteOpen(false);
        }}
      >
        <Dialog.Portal>
          <Dialog.Overlay className="fixed inset-0 z-50 bg-black/60 backdrop-blur-[2px]" />
          <Dialog.Content className="panel-surface fixed left-1/2 top-1/2 z-50 w-[min(430px,calc(100vw-2rem))] -translate-x-1/2 -translate-y-1/2 rounded-[14px] border border-danger/35 bg-surface p-5 shadow-2xl outline-none focus:outline-none focus-visible:outline-none">
            <div className="flex items-start gap-3">
              <AlertTriangle className="h-5 w-5 text-danger shrink-0 mt-0.5" />
              <div>
                <Dialog.Title className="font-display text-lg font-bold text-text">
                  Delete file
                </Dialog.Title>
                <Dialog.Description className="mt-1 text-sm text-muted">
                  Remove <code className="font-mono text-text">{openFilePath}</code>{' '}
                  from sandbox <code className="font-mono text-text">{sandbox}</code>?
                  This cannot be undone.
                </Dialog.Description>
              </div>
            </div>
            {dialogError && (
              <p
                role="alert"
                className="mt-3 rounded-[8px] border border-danger/40 bg-danger/10 px-3 py-2 text-xs text-danger"
              >
                {dialogError}
              </p>
            )}
            <div className="mt-5 flex justify-end gap-2">
              <Button
                variant="secondary"
                size="sm"
                disabled={fileActionBusy}
                onClick={() => setDeleteOpen(false)}
              >
                Cancel
              </Button>
              <Button
                variant="danger"
                size="sm"
                disabled={fileActionBusy}
                onClick={() => void handleDeleteCurrentFile()}
              >
                {fileActionBusy ? 'Deleting...' : 'Delete file'}
              </Button>
            </div>
          </Dialog.Content>
        </Dialog.Portal>
      </Dialog.Root>
    </section>
  );
}
