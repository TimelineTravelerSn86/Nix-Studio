'use client';

import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import * as Dialog from '@radix-ui/react-dialog';
import {
  ArrowDown,
  ArrowUp,
  CornerDownLeft,
  FlaskConical,
  Plus,
  RefreshCw,
  Terminal as TerminalIcon,
  X,
} from 'lucide-react';
import { api } from '@/lib/api/client';
import { isApiError } from '@/lib/api/errors';
import { byteLength, formatDurationMs } from '@/lib/format/format';
import { LIMITS } from '@/content/site';
import type { CommandOut, SessionOut, TurnOut } from '@/lib/api/types';
import { Button, Input, StatusChip } from '@/components/ui/Primitives';
import { useFeedback } from '@/components/providers/Providers';

interface ScrollEntry {
  id: string;
  kind: 'turn' | 'notice';
  prompt?: string;
  line?: string;
  stdout?: string;
  stderr?: string;
  exitCode?: number;
  ok?: boolean;
  durationMs?: number;
  truncated?: boolean;
  notice?: string;
}

const TRY_CHIPS = [
  'nix-env -iA nixos.hello && hello',
  'nix-shell -p cowsay',
  'sudo nixos-rebuild switch',
  'help',
];

const HOSTNAME_RE = /^[a-zA-Z0-9_-]{1,32}$/;

const GROUP_LABELS: Record<string, string> = {
  shell: 'Shell',
  text: 'Text',
  nix: 'Nix',
  nixos: 'NixOS',
};

