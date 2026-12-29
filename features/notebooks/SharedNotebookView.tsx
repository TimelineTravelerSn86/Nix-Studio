'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useQuery } from '@tanstack/react-query';
import { ArrowLeft, CopyPlus, Cpu, FileText, Terminal } from 'lucide-react';
import { api } from '@/lib/api/client';
import { isApiError } from '@/lib/api/errors';
import { buildSharePath } from '@/lib/projects/helpers';
import {
  Button,
  CopyButton,
  ErrorState,
  Skeleton,
  StatusChip,
} from '@/components/ui/Primitives';
import { SafeMarkdown } from '@/components/ui/SafeMarkdown';
import { useFeedback } from '@/components/providers/Providers';

export function SharedNotebookView({ token }: { token: string }) {
  const router = useRouter();
  const { toast } = useFeedback();
  const [copying, setCopying] = useState(false);

  const sharedQuery = useQuery({
    queryKey: ['shared', token],
    queryFn: () => api.getSharedNotebook(token),
    retry: false,
  });

  const handleCopyToAccount = async () => {
    setCopying(true);
    try {
      const res = await api.copySharedNotebook(token);
      toast({ tone: 'success', message: 'Copied notebook into your account.' });
      router.push(`/app/notebooks/${encodeURIComponent(res.notebook_id)}`);
    } catch (err) {
      if (isApiError(err) && err.status === 401) {
        router.push(`/sign-in?next=${encodeURIComponent(buildSharePath(token))}`);
        return;
      }
      toast({
        tone: 'danger',
        message: isApiError(err) ? err.message : 'Could not copy this notebook.',
      });
    } finally {
      setCopying(false);
    }
  };

  if (sharedQuery.isLoading) {
    return (
      <div className="mx-auto max-w-[920px] px-4 sm:px-6 py-12 space-y-4">
        <Skeleton className="h-9 w-2/3" />
        <Skeleton className="h-32 w-full" />
        <Skeleton className="h-32 w-full" />
      </div>
    );
  }

  if (sharedQuery.isError || !sharedQuery.data) {
    const err = sharedQuery.error;
    const message = isApiError(err)
      ? err.status === 404
        ? 'This shared notebook link is invalid or has been turned off.'
        : err.message
      : 'Could not load this shared notebook.';
    return (
      <div className="mx-auto max-w-[760px] px-4 sm:px-6 py-16 space-y-6">
        <ErrorState title="Shared notebook unavailable" message={message} />
        <Button asChild variant="secondary" size="sm">
          <Link href="/">
            <ArrowLeft className="h-3.5 w-3.5" />
            Back to home
          </Link>
        </Button>
      </div>
    );
  }

  const shared = sharedQuery.data;

  return (
    <div className="mx-auto max-w-[920px] px-4 sm:px-6 py-10 space-y-6">
      <header className="flex flex-wrap items-start justify-between gap-4 border-b border-border pb-6">
        <div className="space-y-2 min-w-0">
          <div className="flex flex-wrap items-center gap-2">
            <StatusChip tone="teal">Shared notebook</StatusChip>
            <span className="text-xs text-muted tabular-nums">
              {shared.cells.length} {shared.cells.length === 1 ? 'cell' : 'cells'}
            </span>
          </div>
          <h1 className="font-display text-3xl font-bold tracking-[-0.02em] text-text break-words">
            {shared.title || 'Untitled notebook'}
          </h1>
          <p className="text-sm text-muted">
            Read-only snapshot. Copy it into your account to edit and run cells.
          </p>
        </div>

        <Button
          variant="primary"
          disabled={copying}
          onClick={() => void handleCopyToAccount()}
        >
          <CopyPlus className="h-4 w-4" />
          {copying ? 'Copying...' : 'Copy to my notebooks'}
        </Button>
      </header>

      <div className="space-y-4">
        {shared.cells.map((cell, idx) => (
          <article
            key={idx}
            className="panel-surface rounded-[10px] border border-border bg-surface overflow-hidden"
          >
            <div className="flex items-center justify-between gap-2 border-b border-border bg-raised/35 px-3.5 py-2 text-xs">
              <div className="flex items-center gap-2">
                <span className="font-mono tabular-nums text-muted">[{idx + 1}]</span>
                {cell.kind === 'nix' ? (
                  <StatusChip tone="success" icon={<Cpu className="h-3 w-3" />}>
                    Nix
                  </StatusChip>
                ) : cell.kind === 'bash' ? (
                  <StatusChip tone="teal" icon={<Terminal className="h-3 w-3" />}>
                    Bash
                  </StatusChip>
                ) : (
                  <StatusChip tone="muted" icon={<FileText className="h-3 w-3" />}>
                    Markdown
                  </StatusChip>
                )}
                {cell.kind === 'nix' && (
                  <span className="font-mono text-[11px] text-muted">
                    {cell.mode}
                    {cell.json_output ? ' · JSON' : ''}
                  </span>
                )}
              </div>
              {cell.kind !== 'markdown' && (
                <CopyButton
                  value={cell.source}
                  label="Copy"
                  className="h-6 px-2 text-xs text-muted hover:text-text"
                />
              )}
            </div>

            {cell.kind === 'markdown' ? (
              <div className="px-4 py-3">
                <SafeMarkdown source={cell.source} />
              </div>
            ) : (
              <pre
                dir="ltr"
                className="overflow-x-auto bg-bg/50 px-4 py-3 font-mono text-[13px] leading-relaxed text-text no-ligatures select-text"
              >
                <code>{cell.source}</code>
              </pre>
            )}
          </article>
        ))}
      </div>
    </div>
  );
}
