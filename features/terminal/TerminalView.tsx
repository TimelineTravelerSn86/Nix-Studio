'use client';

import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useSearchParams } from 'next/navigation';
import Link from 'next/link';
import * as Dialog from '@radix-ui/react-dialog';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import {
  AlertTriangle,
  Cpu,
  Plus,
  RefreshCw,
  SlidersHorizontal,
  Terminal as TerminalIcon,
  Trash2,
  X,
} from 'lucide-react';
import '@xterm/xterm/css/xterm.css';
import { api } from '@/lib/api/client';
import { LIMITS } from '@/content/site';
import type { SandboxSize, WorkspaceSessionOut } from '@/lib/api/types';
import {
  Button,
  ErrorState,
  Skeleton,
  StatusChip,
} from '@/components/ui/Primitives';
import { useFeedback } from '@/components/providers/Providers';
import {
  getWorkspaceErrorInfo,
  resolveWorkspaceWsUrl,
} from '@/lib/workspace/helpers';
import { SandboxDeleteDialog, SandboxUpsertDialog } from './SandboxDialogs';
import { WorkspaceMonitor } from './WorkspaceMonitor';
import { WorkspaceFilesPanel } from './WorkspaceFilesPanel';

type WsStatus = 'Starting your workspace' | 'Connected' | 'Disconnected';