export function TerminalView() {
  const queryClient = useQueryClient();
  const { announce, toast } = useFeedback();

  const [activeId, setActiveId] = useState<string | null>(null);
  const [scrollbacks, setScrollbacks] = useState<Record<string, ScrollEntry[]>>({});
  const [histories, setHistories] = useState<Record<string, string[]>>({});
  const [historyIdx, setHistoryIdx] = useState<Record<string, number>>({});
  const [prompts, setPrompts] = useState<Record<string, string>>({});
  const [inputValue, setInputValue] = useState('');
  const [running, setRunning] = useState(false);
  const [expiredSessionId, setExpiredSessionId] = useState<string | null>(null);
  const [endedNotice, setEndedNotice] = useState<string | null>(null);

  const [newDialogOpen, setNewDialogOpen] = useState(false);
  const [newHostname, setNewHostname] = useState('');
  const [hostnameError, setHostnameError] = useState<string | null>(null);
  const [showCommandsMobile, setShowCommandsMobile] = useState(false);

  const outputRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);
  const autoOpenedRef = useRef(false);

  const sessionsQuery = useQuery({
    queryKey: ['terminal', 'sessions'],
    queryFn: api.listTerminalSessions,
  });

  const commandsQuery = useQuery({
    queryKey: ['terminal', 'commands'],
    queryFn: api.getTerminalCommands,
    staleTime: 60_000,
  });

  const statusQuery = useQuery({
    queryKey: ['terminal', 'status'],
    queryFn: api.getTerminalStatus,
  });

  const sessions = useMemo(() => sessionsQuery.data ?? [], [sessionsQuery.data]);
  const commands = useMemo(() => commandsQuery.data ?? [], [commandsQuery.data]);
  const maxSessions = statusQuery.data?.max_sessions ?? LIMITS.maxTerminalSessions;

  const groupedCommands = useMemo(() => {
    const groups: Record<string, CommandOut[]> = {};
    for (const cmd of commands) {
      const g = cmd.group || 'shell';
      if (!groups[g]) groups[g] = [];
      groups[g].push(cmd);
    }
    return groups;
  }, [commands]);

  const activeSession: SessionOut | null = useMemo(() => {
    if (!activeId) return sessions[0] ?? null;
    return sessions.find((s) => s.id === activeId) ?? sessions[0] ?? null;
  }, [activeId, sessions]);

  const currentPrompt = activeSession
    ? prompts[activeSession.id] ?? activeSession.prompt
    : 'nixos@studio:~$ ';

  const currentEntries = useMemo(
    () => (activeSession ? scrollbacks[activeSession.id] ?? [] : []),
    [activeSession, scrollbacks],
  );

  // Sync activeId with loaded sessions and open an initial session if none exist
  useEffect(() => {
    if (sessionsQuery.isLoading) return;
    if (sessions.length > 0) {
      if (!activeId || !sessions.some((s) => s.id === activeId)) {
        setActiveId(sessions[0].id);
      }
      return;
    }
    if (!autoOpenedRef.current && !sessionsQuery.error) {
      autoOpenedRef.current = true;
      api
        .openTerminalSession()
        .then((session) => {
          queryClient.setQueryData<SessionOut[]>(['terminal', 'sessions'], [session]);
          setActiveId(session.id);
          setPrompts((p) => ({ ...p, [session.id]: session.prompt }));
          setScrollbacks((sb) => ({
            ...sb,
            [session.id]: [
              {
                id: `welcome-${session.id}`,
                kind: 'notice',
                notice: 'Simulated NixOS shell ready. Type "help" to see available commands.',
              },
            ],
          }));
        })
        .catch(() => {
          autoOpenedRef.current = false;
        });
    }
  }, [activeId, queryClient, sessions, sessionsQuery.error, sessionsQuery.isLoading]);

  // Keep scrollback pinned to bottom when new entries arrive
  useEffect(() => {
    const el = outputRef.current;
    if (el) {
      el.scrollTop = el.scrollHeight;
    }
  }, [currentEntries, running]);

  const handleOpenSession = useCallback(
    async (hostname?: string) => {
      try {
        const session = await api.openTerminalSession(hostname);
        await queryClient.invalidateQueries({ queryKey: ['terminal', 'sessions'] });
        await queryClient.invalidateQueries({ queryKey: ['terminal', 'status'] });
        setActiveId(session.id);
        setExpiredSessionId(null);
        setEndedNotice(null);
        setPrompts((p) => ({ ...p, [session.id]: session.prompt }));
        setScrollbacks((sb) => ({
          ...sb,
          [session.id]: [
            {
              id: `welcome-${session.id}`,
              kind: 'notice',
              notice: `Connected to ${session.hostname} (simulated). Type "help" to begin.`,
            },
          ],
        }));
        inputRef.current?.focus();
      } catch (err) {
        toast({
          tone: 'danger',
          message: err instanceof Error ? err.message : 'Could not open a terminal session.',
        });
      }
    },
    [queryClient, toast],
  );

  const handleCreateFromDialog = async (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = newHostname.trim();
    if (trimmed && !HOSTNAME_RE.test(trimmed)) {
      setHostnameError('Use letters, digits, hyphens or underscores (up to 32 characters).');
      return;
    }
    setHostnameError(null);
    setNewDialogOpen(false);
    setNewHostname('');
    await handleOpenSession(trimmed || undefined);
  };

  const handleCloseSession = useCallback(
    async (sessionId: string, noticeText?: string) => {
      try {
        await api.closeTerminalSession(sessionId);
      } catch {
        // Ignore 404 if session already closed or expired
      }
      await queryClient.invalidateQueries({ queryKey: ['terminal', 'sessions'] });
      await queryClient.invalidateQueries({ queryKey: ['terminal', 'status'] });
      setScrollbacks((prev) => {
        const next = { ...prev };
        delete next[sessionId];
        return next;
      });
      if (noticeText) {
        setEndedNotice(noticeText);
      }
      if (activeId === sessionId) {
        const remaining = sessions.filter((s) => s.id !== sessionId);
        setActiveId(remaining[0]?.id ?? null);
      }
    },
    [activeId, queryClient, sessions],
  );

  const runLine = useCallback(
    async (rawLine: string) => {
      if (!activeSession || running) return;
      const line = rawLine;
      if (byteLength(line) > LIMITS.terminalLineBytes) {
        toast({
          tone: 'danger',
          message: `Command exceeds the ${LIMITS.terminalLineBytes}-byte limit.`,
        });
        return;
      }

      const sid = activeSession.id;
      const promptUsed = prompts[sid] ?? activeSession.prompt;
      setInputValue('');
      setEndedNotice(null);

      if (line.trim()) {
        setHistories((h) => ({
          ...h,
          [sid]: [...(h[sid] ?? []), line],
        }));
      }
      setHistoryIdx((idx) => ({ ...idx, [sid]: -1 }));

      if (line.trim() === 'clear') {
        setScrollbacks((sb) => ({ ...sb, [sid]: [] }));
        return;
      }

      setRunning(true);
      announce('Running command');
      try {
        const turn: TurnOut = await api.execTerminal(sid, line);
        setPrompts((p) => ({ ...p, [sid]: turn.prompt }));

        const entry: ScrollEntry = {
          id: `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
          kind: 'turn',
          prompt: promptUsed,
          line: turn.line,
          stdout: turn.stdout,
          stderr: turn.stderr,
          exitCode: turn.exit_code,
          ok: turn.ok,
          durationMs: turn.duration_ms,
          truncated: turn.truncated,
        };
        setScrollbacks((sb) => ({
          ...sb,
          [sid]: [...(sb[sid] ?? []), entry],
        }));

        if (turn.ended) {
          toast({ tone: 'info', message: 'Session ended.' });
          await handleCloseSession(sid, 'Session ended');
        } else {
          announce(turn.ok ? 'Command finished' : `Command exited with code ${turn.exit_code}`);
        }
      } catch (err) {
        if (isApiError(err) && err.status === 404) {
          setExpiredSessionId(sid);
          announce('Terminal session expired');
        } else {
          setScrollbacks((sb) => ({
            ...sb,
            [sid]: [
              ...(sb[sid] ?? []),
              {
                id: `err-${Date.now()}`,
                kind: 'notice',
                notice: err instanceof Error ? err.message : 'Failed to run command.',
              },
            ],
          }));
        }
      } finally {
        setRunning(false);
        requestAnimationFrame(() => inputRef.current?.focus());
      }
    },
    [activeSession, announce, handleCloseSession, prompts, running, toast],
  );

  const handleHistoryStep = (direction: 'up' | 'down') => {
    if (!activeSession) return;
    const sid = activeSession.id;
    const list = histories[sid] ?? [];
    if (list.length === 0) return;

    const current = historyIdx[sid] ?? -1;
    if (direction === 'up') {
      const next = current === -1 ? list.length - 1 : Math.max(0, current - 1);
      setHistoryIdx((h) => ({ ...h, [sid]: next }));
      setInputValue(list[next] ?? '');
    } else {
      if (current === -1) return;
      const next = current + 1;
      if (next >= list.length) {
        setHistoryIdx((h) => ({ ...h, [sid]: -1 }));
        setInputValue('');
      } else {
        setHistoryIdx((h) => ({ ...h, [sid]: next }));
        setInputValue(list[next] ?? '');
      }
    }
  };

  const handleTabComplete = () => {
    const trimmed = inputValue.trimStart();
    if (!trimmed || trimmed.includes(' ')) return;
    const matches = commands
      .map((c) => c.name)
      .filter((name) => name.startsWith(trimmed));
    if (matches.length === 1) {
      setInputValue(`${matches[0]} `);
    } else if (matches.length > 1 && activeSession) {
      const sid = activeSession.id;
      setScrollbacks((sb) => ({
        ...sb,
        [sid]: [
          ...(sb[sid] ?? []),
          {
            id: `tab-${Date.now()}`,
            kind: 'notice',
            notice: matches.join('  '),
          },
        ],
      }));
    }
  };

  const handleKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === 'ArrowUp') {
      e.preventDefault();
      handleHistoryStep('up');
    } else if (e.key === 'ArrowDown') {
      e.preventDefault();
      handleHistoryStep('down');
    } else if (e.key === 'Tab') {
      e.preventDefault();
      handleTabComplete();
    } else if (e.ctrlKey && e.key.toLowerCase() === 'l') {
      e.preventDefault();
      if (activeSession) {
        setScrollbacks((sb) => ({ ...sb, [activeSession.id]: [] }));
      }
    } else if (e.ctrlKey && e.key.toLowerCase() === 'c') {
      e.preventDefault();
      setInputValue('');
    }
  };

  const commandsPanel = (
    <div className="space-y-4">
      <div>
        <h2 className="font-display text-sm font-bold text-text mb-2">Try this</h2>
        <div className="flex flex-wrap gap-1.5">
          {TRY_CHIPS.map((chip) => (
            <button
              key={chip}
              type="button"
              disabled={!activeSession || running}
              onClick={() => {
                setInputValue(chip);
                runLine(chip);
              }}
              className="rounded-[6px] border border-border bg-surface px-2 py-1 text-start font-mono text-xs text-text hover:border-link hover:text-link transition-colors cursor-pointer disabled:opacity-50"
            >
              {chip}
            </button>
          ))}
        </div>
      </div>

      <div className="space-y-3 border-t border-border pt-3">
        <h2 className="font-display text-sm font-bold text-text">
          Available commands
          {statusQuery.data && (
            <span className="ms-1.5 font-sans text-xs font-normal text-muted tabular-nums">
              ({statusQuery.data.commands})
            </span>
          )}
        </h2>
        {commandsQuery.isLoading ? (
          <p className="text-xs text-muted">Loading command list...</p>
        ) : (
          Object.entries(groupedCommands).map(([group, cmds]) => (
            <div key={group}>
              <h3 className="text-xs font-semibold text-muted mb-1.5">
                {GROUP_LABELS[group] ?? group}
              </h3>
              <ul className="space-y-1.5">
                {cmds.map((cmd) => (
                  <li key={cmd.name}>
                    <button
                      type="button"
                      disabled={!activeSession || running}
                      onClick={() => {
                        setInputValue(`${cmd.name} `);
                        inputRef.current?.focus();
                      }}
                      className="w-full rounded-[6px] px-2 py-1 text-start hover:bg-raised transition-colors cursor-pointer disabled:opacity-50"
                    >
                      <div className="font-mono text-xs font-medium text-text">
                        {cmd.usage || cmd.name}
                      </div>
                      <div className="text-[11px] text-muted leading-snug">
                        {cmd.summary}
                      </div>
                    </button>
                  </li>
                ))}
              </ul>
            </div>
          ))
        )}
      </div>
    </div>
  );

  return (
    <div className="mx-auto max-w-[1280px] px-4 py-6 space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="font-display text-2xl font-bold tracking-tight text-text">
            Terminal
          </h1>
          <p className="mt-1 flex items-center gap-2 text-sm text-muted">
            <StatusChip
              tone="violet"
              icon={<FlaskConical className="h-3 w-3" />}
              title="All commands run against a simulated NixOS state in memory."
            >
              Simulated
            </StatusChip>
            <span>Simulated machine. Nothing here touches a real system.</span>
          </p>
        </div>

        <div className="flex items-center gap-2">
          <Button
            variant="secondary"
            size="sm"
            className="lg:hidden"
            onClick={() => setShowCommandsMobile((v) => !v)}
          >
            {showCommandsMobile ? 'Hide commands' : 'Commands'}
          </Button>
          <Button
            variant="primary"
            size="sm"
            disabled={sessions.length >= maxSessions}
            onClick={() => setNewDialogOpen(true)}
            title={
              sessions.length >= maxSessions
                ? `Maximum of ${maxSessions} open sessions reached.`
                : 'Open a new simulated terminal tab'
            }
          >
            <Plus className="h-4 w-4" />
            New session
          </Button>
        </div>
      </div>

      {endedNotice && (
        <div
          role="status"
          className="flex flex-wrap items-center justify-between gap-2 rounded-[10px] border border-border bg-surface px-4 py-2.5 text-sm text-text"
        >
          <span>{endedNotice}</span>
          <Button variant="secondary" size="sm" onClick={() => handleOpenSession()}>
            Open new session
          </Button>
        </div>
      )}

      {expiredSessionId && (
        <div
          role="alert"
          className="flex flex-wrap items-center justify-between gap-2 rounded-[10px] border border-warning/50 bg-surface px-4 py-2.5 text-sm text-text"
        >
          <span>This terminal session expired. Open a new session to keep practising.</span>
          <Button variant="primary" size="sm" onClick={() => handleOpenSession()}>
            <RefreshCw className="h-3.5 w-3.5" />
            Start new session
          </Button>
        </div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-[1fr_290px] gap-4 items-start">
        {/* Always-dark terminal frame */}
        <div className="rounded-[12px] border border-term-border bg-term-bg text-term-text overflow-hidden flex flex-col min-h-[480px] h-[calc(100dvh-220px)] max-h-[760px]">
          {/* Session tabs */}
          <div className="flex items-center justify-between gap-2 border-b border-term-border bg-term-surface px-2 py-1.5 overflow-x-auto">
            <div role="tablist" aria-label="Terminal sessions" className="flex items-center gap-1">
              {sessions.map((session) => {
                const selected = activeSession?.id === session.id;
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
                        setActiveId(session.id);
                        setExpiredSessionId(null);
                      }}
                      className="inline-flex items-center gap-1.5 whitespace-nowrap cursor-pointer"
                    >
                      <TerminalIcon className="h-3 w-3 shrink-0" />
                      <span>{session.hostname}</span>
                    </button>
                    <button
                      type="button"
                      aria-label={`Close session ${session.hostname}`}
                      onClick={() => handleCloseSession(session.id)}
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
            <span className="hidden sm:inline shrink-0 px-2 text-[11px] font-mono text-term-muted tabular-nums">
              {sessions.length}/{maxSessions}
            </span>
          </div>

          {/* Scrollback output (always LTR) */}
          <div
            ref={outputRef}
            dir="ltr"
            onClick={() => inputRef.current?.focus()}
            className="flex-1 overflow-y-auto p-4 font-mono text-[13.5px] leading-relaxed no-ligatures space-y-2.5 cursor-text"
          >
            {currentEntries.map((entry) => {
              if (entry.kind === 'notice') {
                return (
                  <div key={entry.id} className="text-term-muted text-xs whitespace-pre-wrap">
                    {entry.notice}
                  </div>
                );
              }
              return (
                <div key={entry.id} className="space-y-1">
                  <div className="flex flex-wrap items-baseline gap-x-1.5 break-all">
                    <span className="text-term-brand font-semibold select-none">
                      {entry.prompt}
                    </span>
                    <span className="text-term-text">{entry.line}</span>
                  </div>
                  {entry.stdout && (
                    <pre className="whitespace-pre-wrap break-words text-term-text">
                      {entry.stdout}
                    </pre>
                  )}
                  {entry.stderr && (
                    <pre
                      className={`whitespace-pre-wrap break-words ${
                        entry.ok ? 'text-term-muted' : 'text-term-danger'
                      }`}
                    >
                      {entry.stderr}
                    </pre>
                  )}
                  {(entry.exitCode !== undefined && entry.exitCode !== 0) || entry.truncated ? (
                    <div className="flex flex-wrap items-center gap-3 text-[11px] text-term-muted tabular-nums">
                      {entry.exitCode !== undefined && entry.exitCode !== 0 && (
                        <span className="text-term-danger font-medium">
                          exit {entry.exitCode}
                        </span>
                      )}
                      {entry.truncated && <span>output truncated</span>}
                      {entry.durationMs !== undefined && (
                        <span>{formatDurationMs(entry.durationMs)}</span>
                      )}
                    </div>
                  ) : null}
                </div>
              );
            })}

            {!activeSession && (
              <div className="flex h-full flex-col items-center justify-center gap-3 text-center">
                <p className="text-sm text-term-muted">
                  Open a simulated session to practise Nix and NixOS commands.
                </p>
                <Button variant="primary" size="sm" onClick={() => handleOpenSession()}>
                  Open session
                </Button>
              </div>
            )}
          </div>

          {/* Prompt input line */}
          {activeSession && (
            <form
              dir="ltr"
              onSubmit={(e) => {
                e.preventDefault();
                runLine(inputValue);
              }}
              className="border-t border-term-border bg-term-surface px-3 py-2.5 space-y-2"
            >
              <div className="flex items-center gap-2 font-mono text-[13.5px] no-ligatures">
                <label
                  htmlFor="terminal-command-input"
                  className="text-term-brand font-semibold whitespace-nowrap shrink-0"
                >
                  {currentPrompt}
                </label>
                <input
                  id="terminal-command-input"
                  ref={inputRef}
                  type="text"
                  autoComplete="off"
                  autoCorrect="off"
                  autoCapitalize="off"
                  spellCheck={false}
                  disabled={running}
                  value={inputValue}
                  onChange={(e) => setInputValue(e.target.value)}
                  onKeyDown={handleKeyDown}
                  placeholder={running ? 'Running...' : 'Type a command (try help)'}
                  className="flex-1 min-w-0 bg-transparent text-term-text placeholder:text-term-muted/60 focus:outline-none disabled:opacity-60"
                />
                <button
                  type="submit"
                  disabled={running}
                  aria-label="Run command"
                  className="inline-flex h-8 w-8 items-center justify-center rounded-[6px] border border-term-border text-term-muted hover:text-term-brand hover:border-term-brand cursor-pointer disabled:opacity-40"
                >
                  <CornerDownLeft className="h-3.5 w-3.5" />
                </button>
              </div>

              {/* Mobile helper keys */}
              <div className="flex items-center gap-1.5 sm:hidden">
                <button
                  type="button"
                  onClick={handleTabComplete}
                  className="h-9 rounded-[6px] border border-term-border bg-term-bg px-3 font-mono text-xs text-term-text"
                >
                  Tab
                </button>
                <button
                  type="button"
                  aria-label="Previous command"
                  onClick={() => handleHistoryStep('up')}
                  className="h-9 w-10 inline-flex items-center justify-center rounded-[6px] border border-term-border bg-term-bg text-term-text"
                >
                  <ArrowUp className="h-3.5 w-3.5" />
                </button>
                <button
                  type="button"
                  aria-label="Next command"
                  onClick={() => handleHistoryStep('down')}
                  className="h-9 w-10 inline-flex items-center justify-center rounded-[6px] border border-term-border bg-term-bg text-term-text"
                >
                  <ArrowDown className="h-3.5 w-3.5" />
                </button>
              </div>
            </form>
          )}
        </div>

        {/* Side command reference panel */}
        <aside
          className={`rounded-[12px] border border-border bg-surface p-4 max-h-[760px] overflow-y-auto ${
            showCommandsMobile ? 'block' : 'hidden lg:block'
          }`}
        >
          {commandsPanel}
        </aside>
      </div>

      {/* New session dialog */}
      <Dialog.Root open={newDialogOpen} onOpenChange={setNewDialogOpen}>
        <Dialog.Portal>
          <Dialog.Overlay className="fixed inset-0 z-50 bg-black/50" />
          <Dialog.Content className="fixed left-1/2 top-1/2 z-50 w-[min(420px,calc(100vw-2rem))] -translate-x-1/2 -translate-y-1/2 rounded-[14px] border border-border-strong bg-raised p-5 shadow-2xl">
            <Dialog.Title className="font-display text-lg font-bold text-text">
              Open a new terminal session
            </Dialog.Title>
            <Dialog.Description className="mt-1 text-sm text-muted">
              Optionally choose a hostname for this simulated machine.
            </Dialog.Description>
            <form onSubmit={handleCreateFromDialog} className="mt-4 space-y-3">
              <div>
                <label
                  htmlFor="terminal-hostname"
                  className="block text-xs font-medium text-text mb-1"
                >
                  Hostname (optional)
                </label>
                <Input
                  id="terminal-hostname"
                  value={newHostname}
                  onChange={(e) => {
                    setNewHostname(e.target.value);
                    setHostnameError(null);
                  }}
                  placeholder="nixos-lab"
                  maxLength={32}
                  aria-invalid={hostnameError ? 'true' : undefined}
                  aria-describedby={hostnameError ? 'terminal-hostname-err' : undefined}
                />
                {hostnameError && (
                  <p id="terminal-hostname-err" className="mt-1 text-xs text-danger">
                    {hostnameError}
                  </p>
                )}
              </div>
              <div className="flex justify-end gap-2 pt-2">
                <Dialog.Close asChild>
                  <Button variant="secondary" size="sm">
                    Cancel
                  </Button>
                </Dialog.Close>
                <Button variant="primary" size="sm" type="submit">
                  Open session
                </Button>
              </div>
            </form>
          </Dialog.Content>
        </Dialog.Portal>
      </Dialog.Root>
    </div>
  );
}
