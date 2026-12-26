'use client';

import React, { useMemo, useState } from 'react';
import Link from 'next/link';
import { useQuery } from '@tanstack/react-query';
import { Box, RefreshCw } from 'lucide-react';
import { api } from '@/lib/api/client';
import { Button, Input, Skeleton } from '@/components/ui/Primitives';
import {
  DEFAULT_INSTALLABLE,
  INSTALLABLE_QUICK_PICKS,
  getWorkspaceErrorInfo,
  resolveInstallable,
  serializeBuildData,
} from '@/lib/workspace/helpers';

interface WorkspaceBuildPickerProps {
  kind: 'closure' | 'derivation';
  label?: string;
  compact?: boolean;
  disabled?: boolean;
  returnPath?: string;
  onLoaded: (
    jsonText: string,
    meta: { sandbox: string; installable: string },
  ) => void | Promise<void>;
}

export function WorkspaceBuildPicker({
  kind,
  label = 'Analyse my build',
  compact = false,
  disabled = false,
  returnPath = '/app/closures',
  onLoaded,
}: WorkspaceBuildPickerProps) {
  const [selectedSandbox, setSelectedSandbox] = useState('');
  const [installable, setInstallable] = useState(DEFAULT_INSTALLABLE);
  const [fetching, setFetching] = useState(false);
  const [actionError, setActionError] = useState<{
    isForbidden: boolean;
    message: string;
  } | null>(null);

  const sandboxesQuery = useQuery({
    queryKey: ['workspace', 'sandboxes'],
    queryFn: api.listSandboxes,
    retry: false,
  });

  const sandboxes = useMemo(
    () => sandboxesQuery.data ?? [],
    [sandboxesQuery.data],
  );

  const activeSandbox =
    selectedSandbox && sandboxes.includes(selectedSandbox)
      ? selectedSandbox
      : sandboxes[0] ?? '';

  const listError = sandboxesQuery.error
    ? getWorkspaceErrorInfo(sandboxesQuery.error)
    : null;

  const handleLoad = async (e?: React.FormEvent) => {
    e?.preventDefault();
    if (!activeSandbox || fetching || disabled) return;
    const resolved = resolveInstallable(installable);
    setFetching(true);
    setActionError(null);
    try {
      const res =
        kind === 'closure'
          ? await api.analyseWorkspaceClosure({
              sandbox: activeSandbox,
              installable: resolved,
            })
          : await api.analyseWorkspaceDerivation({
              sandbox: activeSandbox,
              installable: resolved,
            });
      const jsonText = serializeBuildData(res.data);
      await onLoaded(jsonText, { sandbox: activeSandbox, installable: resolved });
    } catch (err) {
      setActionError(getWorkspaceErrorInfo(err));
    } finally {
      setFetching(false);
    }
  };

  if (sandboxesQuery.isLoading) {
    return (
      <div className="space-y-2" aria-busy="true">
        <Skeleton className="h-9 w-full" />
      </div>
    );
  }

  if (listError) {
    return (
      <div
        role="alert"
        className="rounded-[8px] border border-danger/40 bg-bg px-3 py-2.5 text-xs space-y-2"
      >
        <p className="text-danger">{listError.message}</p>
        {listError.isForbidden ? (
          <Button asChild variant="primary" size="sm">
            <Link href={`/sign-in?next=${encodeURIComponent(returnPath)}`}>Sign in</Link>
          </Button>
        ) : (
          <Button
            variant="secondary"
            size="sm"
            onClick={() => void sandboxesQuery.refetch()}
          >
            <RefreshCw className="h-3.5 w-3.5" />
            Retry
          </Button>
        )}
      </div>
    );
  }

  if (sandboxes.length === 0) {
    return (
      <div className="flex flex-wrap items-center justify-between gap-2 rounded-[8px] border border-border bg-bg px-3 py-2.5 text-xs text-muted">
        <span>No sandboxes yet. Create one in Terminal first to inspect a build.</span>
        <Button asChild variant="secondary" size="sm">
          <Link href="/app/terminal">Open terminal</Link>
        </Button>
      </div>
    );
  }

  return (
    <div className="space-y-2">
      <div
        className={`flex flex-wrap items-center gap-2 ${
          compact ? 'flex-col items-stretch sm:flex-row sm:items-center' : ''
        }`}
      >
        <div className="flex items-center gap-1.5 min-w-[140px]">
          <Box className="h-3.5 w-3.5 text-brand shrink-0" />
          <select
            aria-label="Sandbox for build analysis"
            value={activeSandbox}
            onChange={(e) => {
              setSelectedSandbox(e.target.value);
              setActionError(null);
            }}
            disabled={fetching || disabled}
            className="h-9 flex-1 rounded-[6px] border border-border-strong bg-surface px-2.5 text-xs font-mono text-text disabled:opacity-50"
          >
            {sandboxes.map((sb) => (
              <option key={sb} value={sb}>
                {sb}
              </option>
            ))}
          </select>
        </div>

        <Input
          aria-label="Installable"
          value={installable}
          onChange={(e) => {
            setInstallable(e.target.value);
            setActionError(null);
          }}
          onKeyDown={(e) => {
            if (e.key === 'Enter') {
              e.preventDefault();
              void handleLoad();
            }
          }}
          placeholder="./result or path:/root/project#default"
          disabled={fetching || disabled}
          className={`font-mono text-xs ${compact ? 'flex-1 min-w-[120px]' : 'flex-1 min-w-[180px]'}`}
        />

        <Button
          variant="primary"
          size={compact ? 'sm' : 'md'}
          disabled={fetching || disabled || !activeSandbox}
          onClick={() => void handleLoad()}
        >
          {fetching ? 'Loading build...' : label}
        </Button>
      </div>

      <div className="flex flex-wrap items-center gap-1.5 text-[11px] text-muted">
        <span>Quick picks:</span>
        {INSTALLABLE_QUICK_PICKS.map((pick) => {
          const isSelected = installable.trim() === pick.value;
          return (
            <button
              key={pick.value}
              type="button"
              disabled={fetching || disabled}
              onClick={() => {
                setInstallable(pick.value);
                setActionError(null);
              }}
              className={`rounded-[6px] border px-2 py-0.5 transition-colors cursor-pointer disabled:opacity-50 ${
                isSelected
                  ? 'border-brand bg-brand/10 text-brand'
                  : 'border-border bg-surface text-muted hover:text-text hover:bg-raised'
              }`}
            >
              <code className="font-mono">{pick.value}</code> ({pick.label})
            </button>
          );
        })}
        <span className="hidden sm:inline">
          · Also accepts flake references like <code className="font-mono">path:/root/project#default</code>
        </span>
      </div>

      {actionError && (
        <div
          role="alert"
          className="flex flex-wrap items-center justify-between gap-2 rounded-[6px] border border-danger/40 bg-bg px-3 py-2 text-xs text-danger"
        >
          <span>{actionError.message}</span>
          {actionError.isForbidden && (
            <Button asChild variant="primary" size="sm">
              <Link href={`/sign-in?next=${encodeURIComponent(returnPath)}`}>Sign in</Link>
            </Button>
          )}
        </div>
      )}
    </div>
  );
}
