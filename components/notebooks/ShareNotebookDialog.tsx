'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import * as Dialog from '@radix-ui/react-dialog';
import { ExternalLink, Link2, Share2, Trash2, X } from 'lucide-react';
import { api } from '@/lib/api/client';
import { isApiError } from '@/lib/api/errors';
import { buildSharePath } from '@/lib/projects/helpers';
import { Button, CopyButton } from '@/components/ui/Primitives';
import { useFeedback } from '@/components/providers/Providers';

interface ShareNotebookDialogProps {
  notebookId: string;
  notebookTitle: string;
}

export function ShareNotebookDialog({
  notebookId,
  notebookTitle,
}: ShareNotebookDialogProps) {
  const { toast } = useFeedback();
  const [open, setOpen] = useState(false);
  const [token, setToken] = useState<string | null>(null);
  const [creating, setCreating] = useState(false);
  const [revoking, setRevoking] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const sharePath = token ? buildSharePath(token) : null;
  const shareUrl =
    sharePath && typeof window !== 'undefined'
      ? `${window.location.origin}${sharePath}`
      : sharePath;

  const handleCreate = async () => {
    setCreating(true);
    setErrorMsg(null);
    try {
      const res = await api.createShareLink(notebookId);
      setToken(res.token);
      toast({
        tone: 'success',
        message: 'Share link created. Any earlier link was replaced.',
      });
    } catch (err) {
      setErrorMsg(
        isApiError(err) ? err.message : 'Could not create a share link.',
      );
    } finally {
      setCreating(false);
    }
  };

  const handleRevoke = async () => {
    setRevoking(true);
    setErrorMsg(null);
    try {
      await api.revokeShareLink(notebookId);
      setToken(null);
      toast({ tone: 'info', message: 'Share link turned off.' });
    } catch (err) {
      setErrorMsg(
        isApiError(err) ? err.message : 'Could not turn off the share link.',
      );
    } finally {
      setRevoking(false);
    }
  };

  return (
    <Dialog.Root open={open} onOpenChange={setOpen}>
      <Dialog.Trigger asChild>
        <Button variant="secondary" size="sm">
          <Share2 className="h-3.5 w-3.5" />
          <span className="hidden sm:inline">Share</span>
        </Button>
      </Dialog.Trigger>

      <Dialog.Portal>
        <Dialog.Overlay className="fixed inset-0 z-50 bg-black/55" />
        <Dialog.Content className="fixed left-1/2 top-1/2 z-50 w-[min(480px,calc(100vw-2rem))] -translate-x-1/2 -translate-y-1/2 rounded-[14px] border border-border-strong bg-raised p-5 shadow-2xl space-y-4">
          <div className="flex items-start justify-between gap-3">
            <div>
              <Dialog.Title className="font-display text-lg font-bold text-text flex items-center gap-2">
                <Link2 className="h-4 w-4 text-brand" />
                Share notebook
              </Dialog.Title>
              <Dialog.Description className="mt-1 text-sm text-muted">
                Create a read-only link for{' '}
                <strong className="text-text">{notebookTitle || 'Untitled'}</strong>.
                Creating a link replaces any earlier one.
              </Dialog.Description>
            </div>
            <Dialog.Close asChild>
              <Button variant="quiet" size="icon" aria-label="Close share dialog">
                <X className="h-4 w-4" />
              </Button>
            </Dialog.Close>
          </div>

          {errorMsg && (
            <p
              role="alert"
              className="rounded-[8px] border border-danger/40 bg-danger/10 px-3 py-2 text-xs text-danger"
            >
              {errorMsg}
            </p>
          )}

          {sharePath && shareUrl ? (
            <div className="space-y-3 rounded-[10px] border border-border bg-surface p-3.5">
              <div className="text-xs font-medium text-muted">Active share link</div>
              <div className="flex items-center gap-2">
                <code className="min-w-0 flex-1 truncate rounded-[6px] bg-bg px-2.5 py-1.5 font-mono text-xs text-text select-text">
                  {shareUrl}
                </code>
                <CopyButton value={shareUrl} label="Copy" />
              </div>
              <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
                <Link
                  href={sharePath}
                  target="_blank"
                  rel="noreferrer"
                  className="inline-flex items-center gap-1 text-xs text-link hover:underline"
                >
                  Open shared view
                  <ExternalLink className="h-3 w-3" />
                </Link>
                <span className="text-[11px] text-muted">
                  Copy this link now; the server does not list it again.
                </span>
              </div>
            </div>
          ) : (
            <p className="rounded-[8px] border border-border bg-surface px-3 py-3 text-xs text-muted">
              Anyone with the link can read the notebook cells and copy them into
              their own account.
            </p>
          )}

          <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
            <Button
              variant="danger"
              size="sm"
              disabled={creating || revoking}
              onClick={() => void handleRevoke()}
            >
              <Trash2 className="h-3.5 w-3.5" />
              {revoking ? 'Turning off...' : 'Turn link off'}
            </Button>

            <div className="flex items-center gap-2">
              <Dialog.Close asChild>
                <Button variant="quiet" size="sm">
                  Close
                </Button>
              </Dialog.Close>
              <Button
                variant="primary"
                size="sm"
                disabled={creating || revoking}
                onClick={() => void handleCreate()}
              >
                <Share2 className="h-3.5 w-3.5" />
                {creating ? 'Creating...' : token ? 'Replace link' : 'Create link'}
              </Button>
            </div>
          </div>
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  );
}
