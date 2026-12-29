'use client';

import React, { useCallback, useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import { Activity, Cpu, HardDrive, RefreshCw } from 'lucide-react';
import { api } from '@/lib/api/client';
import type { WorkspaceStatOut } from '@/lib/api/types';
import { Button, Skeleton, StatusChip } from '@/components/ui/Primitives';
import { getWorkspaceErrorInfo } from '@/lib/workspace/helpers';

const POLL_INTERVAL_MS = 5_000;

interface WorkspaceMonitorProps {
  selectedSandbox?: string;
}

export function WorkspaceMonitor({ selectedSandbox }: WorkspaceMonitorProps) {
  const [stats, setStats] = useState<WorkspaceStatOut[]>([]);
  const [loading, setLoading] = useState(true);
  const [errorInfo, setErrorInfo] = useState<{
    isForbidden: boolean;
    message: string;
  } | null>(null);
  const [retryTick, setRetryTick] = useState(0);

  const timerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const clearTimer = useCallback(() => {
    if (timerRef.current !== null) {
      clearTimeout(timerRef.current);
      timerRef.current = null;
    }
  }, []);

  useEffect(() => {
    let cancelled = false;
    let inFlight = false;
    let stoppedByForbidden = false;

    const scheduleNext = () => {
      clearTimer();
      if (
        cancelled ||
        stoppedByForbidden ||
        typeof document === 'undefined' ||
        document.visibilityState !== 'visible'
      ) {
        return;
      }
      timerRef.current = setTimeout(() => {
        void poll();
      }, POLL_INTERVAL_MS);
    };

    const poll = async () => {
      if (
        cancelled ||
        stoppedByForbidden ||
        inFlight ||
        (typeof document !== 'undefined' && document.visibilityState !== 'visible')
      ) {
        return;
      }

      inFlight = true;
      try {
        const data = await api.getWorkspaceStats();
        if (cancelled) return;
        setStats(data);
        setErrorInfo(null);
      } catch (err) {
        if (cancelled) return;
        const info = getWorkspaceErrorInfo(err);
        setErrorInfo(info);
        if (info.isForbidden) {
          stoppedByForbidden = true;
        }
      } finally {
        inFlight = false;
        if (!cancelled) {
          setLoading(false);
          scheduleNext();
        }
      }
    };

    const onVisibilityChange = () => {
      if (document.visibilityState === 'visible') {
        clearTimer();
        void poll();
      } else {
        clearTimer();
      }
    };

    if (typeof document !== 'undefined') {
      document.addEventListener('visibilitychange', onVisibilityChange);
      if (document.visibilityState === 'visible') {
        void poll();
      } else {
        void Promise.resolve().then(() => {
          if (!cancelled) setLoading(false);
        });
      }
    }

    return () => {
      cancelled = true;
      clearTimer();
      if (typeof document !== 'undefined') {
        document.removeEventListener('visibilitychange', onVisibilityChange);
      }
    };
  }, [clearTimer, retryTick]);

  return (
    <section
      aria-label="Sandbox resource monitor"
      className="panel-surface rounded-[14px] border border-border p-4 space-y-3"
    >
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <Activity className="h-4 w-4 text-brand" strokeWidth={1.5} />
          <h2 className="font-display text-sm font-bold text-text">Monitor</h2>
        </div>
        <span className="inline-flex items-center gap-1.5 text-[11px] font-mono text-muted">
          {!errorInfo && stats.length > 0 && (
            <span className="h-1.5 w-1.5 rounded-full bg-success nix-status-dot" aria-hidden="true" />
          )}
          5s live poll
        </span>
      </div>

      {loading ? (
        <div className="space-y-2" aria-busy="true">
          <Skeleton className="h-16 w-full" />
          <Skeleton className="h-16 w-full" />
        </div>
      ) : errorInfo ? (
        <div
          role="alert"
          className="rounded-[8px] border border-danger/30 bg-danger/[0.06] p-3 text-xs space-y-2"
        >
          <p className="text-danger">{errorInfo.message}</p>
          <div className="flex items-center gap-2">
            {errorInfo.isForbidden ? (
              <Button asChild variant="primary" size="sm">
                <Link href="/sign-in?next=%2Fapp%2Fterminal">Sign in</Link>
              </Button>
            ) : (
              <Button
                variant="secondary"
                size="sm"
                onClick={() => {
                  setLoading(true);
                  setRetryTick((n) => n + 1);
                }}
              >
                <RefreshCw className="h-3.5 w-3.5" />
                Retry
              </Button>
            )}
          </div>
        </div>
      ) : stats.length === 0 ? (
        <p className="rounded-[8px] border border-border bg-bg/60 px-3 py-4 text-xs text-muted text-center">
          No running sandboxes right now. Open a terminal session to view CPU and memory stats.
        </p>
      ) : (
        <ul className="space-y-2">
          {stats.map((item) => {
            const isSelected = selectedSandbox === item.sandbox;
            return (
              <li
                key={item.sandbox}
                className={`rounded-[8px] border px-3 py-2.5 text-xs space-y-2 ${
                  isSelected
                    ? 'border-brand/50 bg-raised/50'
                    : 'border-border bg-bg/60'
                }`}
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="font-mono font-semibold text-text truncate">
                    {item.sandbox}
                  </span>
                  <StatusChip tone={isSelected ? 'brand' : 'muted'}>
                    {item.processes} proc
                  </StatusChip>
                </div>
                <dl className="grid grid-cols-2 gap-2 tabular-nums">
                  <div className="flex items-center gap-1.5 text-muted">
                    <Cpu className="h-3.5 w-3.5 shrink-0 text-teal" />
                    <dt className="sr-only">CPU</dt>
                    <dd className="text-text font-mono truncate" title={`CPU: ${item.cpu}`}>
                      {item.cpu}
                    </dd>
                  </div>
                  <div className="flex items-center gap-1.5 text-muted">
                    <HardDrive className="h-3.5 w-3.5 shrink-0 text-link" />
                    <dt className="sr-only">Memory</dt>
                    <dd
                      className="text-text font-mono truncate"
                      title={`Memory: ${item.memory} (${item.memory_percent})`}
                    >
                      {item.memory} ({item.memory_percent})
                    </dd>
                  </div>
                </dl>
              </li>
            );
          })}
        </ul>
      )}
    </section>
  );
}