export function TerminalView() {
  const queryClient = useQueryClient();
  const { toast } = useFeedback();

  const hostRef = useRef<HTMLDivElement>(null);
  const autoOpenedRef = useRef(false);

  const [selectedSandbox, setSelectedSandbox] = useState<string>('');
  // a notebook opens its pinned terminal by linking to ?session=<id>
  const searchParams = useSearchParams();
  const [activeSessionId, setActiveSessionId] = useState<string | null>(() =>
    searchParams.get('session'),
  );
  const [attempt, setAttempt] = useState(0);
  const [conn, setConn] = useState<{
    key: string;
    status: WsStatus;
    error: string;
    isForbidden: boolean;
  }>({
    key: '',
    status: 'Starting your workspace',
    error: '',
    isForbidden: false,
  });

  const [sandboxDialog, setSandboxDialog] = useState<{
    open: boolean;
    mode: 'create' | 'resize';
    initialSandbox: string;
  }>({ open: false, mode: 'create', initialSandbox: '' });
  const [deleteTarget, setDeleteTarget] = useState<string | null>(null);
  const [creatingSession, setCreatingSession] = useState(false);
  const [filesDirty, setFilesDirty] = useState(false);
  const [pendingSandboxSwitch, setPendingSandboxSwitch] = useState<string | null>(null);

  const sandboxesQuery = useQuery({
    queryKey: ['workspace', 'sandboxes'],
    queryFn: api.listSandboxes,
    retry: false,
  });

  const sessionsQuery = useQuery({
    queryKey: ['workspace', 'sessions'],
    queryFn: api.listWorkspaceSessions,
    retry: false,
  });

  const sandboxes = useMemo(
    () => sandboxesQuery.data ?? [],
    [sandboxesQuery.data],
  );
  const sessions = useMemo(
    () => sessionsQuery.data ?? [],
    [sessionsQuery.data],
  );

  const activeSession: WorkspaceSessionOut | null = useMemo(() => {
    if (sessions.length === 0) return null;
    if (activeSessionId) {
      return sessions.find((s) => s.id === activeSessionId) ?? sessions[0];
    }
    return sessions[0];
  }, [activeSessionId, sessions]);

  const effectiveSandbox = useMemo(() => {
    if (selectedSandbox && sandboxes.includes(selectedSandbox)) {
      return selectedSandbox;
    }
    if (activeSession && sandboxes.includes(activeSession.sandbox)) {
      return activeSession.sandbox;
    }
    return sandboxes[0] ?? '';
  }, [activeSession, sandboxes, selectedSandbox]);

  const authErrorInfo = useMemo(() => {
    const err = sandboxesQuery.error ?? sessionsQuery.error;
    if (!err) return null;
    return getWorkspaceErrorInfo(err);
  }, [sandboxesQuery.error, sessionsQuery.error]);

  const refreshWorkspace = useCallback(async () => {
    await Promise.all([
      queryClient.invalidateQueries({ queryKey: ['workspace', 'sandboxes'] }),
      queryClient.invalidateQueries({ queryKey: ['workspace', 'sessions'] }),
    ]);
  }, [queryClient]);

  const handleOpenSession = useCallback(
    async (sandboxName: string) => {
      if (!sandboxName || creatingSession) return;
      setCreatingSession(true);
      try {
        const created = await api.createWorkspaceSession(sandboxName);
        await queryClient.invalidateQueries({ queryKey: ['workspace', 'sessions'] });
        setSelectedSandbox(created.sandbox);
        setActiveSessionId(created.id);
      } catch (err) {
        toast({ tone: 'danger', message: getWorkspaceErrorInfo(err).message });
      } finally {
        setCreatingSession(false);
      }
    },
    [creatingSession, queryClient, toast],
  );

  // Open an initial session automatically once when the user has a sandbox and no open sessions
  useEffect(() => {
    if (
      autoOpenedRef.current ||
      sandboxesQuery.isLoading ||
      sessionsQuery.isLoading ||
      authErrorInfo
    ) {
      return;
    }
    if (sessions.length === 0 && effectiveSandbox) {
      autoOpenedRef.current = true;
      void api
        .createWorkspaceSession(effectiveSandbox)
        .then((created) => {
          queryClient.setQueryData<WorkspaceSessionOut[]>(
            ['workspace', 'sessions'],
            [created],
          );
          setActiveSessionId(created.id);
        })
        .catch(() => {
          // Leave manual "Open session" button available on failure
        });
    }
  }, [
    authErrorInfo,
    effectiveSandbox,
    queryClient,
    sandboxesQuery.isLoading,
    sessions.length,
    sessionsQuery.isLoading,
  ]);

  const handleCloseSession = useCallback(
    async (sessionId: string) => {
      try {
        await api.deleteWorkspaceSession(sessionId);
      } catch (err) {
        toast({ tone: 'danger', message: getWorkspaceErrorInfo(err).message });
      }
      await queryClient.invalidateQueries({ queryKey: ['workspace', 'sessions'] });
      if (activeSession?.id === sessionId) {
        const remaining = sessions.filter((s) => s.id !== sessionId);
        setActiveSessionId(remaining[0]?.id ?? null);
      }
    },
    [activeSession, queryClient, sessions, toast],
  );

  const handleUpsertSandbox = useCallback(
    async (sandbox: string, size: SandboxSize) => {
      await api.upsertSandbox({ sandbox, size });
      await refreshWorkspace();
      setSelectedSandbox(sandbox);
      toast({
        tone: 'success',
        message:
          sandboxDialog.mode === 'resize'
            ? `Resized sandbox "${sandbox}" (${size}).`
            : `Created sandbox "${sandbox}" (${size}).`,
      });
    },
    [refreshWorkspace, sandboxDialog.mode, toast],
  );

  const handleDeleteSandbox = useCallback(
    async (sandbox: string) => {
      await api.deleteSandbox(sandbox);
      await refreshWorkspace();
      if (effectiveSandbox === sandbox) {
        setSelectedSandbox('');
      }
      if (activeSession?.sandbox === sandbox) {
        setActiveSessionId(null);
      }
      toast({ tone: 'info', message: `Deleted sandbox "${sandbox}".` });
    },
    [activeSession, effectiveSandbox, refreshWorkspace, toast],
  );

  const connectionKey = activeSession ? `${activeSession.id}:${attempt}` : '';

  // Connect xterm to WebSocket for the active session, fetching a fresh single-use ticket each time
  useEffect(() => {
    if (!activeSession || !connectionKey) return;
    const sessionId = activeSession.id;
    let closed = false;
    let cleanup = () => {};

    (async () => {
      const [{ Terminal }, { FitAddon }] = await Promise.all([
        import('@xterm/xterm'),
        import('@xterm/addon-fit'),
      ]);

      const { ticket } = await api.createWorkspaceTicket();
      if (closed || !hostRef.current) return;

      const styles = getComputedStyle(document.documentElement);
      const background = styles.getPropertyValue('--term-bg').trim();
      const foreground = styles.getPropertyValue('--term-text').trim();
      const cursor = styles.getPropertyValue('--term-brand').trim();

      const term = new Terminal({
        cursorBlink: true,
        fontSize: 14,
        fontFamily: '"JetBrains Mono", ui-monospace, monospace',
        theme: {
          background: background || undefined,
          foreground: foreground || undefined,
          cursor: cursor || undefined,
        },
      });
      const fit = new FitAddon();
      term.loadAddon(fit);
      hostRef.current.innerHTML = '';
      term.open(hostRef.current);

      const wsUrl = resolveWorkspaceWsUrl(
        process.env.NEXT_PUBLIC_WORKSPACE_WS_URL,
        location.protocol,
        location.host,
      );
      const ws = new WebSocket(wsUrl);
      ws.binaryType = 'arraybuffer';

      const send = (message: object) => {
        if (ws.readyState === WebSocket.OPEN) {
          ws.send(JSON.stringify(message));
        }
      };

      const resize = () => {
        try {
          fit.fit();
          send({ type: 'resize', rows: term.rows, cols: term.cols });
        } catch {
          // Ignore fit measurements during teardown
        }
      };

      ws.onopen = () => {
        send({ ticket, session: sessionId });
        resize();
        term.focus();
        setConn({
          key: connectionKey,
          status: 'Connected',
          error: '',
          isForbidden: false,
        });
      };

      ws.onmessage = async (event) => {
        if (closed) return;
        setConn({
          key: connectionKey,
          status: 'Connected',
          error: '',
          isForbidden: false,
        });
        if (event.data instanceof ArrayBuffer) {
          term.write(new Uint8Array(event.data));
        } else if (event.data instanceof Blob) {
          const buf = await event.data.arrayBuffer();
          term.write(new Uint8Array(buf));
        } else if (typeof event.data === 'string') {
          term.write(event.data);
        }
      };

      ws.onerror = () => {
        if (closed) return;
        setConn({
          key: connectionKey,
          status: 'Disconnected',
          error: 'Could not reach the terminal WebSocket.',
          isForbidden: false,
        });
      };

      ws.onclose = () => {
        if (closed) return;
        setConn((prev) => ({
          key: connectionKey,
          status: 'Disconnected',
          error: prev.key === connectionKey ? prev.error : '',
          isForbidden: prev.key === connectionKey ? prev.isForbidden : false,
        }));
      };

      term.onData((data) => send({ type: 'input', data }));

      const observer = new ResizeObserver(resize);
      observer.observe(hostRef.current);

      // Closing the socket only detaches; sessions remain active on the server until explicitly deleted
      cleanup = () => {
        observer.disconnect();
        ws.onclose = null;
        ws.onerror = null;
        ws.close();
        term.dispose();
      };
    })().catch((err: unknown) => {
      if (closed) return;
      const info = getWorkspaceErrorInfo(err);
      setConn({
        key: connectionKey,
        status: 'Disconnected',
        error: info.message,
        isForbidden: info.isForbidden,
      });
    });

    return () => {
      closed = true;
      cleanup();
    };
  }, [activeSession, connectionKey]);

  const effectiveStatus: WsStatus =
    conn.key === connectionKey ? conn.status : 'Starting your workspace';
  const effectiveError = conn.key === connectionKey ? conn.error : '';
  const effectiveForbidden = conn.key === connectionKey ? conn.isForbidden : false;

  const isLoading = sandboxesQuery.isLoading || sessionsQuery.isLoading;

  return (
    <div className="mx-auto max-w-[1440px] px-4 py-6 space-y-4">
      {/* Page header & sandbox/session controls */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="space-y-1.5">
          <div className="text-[11px] font-mono uppercase tracking-[0.14em] text-muted">
            Workspace
          </div>
          <div className="flex flex-wrap items-center gap-2.5">
            <h1 className="font-display text-3xl font-bold tracking-[-0.03em] text-text leading-[1.1]">
              Terminal
            </h1>
            <StatusChip tone="success" icon={<Cpu className="h-3 w-3" strokeWidth={1.5} />}>
              Real Nix
            </StatusChip>
            {activeSession && (
              <StatusChip
                tone={
                  effectiveStatus === 'Connected'
                    ? 'success'
                    : effectiveStatus === 'Disconnected'
                      ? 'danger'
                      : 'warning'
                }
                icon={
                  effectiveStatus === 'Connected' ? (
                    <span className="h-1.5 w-1.5 rounded-full bg-success nix-status-dot" aria-hidden="true" />
                  ) : undefined
                }
              >
                <span role="status">{effectiveStatus}</span>
              </StatusChip>
            )}
          </div>
          <p className="text-sm text-muted">
            Interactive NixOS sandbox shells with live resource stats and{' '}
            <code className="font-mono text-xs">/root</code> file editing.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="flex items-center gap-1.5">
            <label htmlFor="workspace-sandbox-select" className="sr-only">
              Sandbox
            </label>
            <select
              id="workspace-sandbox-select"
              aria-label="Sandbox"
              value={effectiveSandbox}
              disabled={isLoading || sandboxes.length === 0}
              onChange={(e) => {
                const next = e.target.value;
                if (filesDirty && next !== effectiveSandbox) {
                  setPendingSandboxSwitch(next);
                  return;
                }
                setSelectedSandbox(next);
              }}
              className="h-8 rounded-[6px] border border-border bg-surface px-2.5 text-xs font-mono text-text transition-colors hover:border-border-strong focus:outline-none focus-visible:border-border-strong disabled:opacity-50"
            >
              {sandboxes.length === 0 ? (
                <option value="">No sandboxes</option>
              ) : (
                sandboxes.map((sb) => (
                  <option key={sb} value={sb}>
                    {sb}
                  </option>
                ))
              )}
            </select>

            <Button
              variant="secondary"
              size="sm"
              disabled={sandboxes.length >= LIMITS.maxSandboxes || Boolean(authErrorInfo?.isForbidden)}
              onClick={() =>
                setSandboxDialog({ open: true, mode: 'create', initialSandbox: '' })
              }
              title={
                sandboxes.length >= LIMITS.maxSandboxes
                  ? `Maximum of ${LIMITS.maxSandboxes} sandboxes reached.`
                  : 'Create a new Nix sandbox'
              }
            >
              <Plus className="h-3.5 w-3.5" />
              New sandbox ({sandboxes.length}/{LIMITS.maxSandboxes})
            </Button>

            {effectiveSandbox && (
              <>
                <Button
                  variant="secondary"
                  size="sm"
                  onClick={() =>
                    setSandboxDialog({
                      open: true,
                      mode: 'resize',
                      initialSandbox: effectiveSandbox,
                    })
                  }
                  title={`Resize sandbox ${effectiveSandbox}`}
                >
                  <SlidersHorizontal className="h-3.5 w-3.5" />
                  Resize
                </Button>
                <Button
                  variant="danger"
                  size="icon"
                  aria-label={`Delete sandbox ${effectiveSandbox}`}
                  title={`Delete sandbox ${effectiveSandbox}`}
                  onClick={() => setDeleteTarget(effectiveSandbox)}
                >
                  <Trash2 className="h-3.5 w-3.5" />
                </Button>
              </>
            )}
          </div>

          <Button
            variant="primary"
            size="sm"
            disabled={
              !effectiveSandbox ||
              creatingSession ||
              sessions.length >= LIMITS.maxTerminalSessions
            }
            onClick={() => void handleOpenSession(effectiveSandbox)}
            title={
              sessions.length >= LIMITS.maxTerminalSessions
                ? `Maximum of ${LIMITS.maxTerminalSessions} open sessions reached.`
                : 'Open a new terminal session in the selected sandbox'
            }
          >
            <Plus className="h-4 w-4" />
            {creatingSession ? 'Opening...' : 'New session'}
          </Button>
        </div>
      </div>

      {/* Forbidden / API error state */}
      {authErrorInfo && (
        <ErrorState
          title={authErrorInfo.isForbidden ? 'Sign in required' : 'Workspace unavailable'}
          message={authErrorInfo.message}
          onRetry={authErrorInfo.isForbidden ? undefined : () => void refreshWorkspace()}
          action={
            authErrorInfo.isForbidden ? (
              <Button asChild variant="primary" size="sm">
                <Link href="/sign-in?next=%2Fapp%2Fterminal">Sign in</Link>
              </Button>
            ) : undefined
          }
        />
      )}

      {effectiveError && !authErrorInfo && (
        <ErrorState
          title={effectiveForbidden ? 'Sign in required' : 'Terminal connection error'}
          message={effectiveError}
          action={
            effectiveForbidden ? (
              <Button asChild variant="primary" size="sm">
                <Link href="/sign-in?next=%2Fapp%2Fterminal">Sign in</Link>
              </Button>
            ) : activeSession ? (
              <Button
                variant="primary"
                size="sm"
                onClick={() => setAttempt((n) => n + 1)}
              >
                <RefreshCw className="h-3.5 w-3.5" />
                Reconnect
              </Button>
            ) : undefined
          }
        />
      )}

      {/* Main terminal + side monitor/files grid */}
      <div className="grid grid-cols-1 lg:grid-cols-[minmax(0,1fr)_380px] gap-4 items-start">
        <section
          aria-label="Workspace terminal"
          className="rounded-[12px] border border-term-border bg-term-bg text-term-text overflow-hidden flex flex-col min-h-[480px] h-[calc(100dvh-230px)] max-h-[780px]"
        >
          {/* Session tab strip (reused design from previous TerminalView) */}
          <div className="flex items-center justify-between gap-2 border-b border-term-border bg-term-surface px-2 py-1.5 overflow-x-auto">
            <div role="tablist" aria-label="Terminal sessions" className="flex items-center gap-1">
              {sessions.map((session, index) => {
                const selected = activeSession?.id === session.id;
                const label = `${session.sandbox} #${index + 1}`;
                return (
                  <div
                    key={session.id}
                    className={`flex items-center gap-1.5 rounded-[6px] px-2.5 py-1 text-xs font-mono transition-colors ${
                      selected
                        ? 'bg-term-bg text-term-brand border border-term-border'
                        : 'text-term-muted hover:text-term-text border border-transparent'
                    }`}
                  >
                    <button
                      type="button"
                      role="tab"
                      aria-selected={selected}
                      onClick={() => {
                        setActiveSessionId(session.id);
                        setSelectedSandbox(session.sandbox);
                      }}
                      className="inline-flex items-center gap-1.5 whitespace-nowrap cursor-pointer"
                    >
                      <TerminalIcon className="h-3 w-3 shrink-0" />
                      <span>{label}</span>
                    </button>
                    <button
                      type="button"
                      aria-label={`Close session ${label}`}
                      onClick={() => void handleCloseSession(session.id)}
                      className="rounded p-0.5 text-term-muted hover:text-term-danger cursor-pointer"
                    >
                      <X className="h-3 w-3" />
                    </button>
                  </div>
                );
              })}
              {sessions.length === 0 && (
                <span className="px-2 py-1 text-xs text-term-muted">No open sessions</span>
              )}
            </div>

            <div className="flex items-center gap-2 shrink-0 px-2">
              {activeSession && effectiveStatus === 'Disconnected' && (
                <Button
                  variant="secondary"
                  size="sm"
                  onClick={() => setAttempt((n) => n + 1)}
                >
                  <RefreshCw className="h-3 w-3" />
                  Reconnect
                </Button>
              )}
              <span className="text-[11px] font-mono text-term-muted tabular-nums">
                {sessions.length}/{LIMITS.maxTerminalSessions}
              </span>
            </div>
          </div>

          {/* Terminal viewport or loading/empty state */}
          {isLoading ? (
            <div className="flex-1 p-4 space-y-2" aria-busy="true">
              <Skeleton className="h-5 w-48" />
              <Skeleton className="h-4 w-72" />
              <Skeleton className="h-4 w-56" />
            </div>
          ) : !activeSession ? (
            <div className="flex-1 flex items-center justify-center p-6">
              {sandboxes.length === 0 ? (
                <div className="max-w-md rounded-[14px] border border-term-border bg-term-surface px-6 py-10 text-center space-y-4">
                  <h2 className="font-display text-lg font-bold text-term-text">
                    No sandboxes yet
                  </h2>
                  <p className="text-sm text-term-muted">
                    Create your first Nix sandbox (up to 3) to start a live terminal session and
                    edit files under <code className="font-mono">/root</code>.
                  </p>
                  <div className="pt-1 flex justify-center">
                    {!authErrorInfo?.isForbidden ? (
                      <Button
                        variant="primary"
                        size="sm"
                        onClick={() =>
                          setSandboxDialog({ open: true, mode: 'create', initialSandbox: '' })
                        }
                      >
                        <Plus className="h-4 w-4" />
                        New sandbox
                      </Button>
                    ) : (
                      <Button asChild variant="primary" size="sm">
                        <Link href="/sign-in?next=%2Fapp%2Fterminal">Sign in</Link>
                      </Button>
                    )}
                  </div>
                </div>
              ) : (
                <div className="max-w-md rounded-[14px] border border-term-border bg-term-surface px-6 py-10 text-center space-y-4">
                  <h2 className="font-display text-lg font-bold text-term-text">
                    No active terminal session
                  </h2>
                  <p className="text-sm text-term-muted">
                    Open a terminal tab connected to sandbox{' '}
                    <code className="font-mono text-term-text">{effectiveSandbox}</code>.
                  </p>
                  <div className="pt-1 flex justify-center">
                    <Button
                      variant="primary"
                      size="sm"
                      disabled={creatingSession}
                      onClick={() => void handleOpenSession(effectiveSandbox)}
                    >
                      <Plus className="h-4 w-4" />
                      {creatingSession ? 'Opening...' : 'Open session'}
                    </Button>
                  </div>
                </div>
              )}
            </div>
          ) : (
            <div
              ref={hostRef}
              dir="ltr"
              data-testid="xterm-host"
              className="min-h-0 flex-1 overflow-hidden bg-term-bg p-2"
            />
          )}
        </section>

        {/* Side monitor & files column */}
        <aside className="space-y-4">
          <WorkspaceMonitor selectedSandbox={effectiveSandbox} />
          <WorkspaceFilesPanel
            key={effectiveSandbox || 'none'}
            sandbox={effectiveSandbox || null}
            onDirtyChange={setFilesDirty}
          />
        </aside>
      </div>

      {/* Confirm switching sandbox when file editor has unsaved edits */}
      <Dialog.Root
        open={Boolean(pendingSandboxSwitch)}
        onOpenChange={(open) => {
          if (!open) setPendingSandboxSwitch(null);
        }}
      >
        <Dialog.Portal>
          <Dialog.Overlay className="fixed inset-0 z-50 bg-black/60 backdrop-blur-[2px]" />
          <Dialog.Content className="panel-surface fixed left-1/2 top-1/2 z-50 w-[min(420px,calc(100vw-2rem))] -translate-x-1/2 -translate-y-1/2 rounded-[14px] border border-border bg-surface p-5 shadow-2xl outline-none focus:outline-none focus-visible:outline-none">
            <div className="flex items-start gap-3">
              <AlertTriangle className="h-5 w-5 text-warning shrink-0 mt-0.5" />
              <div>
                <Dialog.Title className="font-display text-lg font-bold text-text">
                  Unsaved file changes
                </Dialog.Title>
                <Dialog.Description className="mt-1 text-sm text-muted">
                  You have unsaved edits in sandbox{' '}
                  <strong className="text-text">{effectiveSandbox}</strong>. Discard them and switch
                  to <strong className="text-text">{pendingSandboxSwitch}</strong>?
                </Dialog.Description>
              </div>
            </div>
            <div className="mt-5 flex justify-end gap-2">
              <Button
                variant="secondary"
                size="sm"
                onClick={() => setPendingSandboxSwitch(null)}
              >
                Cancel
              </Button>
              <Button
                variant="danger"
                size="sm"
                onClick={() => {
                  const next = pendingSandboxSwitch;
                  setPendingSandboxSwitch(null);
                  setFilesDirty(false);
                  if (next) setSelectedSandbox(next);
                }}
              >
                Discard and switch
              </Button>
            </div>
          </Dialog.Content>
        </Dialog.Portal>
      </Dialog.Root>

      {/* Create / resize sandbox dialog */}
      <SandboxUpsertDialog
        key={`${sandboxDialog.mode}-${sandboxDialog.initialSandbox}-${sandboxDialog.open}`}
        open={sandboxDialog.open}
        mode={sandboxDialog.mode}
        initialSandbox={sandboxDialog.initialSandbox}
        onOpenChange={(open) => setSandboxDialog((prev) => ({ ...prev, open }))}
        onSubmit={handleUpsertSandbox}
      />

      {/* Delete sandbox confirmation dialog */}
      <SandboxDeleteDialog
        sandbox={deleteTarget}
        onOpenChange={(open) => {
          if (!open) setDeleteTarget(null);
        }}
        onConfirm={handleDeleteSandbox}
      />
    </div>
  );
}
