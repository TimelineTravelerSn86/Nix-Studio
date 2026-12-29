'use client';

import React, { useCallback, useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import dynamic from 'next/dynamic';
import { useRouter } from 'next/navigation';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import * as DropdownMenu from '@radix-ui/react-dropdown-menu';
import * as Dialog from '@radix-ui/react-dialog';
import {
  AlertTriangle,
  ArrowDown,
  ArrowLeft,
  ArrowUp,
  Check,
  CloudOff,
  Copy,
  Download,
  Eraser,
  FlaskConical,
  MoreHorizontal,
  Play,
  Plus,
  Trash2,
  Cpu,
  Clock,
  GripVertical,
  History,
} from 'lucide-react';
import { api } from '@/lib/api/client';
import { isApiError } from '@/lib/api/errors';
import {
  Button,
  CopyButton,
  ErrorState,
  Input,
  Skeleton,
  StatusChip,
} from '@/components/ui/Primitives';
import { SafeMarkdown } from '@/components/ui/SafeMarkdown';
import { NixpkgsLockControl } from '@/components/notebooks/NixpkgsLockControl';
import { ShareNotebookDialog } from '@/components/notebooks/ShareNotebookDialog';
import { markStale } from '@/lib/notebooks/stale';
import { getWorkspaceErrorInfo } from '@/lib/workspace/helpers';
import { formatDurationMs } from '@/lib/format/format';
import {
  extractDefinitionNames,
  findNotebookNixpkgsLock,
  formatElapsedMs,
  isDefinitionsCell,
  removeNotebookNixpkgsLock,
  setNotebookNixpkgsLock,
} from '@/lib/notebooks/nixCells';
import { useFeedback } from '@/components/providers/Providers';
import type { CellOut, CellType, NotebookOut } from '@/lib/api/types';

const CodeCellEditor = dynamic(
  () => import('@/components/editor/CodeCellEditor').then((m) => m.CodeCellEditor),
  {
    ssr: false,
    loading: () => <div className="h-[72px] bg-raised/40 animate-pulse" />,
  },
);

type SaveState = 'saved' | 'saving' | 'dirty' | 'offline' | 'conflict';

export function NotebookEditorView({ notebookId }: { notebookId: string }) {
  const router = useRouter();
  const queryClient = useQueryClient();
  const { toast, announce } = useFeedback();

  const meQuery = useQuery({ queryKey: ['auth', 'me'], queryFn: api.getMe });
  const isDemo = meQuery.data?.user.kind === 'demo';

  const [notebook, setNotebook] = useState<NotebookOut | null>(null);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [selectedCellId, setSelectedCellId] = useState<string | null>(null);
  const [editingMarkdownIds, setEditingMarkdownIds] = useState<Set<string>>(new Set());
  const [saveState, setSaveState] = useState<SaveState>('saved');
  const [tagDraft, setTagDraft] = useState('');

  // Run state
  const [runningCellIds, setRunningCellIds] = useState<Set<string>>(new Set());
  const [runStartedAt, setRunStartedAt] = useState<Record<string, number>>({});
  const [elapsedNow, setElapsedNow] = useState<number>(() => Date.now());
  const [runningAll, setRunningAll] = useState(false);
  const [stopOnError, setStopOnError] = useState(true);
  const [runSummary, setRunSummary] = useState<string | null>(null);
  const [skippedReasons, setSkippedReasons] = useState<Record<string, string>>({});
  const [notStoredIds, setNotStoredIds] = useState<Set<string>>(new Set());
  const [expandedOutputs, setExpandedOutputs] = useState<Set<string>>(new Set());
  const [retryCountdown, setRetryCountdown] = useState(0);

  // Conflict state
  const [conflictServer, setConflictServer] = useState<NotebookOut | null>(null);

  // Drag reorder
  const dragCellIdRef = useRef<string | null>(null);
  const lastDKeyRef = useRef<number>(0);

  // Single sequential write queue per notebook
  const revisionRef = useRef<number>(1);
  const queueRef = useRef<Promise<void>>(Promise.resolve());
  const pendingCountRef = useRef<number>(0);
  const debounceTimersRef = useRef<Map<string, ReturnType<typeof setTimeout>>>(new Map());
  const dirtyCellsRef = useRef<Map<string, Partial<Pick<CellOut, 'source' | 'kind' | 'mode' | 'json_output'>>>>(new Map());
  const titleTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const dirtyTitleRef = useRef<string | null>(null);

  const loadNotebook = useCallback(async () => {
    setLoadError(null);
    try {
      const data = await api.getNotebook(notebookId);
      setNotebook(data);
      revisionRef.current = data.revision;
      setSaveState('saved');
      setSelectedCellId((prev) => prev ?? data.cells[0]?.id ?? null);
    } catch (err) {
      setLoadError(err instanceof Error ? err.message : 'Could not load notebook.');
    }
  }, [notebookId]);

  useEffect(() => {
    let cancelled = false;
    api
      .getNotebook(notebookId)
      .then((data) => {
        if (cancelled) return;
        setNotebook(data);
        revisionRef.current = data.revision;
        setSaveState('saved');
        setLoadError(null);
        setSelectedCellId((prev) => prev ?? data.cells[0]?.id ?? null);
      })
      .catch((err) => {
        if (!cancelled) {
          setLoadError(err instanceof Error ? err.message : 'Could not load notebook.');
        }
      });
    return () => {
      cancelled = true;
    };
  }, [notebookId]);

  // Jump highlight when navigating from command palette `/app/notebooks/id#cell-xyz`
  useEffect(() => {
    if (!notebook || typeof window === 'undefined') return;
    const hash = window.location.hash;
    if (!hash.startsWith('#cell-')) return;
    const cid = hash.slice('#cell-'.length);
    const raf = requestAnimationFrame(() => {
      setSelectedCellId(cid);
      const el = document.getElementById(`cell-${cid}`);
      if (el) {
        el.scrollIntoView({ behavior: 'smooth', block: 'center' });
        el.classList.add('cell-jump-highlight');
        setTimeout(() => el.classList.remove('cell-jump-highlight'), 2400);
      }
    });
    return () => cancelAnimationFrame(raf);
  }, [notebook]);

  // Unsaved warning
  useEffect(() => {
    const onBeforeUnload = (e: BeforeUnloadEvent) => {
      if (saveState === 'saving' || saveState === 'dirty' || saveState === 'conflict' || saveState === 'offline') {
        e.preventDefault();
        e.returnValue = '';
      }
    };
    window.addEventListener('beforeunload', onBeforeUnload);
    return () => window.removeEventListener('beforeunload', onBeforeUnload);
  }, [saveState]);

  // Rate-limit countdown
  useEffect(() => {
    if (retryCountdown <= 0) return;
    const t = setInterval(() => setRetryCountdown((s) => Math.max(0, s - 1)), 1000);
    return () => clearInterval(t);
  }, [retryCountdown]);

  // Live elapsed timer while any cell is running
  const hasRunningCells = runningCellIds.size > 0;
  useEffect(() => {
    if (!hasRunningCells) return;
    const t = setInterval(() => setElapsedNow(Date.now()), 100);
    return () => clearInterval(t);
  }, [hasRunningCells]);

  const conflictRef = useRef(false);
  const failedWritesRef = useRef(0);
  const retryTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const flushRef = useRef<(() => Promise<boolean>) | null>(null);

  const enqueueWrite = useCallback(
    (task: (rev: number) => Promise<number>, restore?: () => void) => {
      pendingCountRef.current += 1;
      setSaveState('saving');
      const next = queueRef.current.then(async () => {
        try {
          const newRev = await task(revisionRef.current);
          revisionRef.current = newRev;
          setNotebook((prev) => (prev ? { ...prev, revision: newRev } : prev));
        } catch (err) {
          failedWritesRef.current += 1;
          const status = isApiError(err) ? err.status : 0;
          // Put the unsaved change back. A 404 means the target no longer exists.
          if (status !== 404) restore?.();
          // Retry what can succeed later: network errors, rate limits, server errors.
          if (restore && (status === 0 || status === 429 || status >= 500)) {
            if (retryTimerRef.current) clearTimeout(retryTimerRef.current);
            const wait = (isApiError(err) && err.retryAfter) || 5;
            retryTimerRef.current = setTimeout(() => void flushRef.current?.(), wait * 1000);
          }
          if (status === 409) {
            conflictRef.current = true;
            setSaveState('conflict');
            announce('Save conflict detected. Choose which version to keep.');
            try {
              const serverCopy = await api.getNotebook(notebookId);
              setConflictServer(serverCopy);
            } catch {
              // ignore fetch failure
            }
          } else if (isApiError(err) && err.status === 429) {
            setRetryCountdown(err.retryAfter ?? 10);
            setSaveState('offline');
            toast({ tone: 'danger', message: err.message });
          } else {
            setSaveState('offline');
            announce('Save failed.');
            toast({
              tone: 'danger',
              message: err instanceof Error ? err.message : 'Failed to save changes.',
            });
          }
        } finally {
          pendingCountRef.current -= 1;
          if (pendingCountRef.current === 0) {
            setSaveState((cur) => {
              if (cur !== 'saving') return cur;
              return dirtyCellsRef.current.size || dirtyTitleRef.current !== null ? 'dirty' : 'saved';
            });
          }
        }
      });
      queueRef.current = next;
      return next;
    },
    [announce, notebookId, toast],
  );

  // every edit answers with the cells whose saved output it leaves out of date
  const applyStale = useCallback((stale: string[] | undefined) => {
    setNotebook((prev) => (prev ? { ...prev, cells: markStale(prev.cells, stale) } : prev));
  }, []);

  const saveCell = useCallback(
    (cellId: string, payload: Partial<Pick<CellOut, 'source' | 'kind' | 'mode' | 'json_output'>>) =>
      enqueueWrite(
        async (rev) => {
          const res = await api.patchCell(notebookId, cellId, { ...payload, revision: rev });
          applyStale(res.stale);
          return res.revision;
        },
        () => {
          dirtyCellsRef.current.set(cellId, { ...payload, ...dirtyCellsRef.current.get(cellId) });
        },
      ),
    [applyStale, enqueueWrite, notebookId],
  );

  const saveTitle = useCallback(
    (title: string) =>
      enqueueWrite(
        async (rev) => (await api.patchNotebook(notebookId, { title, revision: rev })).revision,
        () => {
          dirtyTitleRef.current ??= title;
        },
      ),
    [enqueueWrite, notebookId],
  );

  /** Saves pending edits across ALL cells and title. Resolves to false if anything could not be saved. */
  const flushPendingEdits = useCallback(async (): Promise<boolean> => {
    const failedBefore = failedWritesRef.current;
    // Wait for any writes already in flight; they may fail and restore their pending changes.
    await queueRef.current;
    if (conflictRef.current) return false;

    // Clear title debounce and enqueue pending title save.
    if (titleTimerRef.current) {
      clearTimeout(titleTimerRef.current);
      titleTimerRef.current = null;
    }
    if (dirtyTitleRef.current !== null) {
      const title = dirtyTitleRef.current;
      dirtyTitleRef.current = null;
      saveTitle(title);
    }

    // Clear ALL cell debounces and enqueue pending edits for EVERY dirty cell.
    for (const [, timer] of debounceTimersRef.current) {
      clearTimeout(timer);
    }
    debounceTimersRef.current.clear();

    const entries = Array.from(dirtyCellsRef.current.entries());
    dirtyCellsRef.current.clear();
    for (const [cellId, patch] of entries) {
      saveCell(cellId, patch);
    }

    await queueRef.current;
    return (
      !conflictRef.current &&
      failedWritesRef.current === failedBefore &&
      dirtyCellsRef.current.size === 0 &&
      dirtyTitleRef.current === null
    );
  }, [saveCell, saveTitle]);

  useEffect(() => {
    flushRef.current = flushPendingEdits;
  }, [flushPendingEdits]);

  useEffect(
    () => () => {
      if (retryTimerRef.current) clearTimeout(retryTimerRef.current);
    },
    [],
  );

  const scheduleCellPatch = useCallback(
    (cellId: string, patch: Partial<Pick<CellOut, 'source' | 'kind' | 'mode' | 'json_output'>>, immediate = false) => {
      setNotebook((prev) =>
        prev
          ? {
              ...prev,
              cells: prev.cells.map((c) => (c.id === cellId ? { ...c, ...patch } : c)),
            }
          : prev,
      );
      const merged = { ...(dirtyCellsRef.current.get(cellId) ?? {}), ...patch };
      dirtyCellsRef.current.set(cellId, merged);
      setSaveState('dirty');

      const existing = debounceTimersRef.current.get(cellId);
      if (existing) clearTimeout(existing);

      const commit = () => {
        debounceTimersRef.current.delete(cellId);
        const payload = dirtyCellsRef.current.get(cellId);
        if (!payload) return;
        dirtyCellsRef.current.delete(cellId);
        saveCell(cellId, payload);
      };

      if (immediate) commit();
      else debounceTimersRef.current.set(cellId, setTimeout(commit, 700));
    },
    [saveCell],
  );

  const scheduleTitleChange = (title: string) => {
    setNotebook((prev) => (prev ? { ...prev, title } : prev));
    dirtyTitleRef.current = title;
    setSaveState('dirty');
    if (titleTimerRef.current) clearTimeout(titleTimerRef.current);
    titleTimerRef.current = setTimeout(() => {
      titleTimerRef.current = null;
      const val = dirtyTitleRef.current;
      if (val === null) return;
      dirtyTitleRef.current = null;
      saveTitle(val);
    }, 700);
  };

  const handleAddTag = (e: React.FormEvent) => {
    e.preventDefault();
    const cleaned = tagDraft.trim().slice(0, 40);
    if (!cleaned || !notebook) return;
    if (notebook.tags.includes(cleaned)) {
      setTagDraft('');
      return;
    }
    const nextTags = [...notebook.tags, cleaned];
    setNotebook({ ...notebook, tags: nextTags });
    setTagDraft('');
    enqueueWrite(async (rev) => {
      const res = await api.patchNotebook(notebookId, { tags: nextTags, revision: rev });
      return res.revision;
    });
  };

  const handleRemoveTag = (tag: string) => {
    if (!notebook) return;
    const nextTags = notebook.tags.filter((t) => t !== tag);
    setNotebook({ ...notebook, tags: nextTags });
    enqueueWrite(async (rev) => {
      const res = await api.patchNotebook(notebookId, { tags: nextTags, revision: rev });
      return res.revision;
    });
  };

  // A finished run may only update results, never what the person is editing.
  const keepLocalEdits = (server: CellOut, local: CellOut): CellOut => ({
    ...server,
    source: local.source,
    kind: local.kind,
    mode: local.mode,
    json_output: local.json_output,
  });

  const handleRunCell = useCallback(
    async (cellId: string, selectNext = false) => {
      if (!notebook) return;
      const cell = notebook.cells.find((c) => c.id === cellId);
      if (!cell || cell.kind === 'markdown') return;
      if (cell.kind === 'bash' && isDemo) {
        toast({ tone: 'danger', message: 'Bash needs a signed-in account.' });
        return;
      }

      if (!(await flushPendingEdits())) {
        toast({ tone: 'danger', message: 'Not run: could not save all pending cell changes.' });
        return;
      }

      const startedAt = Date.now();
      setElapsedNow(startedAt);
      setRunStartedAt((prev) => ({ ...prev, [cellId]: startedAt }));
      setRunningCellIds((s) => new Set(s).add(cellId));
      setSkippedReasons((prev) => {
        const copy = { ...prev };
        delete copy[cellId];
        return copy;
      });
      setNotStoredIds((prev) => {
        const next = new Set(prev);
        next.delete(cellId);
        return next;
      });
      // Clear previous output while waiting for the completed run
      setNotebook((prev) =>
        prev
          ? {
              ...prev,
              cells: prev.cells.map((c) => (c.id === cellId ? { ...c, outputs: [] } : c)),
            }
          : prev,
      );
      announce(`Running ${cell.kind} cell. Output appears when the cell finishes.`);

      try {
        const res = await api.runCell(notebookId, cellId, {});
        setNotebook((prev) =>
          prev
            ? {
                ...prev,
                cells: prev.cells.map((c) =>
                  c.id === cellId ? keepLocalEdits(res.cell, c) : c,
                ),
              }
            : prev,
        );
        if (!res.stored) {
          setNotStoredIds((s) => new Set(s).add(cellId));
        }
        announce(
          res.execution.ok ? 'Cell finished successfully.' : 'Cell finished with errors.',
        );
        if (selectNext) {
          const idx = notebook.cells.findIndex((c) => c.id === cellId);
          const next = notebook.cells[idx + 1];
          if (next) setSelectedCellId(next.id);
        }
      } catch (err) {
        if (isApiError(err) && err.status === 429) {
          setRetryCountdown(err.retryAfter ?? 10);
          toast({ tone: 'danger', message: err.message });
        } else {
          toast({
            tone: 'danger',
            message: err instanceof Error ? err.message : 'Run failed.',
          });
        }
      } finally {
        setRunningCellIds((s) => {
          const next = new Set(s);
          next.delete(cellId);
          return next;
        });
        setRunStartedAt((prev) => {
          const next = { ...prev };
          delete next[cellId];
          return next;
        });
      }
    },
    [announce, flushPendingEdits, isDemo, notebook, notebookId, toast],
  );

  const handleRunAll = async () => {
    if (!notebook) return;
    if (!(await flushPendingEdits())) {
      toast({ tone: 'danger', message: 'Not run: could not save all pending cell changes.' });
      return;
    }
    setRunningAll(true);
    setRunSummary(null);
    setSkippedReasons({});
    announce('Running all code cells. Output appears when each cell finishes.');

    try {
      await api.streamNotebookRun(
        notebookId,
        { stop_on_error: stopOnError },
        (evt) => {
          if (evt.event === 'started') {
            const startedAt = Date.now();
            setElapsedNow(startedAt);
            setRunStartedAt((prev) => ({ ...prev, [evt.data.cell_id]: startedAt }));
            setRunningCellIds((s) => new Set(s).add(evt.data.cell_id));
            setNotebook((prev) =>
              prev
                ? {
                    ...prev,
                    cells: prev.cells.map((c) =>
                      c.id === evt.data.cell_id ? { ...c, outputs: [] } : c,
                    ),
                  }
                : prev,
            );
          } else if (evt.event === 'finished') {
            setRunningCellIds((s) => {
              const next = new Set(s);
              next.delete(evt.data.cell_id);
              return next;
            });
            setRunStartedAt((prev) => {
              const next = { ...prev };
              delete next[evt.data.cell_id];
              return next;
            });
            setNotebook((prev) =>
              prev
                ? {
                    ...prev,
                    cells: prev.cells.map((c) =>
                      c.id === evt.data.cell_id ? keepLocalEdits(evt.data.cell, c) : c,
                    ),
                  }
                : prev,
            );
            if (!evt.data.stored) {
              setNotStoredIds((s) => new Set(s).add(evt.data.cell_id));
            }
          } else if (evt.event === 'skipped') {
            setSkippedReasons((prev) => ({ ...prev, [evt.data.cell_id]: evt.data.reason }));
          } else if (evt.event === 'done') {
            const { ran, failed, skipped } = evt.data;
            const summary = `${ran} ran, ${failed} failed, ${skipped} skipped`;
            setRunSummary(summary);
            announce(`Run complete: ${summary}.`);
          } else if (evt.event === 'error') {
            toast({ tone: 'danger', message: evt.data.detail });
          }
        },
      );
    } catch (err) {
      if (isApiError(err) && err.status === 429) {
        setRetryCountdown(err.retryAfter ?? 10);
        toast({ tone: 'danger', message: err.message });
      } else {
        toast({
          tone: 'danger',
          message: err instanceof Error ? err.message : 'Run all failed.',
        });
      }
    } finally {
      setRunningAll(false);
      setRunningCellIds(new Set());
      setRunStartedAt({});
    }
  };

  const handleSetNixpkgsPin = (rawRef: string): { error?: string } => {
    if (!notebook) return { error: 'Notebook not loaded.' };
    const result = setNotebookNixpkgsLock(notebook.cells, rawRef);
    if ('error' in result) return { error: result.error };
    for (const upd of result.updates) {
      scheduleCellPatch(upd.id, { source: upd.source }, true);
    }
    toast({
      tone: 'success',
      message: `Pinned nixpkgs to commit ${result.ref.slice(0, 7)}.`,
    });
    return {};
  };

  const handleOpenPinnedTerminal = async () => {
    // the terminal takes the lock from the saved notebook
    if (!(await flushPendingEdits())) {
      toast({ tone: 'danger', message: 'Not opened: could not save the pending changes.' });
      return;
    }
    try {
      const session = await api.createWorkspaceSession('main', notebookId);
      queryClient.removeQueries({ queryKey: ['workspace', 'sessions'] });
      router.push(`/app/terminal?session=${encodeURIComponent(session.id)}`);
    } catch (err) {
      toast({ tone: 'danger', message: getWorkspaceErrorInfo(err).message });
    }
  };

  const handleRemoveNixpkgsPin = () => {
    if (!notebook) return;
    const updates = removeNotebookNixpkgsLock(notebook.cells);
    for (const upd of updates) {
      scheduleCellPatch(upd.id, { source: upd.source }, true);
    }
    toast({ message: 'Removed nixpkgs pin.' });
  };

  const handleAddCell = useCallback(
    async (kind: CellType, index?: number) => {
      if (!notebook) return;
      await flushPendingEdits();
      enqueueWrite(async (rev) => {
        const res = await api.addCell(notebookId, {
          kind,
          source: kind === 'markdown' ? '# Note\n' : kind === 'bash' ? 'echo hello' : '1 + 1',
          index,
          revision: rev,
        });
        if (res.cell) {
          const added = res.cell;
          setNotebook((prev) => {
            if (!prev) return prev;
            const nextCells = [...prev.cells];
            const targetIdx = index !== undefined ? index : nextCells.length;
            nextCells.splice(targetIdx, 0, added);
            return { ...prev, cells: nextCells, revision: res.revision };
          });
          setSelectedCellId(added.id);
          if (kind === 'markdown') {
            setEditingMarkdownIds((s) => new Set(s).add(added.id));
          }
        }
        applyStale(res.stale);
        return res.revision;
      });
    },
    [applyStale, enqueueWrite, flushPendingEdits, notebook, notebookId],
  );

  const handleDeleteCell = useCallback(
    async (cellId: string) => {
      if (!notebook) return;
      const idx = notebook.cells.findIndex((c) => c.id === cellId);
      const removed = notebook.cells[idx];
      if (!removed) return;

      await flushPendingEdits();
      setNotebook((prev) =>
        prev ? { ...prev, cells: prev.cells.filter((c) => c.id !== cellId) } : prev,
      );
      enqueueWrite(async (rev) => {
        const res = await api.deleteCell(notebookId, cellId, rev);
        applyStale(res.stale);
        toast({
          message: 'Cell deleted.',
          action: {
            label: 'Undo',
            onClick: () => {
              enqueueWrite(async (curRev) => {
                const addRes = await api.addCell(notebookId, {
                  kind: removed.kind,
                  source: removed.source,
                  mode: removed.mode,
                  json_output: removed.json_output,
                  index: idx,
                  revision: curRev,
                });
                if (addRes.cell) {
                  setNotebook((p) => {
                    if (!p) return p;
                    const nc = [...p.cells];
                    nc.splice(Math.min(idx, nc.length), 0, addRes.cell!);
                    return { ...p, cells: nc, revision: addRes.revision };
                  });
                }
                applyStale(addRes.stale);
                return addRes.revision;
              });
            },
          },
        });
        return res.revision;
      });
    },
    [applyStale, enqueueWrite, flushPendingEdits, notebook, notebookId, toast],
  );

  const handleMoveCell = useCallback(
    async (cellId: string, newIndex: number) => {
      if (!notebook) return;
      const fromIdx = notebook.cells.findIndex((c) => c.id === cellId);
      if (fromIdx === -1 || newIndex < 0 || newIndex >= notebook.cells.length || fromIdx === newIndex) {
        return;
      }
      await flushPendingEdits();
      setNotebook((prev) => {
        if (!prev) return prev;
        const copy = [...prev.cells];
        const [item] = copy.splice(fromIdx, 1);
        copy.splice(newIndex, 0, item!);
        return { ...prev, cells: copy };
      });
      enqueueWrite(async (rev) => {
        const res = await api.moveCell(notebookId, cellId, { index: newIndex, revision: rev });
        applyStale(res.stale);
        return res.revision;
      });
    },
    [applyStale, enqueueWrite, flushPendingEdits, notebook, notebookId],
  );

  const handleClearCellOutput = async (cellId: string) => {
    try {
      await api.clearCellOutputs(notebookId, cellId);
      setNotebook((prev) =>
        prev
          ? {
              ...prev,
              cells: prev.cells.map((c) =>
                c.id === cellId ? { ...c, outputs: [], last_run: null, execution_count: null } : c,
              ),
            }
          : prev,
      );
    } catch (err) {
      toast({ tone: 'danger', message: err instanceof Error ? err.message : 'Could not clear output.' });
    }
  };

  const handleClearAllOutputs = async () => {
    try {
      await api.clearNotebookOutputs(notebookId);
      setNotebook((prev) =>
        prev
          ? {
              ...prev,
              cells: prev.cells.map((c) => ({
                ...c,
                outputs: [],
                last_run: null,
                execution_count: null,
              })),
            }
          : prev,
      );
      toast({ message: 'Outputs cleared.' });
    } catch (err) {
      toast({ tone: 'danger', message: err instanceof Error ? err.message : 'Could not clear outputs.' });
    }
  };

  const handleDuplicateNotebook = async () => {
    try {
      const copy = await api.duplicateNotebook(notebookId);
      await queryClient.invalidateQueries({ queryKey: ['notebooks'] });
      toast({ tone: 'success', message: 'Notebook duplicated.' });
      router.push(`/app/notebooks/${copy.id}`);
    } catch (err) {
      toast({ tone: 'danger', message: err instanceof Error ? err.message : 'Duplicate failed.' });
    }
  };

  const handleExport = async (format: 'ipynb' | 'json' | 'nix') => {
    try {
      const text = await api.exportNotebookText(notebookId, format);
      const blob = new Blob([text], { type: 'text/plain;charset=utf-8' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `${(notebook?.title || 'notebook').replace(/[^a-zA-Z0-9_-]+/g, '_')}.${format}`;
      a.click();
      URL.revokeObjectURL(url);
    } catch (err) {
      toast({ tone: 'danger', message: err instanceof Error ? err.message : 'Export failed.' });
    }
  };

  // Writes my whole local copy, using the revision each response returns.
  const handleKeepMine = async () => {
    if (!conflictServer || !notebook) return;
    const mine = notebook;
    const theirs = conflictServer;
    debounceTimersRef.current.forEach(clearTimeout);
    debounceTimersRef.current.clear();
    if (titleTimerRef.current) clearTimeout(titleTimerRef.current);
    setConflictServer(null);
    setSaveState('saving');
    await queueRef.current;
    dirtyCellsRef.current.clear();
    dirtyTitleRef.current = null;
    let rev = theirs.revision;
    try {
      rev = (await api.patchNotebook(notebookId, { title: mine.title, tags: mine.tags, revision: rev })).revision;
      for (const [index, cell] of mine.cells.entries()) {
        const body = {
          source: cell.source,
          kind: cell.kind,
          mode: cell.mode,
          json_output: cell.json_output,
          revision: rev,
        };
        const res = theirs.cells.some((c) => c.id === cell.id)
          ? await api.patchCell(notebookId, cell.id, body)
          : await api.addCell(notebookId, { ...body, index }); // deleted elsewhere: restore it
        rev = res.revision;
      }
      const fresh = await api.getNotebook(notebookId);
      revisionRef.current = fresh.revision;
      conflictRef.current = false;
      // Keep anything typed while this was saving.
      setNotebook({
        ...fresh,
        cells: fresh.cells.map((c) => ({ ...c, ...dirtyCellsRef.current.get(c.id) })),
      });
      setSaveState(dirtyCellsRef.current.size ? 'dirty' : 'saved');
      void flushRef.current?.();
      toast({ tone: 'success', message: 'Your version was saved.' });
    } catch (err) {
      for (const cell of mine.cells) {
        const { source, kind, mode, json_output } = cell;
        dirtyCellsRef.current.set(cell.id, { source, kind, mode, json_output, ...dirtyCellsRef.current.get(cell.id) });
      }
      dirtyTitleRef.current ??= mine.title;
      revisionRef.current = rev;
      conflictRef.current = false;
      setSaveState('offline');
      toast({ tone: 'danger', message: err instanceof Error ? err.message : 'Could not save.' });
    }
  };

  const handleUseTheirs = () => {
    if (!conflictServer) return;
    setNotebook(conflictServer);
    revisionRef.current = conflictServer.revision;
    dirtyCellsRef.current.clear();
    dirtyTitleRef.current = null;
    conflictRef.current = false;
    setConflictServer(null);
    setSaveState('saved');
    toast({ message: 'Loaded server copy.' });
  };

  // Command mode keyboard navigation (outside CodeMirror/inputs)
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (!notebook) return;
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 's') {
        e.preventDefault();
        flushPendingEdits();
        return;
      }
      const target = e.target as HTMLElement | null;
      if (
        target?.tagName === 'INPUT' ||
        target?.tagName === 'TEXTAREA' ||
        target?.tagName === 'SELECT' ||
        target?.closest('.cm-editor')
      ) {
        return;
      }
      const idx = notebook.cells.findIndex((c) => c.id === selectedCellId);
      const selected = idx >= 0 ? notebook.cells[idx] : undefined;
      if (e.key === 'j' || e.key === 'ArrowDown') {
        const next = notebook.cells[Math.min(notebook.cells.length - 1, idx + 1)];
        if (next) setSelectedCellId(next.id);
      } else if (e.key === 'k' || e.key === 'ArrowUp') {
        const prev = notebook.cells[Math.max(0, idx - 1)];
        if (prev) setSelectedCellId(prev.id);
      } else if (e.key === 'a' && !e.metaKey && !e.ctrlKey) {
        handleAddCell('nix', Math.max(0, idx));
      } else if (e.key === 'b' && !e.metaKey && !e.ctrlKey) {
        handleAddCell('nix', idx + 1);
      } else if (e.key === 'm' && selected) {
        scheduleCellPatch(selected.id, { kind: 'markdown' }, true);
      } else if (e.key === 'y' && selected) {
        scheduleCellPatch(selected.id, { kind: 'nix' }, true);
      } else if (e.key === 'Enter' && selected?.kind === 'markdown') {
        setEditingMarkdownIds((s) => new Set(s).add(selected.id));
      } else if (e.key === 'd' && selected) {
        const now = Date.now();
        if (now - lastDKeyRef.current < 500) {
          handleDeleteCell(selected.id);
          lastDKeyRef.current = 0;
        } else {
          lastDKeyRef.current = now;
        }
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [flushPendingEdits, handleAddCell, handleDeleteCell, notebook, scheduleCellPatch, selectedCellId]);

  if (loadError) {
    return (
      <div className="mx-auto max-w-[860px] px-4 py-10">
        <ErrorState
          title="Could not open notebook"
          message={loadError}
          onRetry={loadNotebook}
          action={
            <Button asChild variant="secondary" size="sm">
              <Link href="/app/notebooks">
                Back to notebooks
              </Link>
            </Button>
          }
        />
      </div>
    );
  }

  if (!notebook) {
    return (
      <div className="mx-auto max-w-[860px] px-4 py-10 space-y-4">
        <Skeleton className="h-10 w-1/2" />
        <Skeleton className="h-32 w-full" />
        <Skeleton className="h-32 w-full" />
      </div>
    );
  }

  return (
    <div className="flex flex-col min-h-[calc(100vh-3rem)]">
      {/* Editor toolbar */}
      <div className="sticky top-12 z-20 border-b border-border bg-bg/90 backdrop-blur-md px-4 py-2.5">
        <div className="mx-auto max-w-[1160px] flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2.5 min-w-0 flex-1">
            <Link
              href="/app/notebooks"
              aria-label="Back to notebooks"
              className="text-muted hover:text-text p-1 rounded"
            >
              <ArrowLeft className="h-4 w-4" />
            </Link>
            <input
              type="text"
              aria-label="Notebook title"
              value={notebook.title}
              maxLength={200}
              onChange={(e) => scheduleTitleChange(e.target.value)}
              className="font-display text-lg font-bold bg-transparent text-text outline-none border-b border-transparent focus:border-link min-w-[120px] flex-1 max-w-[360px] truncate"
            />
            <span className="hidden sm:inline-flex items-center gap-1 text-xs text-muted tabular-nums whitespace-nowrap">
              {saveState === 'saved' && (
                <>
                  <Check className="h-3.5 w-3.5 text-success" />
                  Saved
                </>
              )}
              {saveState === 'saving' && 'Saving...'}
              {saveState === 'dirty' && 'Unsaved changes'}
              {saveState === 'offline' && (
                <span className="inline-flex items-center gap-1 text-warning">
                  <CloudOff className="h-3.5 w-3.5" />
                  Offline
                </span>
              )}
              {saveState === 'conflict' && (
                <span className="inline-flex items-center gap-1 text-danger font-medium">
                  <AlertTriangle className="h-3.5 w-3.5" />
                  Conflict
                </span>
              )}
            </span>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <NixpkgsLockControl
              lock={findNotebookNixpkgsLock(notebook.cells)}
              hasNixCell={notebook.cells.some((c) => c.kind === 'nix')}
              onSetPin={handleSetNixpkgsPin}
              onRemovePin={handleRemoveNixpkgsPin}
              onOpenTerminal={isDemo ? undefined : () => void handleOpenPinnedTerminal()}
            />

            <label className="hidden md:inline-flex items-center gap-1.5 text-xs text-muted cursor-pointer">
              <input
                type="checkbox"
                checked={stopOnError}
                onChange={(e) => setStopOnError(e.target.checked)}
                className="accent-[var(--brand-fill)]"
              />
              Stop on error
            </label>

            <Button
              variant="primary"
              size="sm"
              disabled={runningAll || runningCellIds.size > 0 || retryCountdown > 0}
              onClick={handleRunAll}
            >
              <Play className="h-3.5 w-3.5" />
              {runningAll || runningCellIds.size > 0
                ? 'Running...'
                : retryCountdown > 0
                  ? `Wait ${retryCountdown}s`
                  : 'Run all'}
            </Button>

            <ShareNotebookDialog
              notebookId={notebook.id}
              notebookTitle={notebook.title}
            />

            <DropdownMenu.Root>
              <DropdownMenu.Trigger asChild>
                <Button variant="secondary" size="sm">
                  <Download className="h-3.5 w-3.5" />
                  <span className="hidden sm:inline">Export</span>
                </Button>
              </DropdownMenu.Trigger>
              <DropdownMenu.Portal>
                <DropdownMenu.Content
                  align="end"
                  sideOffset={6}
                  className="z-50 min-w-[168px] rounded-[10px] border border-border bg-surface p-1 shadow-xl text-sm panel-surface outline-none focus:outline-none focus-visible:outline-none"
                >
                  <DropdownMenu.Item
                    onSelect={() => handleExport('ipynb')}
                    className="rounded-[6px] px-2.5 py-1.5 cursor-pointer hover:bg-surface outline-none"
                  >
                    Jupyter (.ipynb)
                  </DropdownMenu.Item>
                  <DropdownMenu.Item
                    onSelect={() => handleExport('json')}
                    className="rounded-[6px] px-2.5 py-1.5 cursor-pointer hover:bg-surface outline-none"
                  >
                    Nix Studio (.json)
                  </DropdownMenu.Item>
                  <DropdownMenu.Item
                    onSelect={() => handleExport('nix')}
                    className="rounded-[6px] px-2.5 py-1.5 cursor-pointer hover:bg-surface outline-none"
                  >
                    Nix text (.nix)
                  </DropdownMenu.Item>
                </DropdownMenu.Content>
              </DropdownMenu.Portal>
            </DropdownMenu.Root>

            <DropdownMenu.Root>
              <DropdownMenu.Trigger asChild>
                <Button variant="quiet" size="icon" aria-label="More notebook actions">
                  <MoreHorizontal className="h-4 w-4" />
                </Button>
              </DropdownMenu.Trigger>
              <DropdownMenu.Portal>
                <DropdownMenu.Content
                  align="end"
                  sideOffset={6}
                  className="z-50 min-w-[188px] rounded-[10px] border border-border bg-surface p-1 shadow-xl text-sm panel-surface outline-none focus:outline-none focus-visible:outline-none"
                >
                  <DropdownMenu.Item
                    onSelect={() => flushPendingEdits()}
                    className="rounded-[6px] px-2.5 py-1.5 cursor-pointer hover:bg-surface outline-none"
                  >
                    Save now
                  </DropdownMenu.Item>
                  <DropdownMenu.Item
                    onSelect={handleClearAllOutputs}
                    className="rounded-[6px] px-2.5 py-1.5 cursor-pointer hover:bg-surface outline-none flex items-center gap-2"
                  >
                    <Eraser className="h-3.5 w-3.5" />
                    Clear all outputs
                  </DropdownMenu.Item>
                  <DropdownMenu.Item
                    onSelect={handleDuplicateNotebook}
                    className="rounded-[6px] px-2.5 py-1.5 cursor-pointer hover:bg-surface outline-none flex items-center gap-2"
                  >
                    <Copy className="h-3.5 w-3.5" />
                    Duplicate notebook
                  </DropdownMenu.Item>
                </DropdownMenu.Content>
              </DropdownMenu.Portal>
            </DropdownMenu.Root>
          </div>
        </div>
      </div>

      {/* Main editor layout: outline + cells */}
      <div className="mx-auto w-full max-w-[1160px] flex gap-8 px-4 sm:px-6 py-6">
        {/* Outline (hidden below 1100px) */}
        <aside className="hidden min-[1100px]:block w-[190px] shrink-0">
          <div className="sticky top-[116px] space-y-4">
            <div>
              <h2 className="text-xs font-medium text-muted mb-2">Outline</h2>
              <ol className="space-y-1 text-xs">
                {notebook.cells.map((c, idx) => {
                  const preview =
                    c.source
                      .split('\n')[0]
                      ?.replace(/^#+\s*/, '')
                      .slice(0, 26) || `Empty ${c.kind}`;
                  const active = selectedCellId === c.id;
                  return (
                    <li key={c.id}>
                      <button
                        type="button"
                        onClick={() => {
                          setSelectedCellId(c.id);
                          document
                            .getElementById(`cell-${c.id}`)
                            ?.scrollIntoView({ behavior: 'smooth', block: 'center' });
                        }}
                        className={`w-full text-start flex items-center gap-2 rounded-[6px] px-2 py-1 truncate cursor-pointer ${
                          active
                            ? 'bg-raised text-brand font-medium'
                            : 'text-muted hover:text-text hover:bg-raised/50'
                        }`}
                      >
                        <span className="tabular-nums opacity-70 w-4">{idx + 1}</span>
                        <span className="truncate">{preview}</span>
                      </button>
                    </li>
                  );
                })}
              </ol>
            </div>

            <div className="pt-3 border-t border-border space-y-2 text-xs text-muted">
              <div className="tabular-nums">Revision {notebook.revision}</div>
              <form onSubmit={handleAddTag} className="flex gap-1">
                <Input
                  value={tagDraft}
                  onChange={(e) => setTagDraft(e.target.value)}
                  placeholder="Add tag..."
                  aria-label="Add notebook tag"
                  className="h-7 text-xs px-2"
                />
              </form>
              {notebook.tags.length > 0 && (
                <div className="flex flex-wrap gap-1">
                  {notebook.tags.map((t) => (
                    <button
                      key={t}
                      type="button"
                      onClick={() => handleRemoveTag(t)}
                      title={`Remove tag ${t}`}
                      className="text-[11px] rounded border border-border bg-surface px-1.5 py-0.5 text-muted hover:text-danger cursor-pointer"
                    >
                      {t} ×
                    </button>
                  ))}
                </div>
              )}
            </div>
          </div>
        </aside>

        {/* Cell column (max 860px) */}
        <div className="flex-1 min-w-0 max-w-[860px] space-y-4">
          {runSummary && (
            <div
              role="status"
              className="rounded-[6px] border border-border bg-surface px-4 py-2 text-xs text-text flex items-center justify-between"
            >
              <span className="tabular-nums">{runSummary}</span>
              <button
                type="button"
                onClick={() => setRunSummary(null)}
                className="text-muted hover:text-text"
              >
                Dismiss
              </button>
            </div>
          )}

          {notebook.cells.map((cell, idx) => {
            const isSelected = selectedCellId === cell.id;
            const isRunning = runningCellIds.has(cell.id);
            const isEditingMd = editingMarkdownIds.has(cell.id) || cell.source.trim() === '';
            const bashBlocked = cell.kind === 'bash' && isDemo;
            const fullOutput = cell.outputs.map((o) => o.text).join('');
            const isLongOutput = fullOutput.length > 1200 || fullOutput.split('\n').length > 24;
            const isExpanded = expandedOutputs.has(cell.id);
            const skippedReason = skippedReasons[cell.id];
            const isDefsCell = cell.kind === 'nix' && isDefinitionsCell(cell.source);
            const defNames = isDefsCell ? extractDefinitionNames(cell.source) : [];
            const startedAt = runStartedAt[cell.id];
            const elapsedLabel =
              isRunning && startedAt !== undefined
                ? formatElapsedMs(elapsedNow - startedAt)
                : null;

            return (
              <article
                key={cell.id}
                id={`cell-${cell.id}`}
                onDragOver={(e) => e.preventDefault()}
                onDrop={() => {
                  const fromId = dragCellIdRef.current;
                  dragCellIdRef.current = null;
                  if (fromId && fromId !== cell.id) {
                    handleMoveCell(fromId, idx);
                  }
                }}
                onClick={() => setSelectedCellId(cell.id)}
                className={`group rounded-[12px] border overflow-hidden transition-[border-color,background-color,box-shadow] duration-150 ${
                  isRunning
                    ? 'border-brand/70 bg-surface ring-1 ring-brand/30 shadow-[inset_0_1px_0_var(--panel-highlight)]'
                    : isSelected
                      ? 'border-border-strong bg-surface shadow-[inset_0_1px_0_var(--panel-highlight)]'
                      : 'border-border bg-surface/80 hover:border-border-strong/70'
                }`}
              >
                {/* Cell header */}
                <div className="flex flex-wrap items-center justify-between gap-2 border-b border-border/80 bg-bg/45 px-3 py-1.5 text-xs">
                  <div className="flex items-center gap-2">
                    <span
                      draggable
                      title="Drag to reorder cell"
                      aria-label={`Drag cell ${idx + 1} to reorder`}
                      onDragStart={(e) => {
                        dragCellIdRef.current = cell.id;
                        e.dataTransfer.effectAllowed = 'move';
                        e.dataTransfer.setData('text/plain', cell.id);
                      }}
                      className="hidden sm:inline-flex items-center cursor-grab active:cursor-grabbing text-muted/60 hover:text-text transition-colors"
                    >
                      <GripVertical className="h-3.5 w-3.5" strokeWidth={1.5} aria-hidden="true" />
                    </span>
                    <span
                      className={`font-mono tabular-nums w-8 ${
                        isSelected || isRunning ? 'text-brand font-semibold' : 'text-muted'
                      }`}
                    >
                      [{cell.execution_count ?? ' '}]
                    </span>
                    <select
                      aria-label={`Cell ${idx + 1} language`}
                      value={cell.kind}
                      onChange={(e) =>
                        scheduleCellPatch(cell.id, { kind: e.target.value as CellType }, true)
                      }
                      className="rounded border border-border bg-surface px-1.5 py-0.5 text-xs text-text"
                    >
                      <option value="nix">Nix</option>
                      <option value="bash">Bash</option>
                      <option value="markdown">Markdown</option>
                    </select>

                    {cell.kind === 'nix' && (
                      <>
                        <select
                          aria-label={`Cell ${idx + 1} evaluation mode`}
                          value={cell.mode}
                          onChange={(e) =>
                            scheduleCellPatch(
                              cell.id,
                              { mode: e.target.value as 'eval' | 'instantiate' },
                              true,
                            )
                          }
                          className="rounded border border-border bg-surface px-1.5 py-0.5 text-xs text-text"
                        >
                          <option value="eval">eval</option>
                          <option value="instantiate">instantiate</option>
                        </select>
                        {cell.mode === 'eval' && (
                          <button
                            type="button"
                            onClick={() =>
                              scheduleCellPatch(cell.id, { json_output: !cell.json_output }, true)
                            }
                            aria-pressed={cell.json_output}
                            className={`rounded border px-1.5 py-0.5 text-xs cursor-pointer ${
                              cell.json_output
                                ? 'border-brand text-brand bg-brand/10'
                                : 'border-border text-muted hover:text-text'
                            }`}
                          >
                            JSON {cell.json_output ? 'on' : 'off'}
                          </button>
                        )}
                        {isDefsCell && (
                          <StatusChip
                            tone="teal"
                            title="Shared definitions available to every Nix cell in this notebook, in any order."
                          >
                            Definitions
                          </StatusChip>
                        )}
                      </>
                    )}
                  </div>

                  <div className="flex items-center gap-1">
                    {cell.kind !== 'markdown' && (
                      <Button
                        variant="secondary"
                        size="sm"
                        disabled={isRunning || runningAll || bashBlocked || retryCountdown > 0}
                        onClick={(e) => {
                          e.stopPropagation();
                          handleRunCell(cell.id);
                        }}
                        className="h-7 px-2.5"
                      >
                        <Play className="h-3 w-3" />
                        {isRunning ? elapsedLabel ?? 'Running...' : 'Run'}
                      </Button>
                    )}
                    {cell.kind === 'markdown' && (
                      <Button
                        variant="quiet"
                        size="sm"
                        onClick={(e) => {
                          e.stopPropagation();
                          setEditingMarkdownIds((prev) => {
                            const next = new Set(prev);
                            if (next.has(cell.id)) next.delete(cell.id);
                            else next.add(cell.id);
                            return next;
                          });
                        }}
                        className="h-7 px-2"
                      >
                        {isEditingMd ? 'Preview' : 'Edit'}
                      </Button>
                    )}
                    <div className={`inline-flex items-center gap-0.5 transition-opacity duration-150 ${
                      isSelected ? 'opacity-100' : 'opacity-45 group-hover:opacity-100 focus-within:opacity-100'
                    }`}>
                      <Button
                        variant="quiet"
                        size="icon"
                        className="h-7 w-7"
                        aria-label={`Move cell ${idx + 1} up`}
                        disabled={idx === 0}
                        onClick={(e) => {
                          e.stopPropagation();
                          handleMoveCell(cell.id, idx - 1);
                        }}
                      >
                        <ArrowUp className="h-3.5 w-3.5" strokeWidth={1.5} />
                      </Button>
                      <Button
                        variant="quiet"
                        size="icon"
                        className="h-7 w-7"
                        aria-label={`Move cell ${idx + 1} down`}
                        disabled={idx === notebook.cells.length - 1}
                        onClick={(e) => {
                          e.stopPropagation();
                          handleMoveCell(cell.id, idx + 1);
                        }}
                      >
                        <ArrowDown className="h-3.5 w-3.5" strokeWidth={1.5} />
                      </Button>
                      <Button
                        variant="quiet"
                        size="icon"
                        className="h-7 w-7 hover:text-danger"
                        aria-label={`Delete cell ${idx + 1}`}
                        onClick={(e) => {
                          e.stopPropagation();
                          handleDeleteCell(cell.id);
                        }}
                      >
                        <Trash2 className="h-3.5 w-3.5" strokeWidth={1.5} />
                      </Button>
                    </div>
                  </div>
                </div>

                {isDefsCell && defNames.length > 0 && (
                  <div className="flex flex-wrap items-center gap-1.5 border-b border-border bg-bg/60 px-3 py-1.5 text-[11px] text-muted">
                    <span>Defines:</span>
                    {defNames.map((name) => (
                      <code
                        key={name}
                        className="rounded border border-border bg-surface px-1.5 py-0.5 font-mono text-text"
                      >
                        {name}
                      </code>
                    ))}
                  </div>
                )}

                {/* Cell body */}
                {cell.kind === 'markdown' ? (
                  isEditingMd ? (
                    <CodeCellEditor
                      value={cell.source}
                      language="markdown"
                      ariaLabel={`Markdown cell ${idx + 1}`}
                      onChange={(val) => scheduleCellPatch(cell.id, { source: val })}
                      onSave={flushPendingEdits}
                      onEscape={() =>
                        setEditingMarkdownIds((prev) => {
                          const next = new Set(prev);
                          next.delete(cell.id);
                          return next;
                        })
                      }
                    />
                  ) : (
                    <div
                      onDoubleClick={() =>
                        setEditingMarkdownIds((prev) => new Set(prev).add(cell.id))
                      }
                      className="px-4 py-3 cursor-text"
                    >
                      <SafeMarkdown source={cell.source} />
                    </div>
                  )
                ) : (
                  <CodeCellEditor
                    value={cell.source}
                    language={cell.kind}
                    ariaLabel={`${cell.kind} cell ${idx + 1}`}
                    onChange={(val) => scheduleCellPatch(cell.id, { source: val })}
                    onRun={() => handleRunCell(cell.id)}
                    onRunAndNext={() => handleRunCell(cell.id, true)}
                    onSave={flushPendingEdits}
                    onFocus={() => setSelectedCellId(cell.id)}
                  />
                )}

                {bashBlocked && (
                  <div className="border-t border-warning/25 bg-warning/[0.06] px-3 py-2 text-xs text-warning">
                    Bash needs a signed-in account. Sign in with a member account to run shell
                    cells.
                  </div>
                )}

                {skippedReason && (
                  <div className="border-t border-border bg-raised/60 px-3 py-2 text-xs text-muted">
                    Skipped: {skippedReason}
                  </div>
                )}

                {/* Output area */}
                {cell.kind !== 'markdown' && (cell.outputs.length > 0 || cell.last_run || isRunning) && (
                  <div className="border-t border-border bg-bg px-3.5 py-2.5 space-y-2">
                    {cell.stale && !isRunning && (
                      <p className="flex items-center gap-1.5 text-xs text-warning">
                        <History className="h-3.5 w-3.5 shrink-0" />
                        Out of date: this cell, a definition above it or the lock changed since it
                        ran.
                      </p>
                    )}
                    <div
                      dir="ltr"
                      className={`font-mono text-[13px] leading-relaxed whitespace-pre-wrap break-words no-ligatures select-text cursor-text ${
                        isLongOutput && !isExpanded ? 'max-h-[260px] overflow-hidden' : ''
                      } ${cell.stale && !isRunning ? 'opacity-60' : ''}`}
                    >
                      {isRunning ? (
                        <div className="flex flex-wrap items-center gap-2 font-sans text-xs text-muted">
                          <Clock className="h-3.5 w-3.5 text-brand animate-pulse shrink-0" />
                          <span className="font-mono tabular-nums text-text">
                            {elapsedLabel ?? '0.0 s'}
                          </span>
                          <span>Output appears when the cell finishes</span>
                        </div>
                      ) : (
                        cell.outputs.map((out, oi) => (
                          <span
                            key={oi}
                            className={out.stream === 'stderr' ? 'text-danger' : 'text-text'}
                          >
                            {out.text}
                          </span>
                        ))
                      )}
                    </div>

                    {isLongOutput && (
                      <button
                        type="button"
                        onClick={() =>
                          setExpandedOutputs((prev) => {
                            const next = new Set(prev);
                            if (next.has(cell.id)) next.delete(cell.id);
                            else next.add(cell.id);
                            return next;
                          })
                        }
                        className="text-xs text-link hover:underline cursor-pointer"
                      >
                        {isExpanded ? 'Collapse output' : 'Show all'}
                      </button>
                    )}

                    {(cell.last_run?.timed_out ||
                      cell.last_run?.truncated ||
                      notStoredIds.has(cell.id)) && (
                      <div className="flex flex-wrap gap-3 text-xs text-warning">
                        {cell.last_run?.timed_out && (
                          <span className="inline-flex items-center gap-1">
                            <Clock className="h-3.5 w-3.5" />
                            Timed out
                          </span>
                        )}
                        {cell.last_run?.truncated && <span>Output truncated at server limit</span>}
                        {notStoredIds.has(cell.id) && (
                          <span>Output not saved (cell changed while running)</span>
                        )}
                      </div>
                    )}

                    {(cell.last_run || (!isRunning && fullOutput.length > 0)) && (
                      <div className="flex flex-wrap items-center justify-between gap-2 pt-1.5 border-t border-border/60 text-xs text-muted tabular-nums">
                        <div className="flex items-center gap-3">
                          {cell.last_run && (
                            <>
                              <span
                                className={
                                  cell.last_run.ok ? 'text-success font-medium' : 'text-danger font-medium'
                                }
                              >
                                exit {cell.last_run.exit_code ?? '—'}
                              </span>
                              <span>{formatDurationMs(cell.last_run.duration_ms)}</span>
                              {cell.last_run.runner === 'simulated' ? (
                                <StatusChip
                                  tone="violet"
                                  icon={<FlaskConical className="h-3 w-3" />}
                                  title="Simulated output for a demo account."
                                >
                                  Simulated
                                </StatusChip>
                              ) : (
                                <StatusChip
                                  tone="success"
                                  icon={<Cpu className="h-3 w-3" />}
                                >
                                  Nix
                                </StatusChip>
                              )}
                            </>
                          )}
                        </div>
                        <div className="flex items-center gap-2">
                          {!isRunning && fullOutput.length > 0 && (
                            <CopyButton
                              value={fullOutput}
                              label="Copy output"
                              className="h-7 px-2 text-xs text-muted hover:text-text"
                            />
                          )}
                          {cell.last_run && (
                            <button
                              type="button"
                              onClick={() => handleClearCellOutput(cell.id)}
                              className="text-muted hover:text-text cursor-pointer"
                            >
                              Clear output
                            </button>
                          )}
                        </div>
                      </div>
                    )}
                  </div>
                )}
              </article>
            );
          })}

          {/* Add cell buttons */}
          <div className="flex flex-wrap items-center gap-2 pt-2">
            <Button variant="secondary" size="sm" onClick={() => handleAddCell('nix')}>
              <Plus className="h-3.5 w-3.5" />
              Nix cell
            </Button>
            <Button variant="secondary" size="sm" onClick={() => handleAddCell('bash')}>
              <Plus className="h-3.5 w-3.5" />
              Bash cell
            </Button>
            <Button variant="secondary" size="sm" onClick={() => handleAddCell('markdown')}>
              <Plus className="h-3.5 w-3.5" />
              Markdown
            </Button>
          </div>
        </div>
      </div>

      {/* 409 Conflict Dialog */}
      <Dialog.Root open={Boolean(conflictServer)}>
        <Dialog.Portal>
          <Dialog.Overlay className="fixed inset-0 z-50 bg-black/60 backdrop-blur-[2px]" />
          <Dialog.Content className="fixed left-1/2 top-1/2 z-50 w-[min(640px,calc(100vw-2rem))] -translate-x-1/2 -translate-y-1/2 rounded-[14px] border border-danger/45 bg-surface p-6 shadow-2xl space-y-4 panel-surface outline-none focus:outline-none focus-visible:outline-none">
            <Dialog.Title className="font-display text-lg font-bold text-text flex items-center gap-2">
              <AlertTriangle className="h-5 w-5 text-danger" />
              Notebook changed elsewhere
            </Dialog.Title>
            <p className="text-sm text-muted">
              The server is now at revision{' '}
              <strong className="text-text tabular-nums">{conflictServer?.revision}</strong>. Choose
              which version to keep.
            </p>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
              <div className="rounded-[8px] border border-border bg-surface p-3 space-y-1">
                <div className="font-semibold text-text">Your copy (unsaved)</div>
                <div className="text-muted">Title: {notebook.title}</div>
                <div className="text-muted tabular-nums">{notebook.cells.length} cells</div>
              </div>
              <div className="rounded-[8px] border border-border bg-surface p-3 space-y-1">
                <div className="font-semibold text-text">
                  Server copy (rev {conflictServer?.revision})
                </div>
                <div className="text-muted">Title: {conflictServer?.title}</div>
                <div className="text-muted tabular-nums">{conflictServer?.cells.length} cells</div>
              </div>
            </div>
            <div className="max-h-56 space-y-2 overflow-auto">
              {notebook.cells.map((c, i) => {
                const theirs = conflictServer?.cells.find((t) => t.id === c.id);
                if (theirs && theirs.source === c.source) return null;
                return (
                  <div key={c.id} className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
                    {[
                      [`Cell ${i + 1}, yours`, c.source],
                      [`Cell ${i + 1}, theirs`, theirs ? theirs.source : '(deleted)'],
                    ].map(([label, text]) => (
                      <figure key={label} className="rounded-[8px] border border-border bg-bg p-2">
                        <figcaption className="font-semibold text-text">{label}</figcaption>
                        <pre className="whitespace-pre-wrap break-words font-mono text-muted">{text}</pre>
                      </figure>
                    ))}
                  </div>
                );
              })}
            </div>
            <div className="flex justify-end gap-2">
              <Button variant="secondary" onClick={handleUseTheirs}>
                Use theirs
              </Button>
              <Button variant="primary" onClick={handleKeepMine}>
                Keep mine
              </Button>
            </div>
          </Dialog.Content>
        </Dialog.Portal>
      </Dialog.Root>
    </div>
  );
}
