'use client';

import React, { useState } from 'react';
import * as Dialog from '@radix-ui/react-dialog';
import { AlertTriangle, X } from 'lucide-react';
import { Button, Input } from '@/components/ui/Primitives';
import type { SandboxSize } from '@/lib/api/types';
import { SANDBOX_NAME_RE, SANDBOX_SIZES, getWorkspaceErrorInfo } from '@/lib/workspace/helpers';

interface SandboxUpsertDialogProps {
  open: boolean;
  mode: 'create' | 'resize';
  initialSandbox?: string;
  onOpenChange: (open: boolean) => void;
  onSubmit: (sandbox: string, size: SandboxSize) => Promise<void>;
}

export function SandboxUpsertDialog({
  open,
  mode,
  initialSandbox = '',
  onOpenChange,
  onSubmit,
}: SandboxUpsertDialogProps) {
  const [name, setName] = useState(initialSandbox);
  const [size, setSize] = useState<SandboxSize>('standard');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleOpenChange = (nextOpen: boolean) => {
    if (nextOpen) {
      setName(initialSandbox);
      setSize('standard');
      setError(null);
    }
    onOpenChange(nextOpen);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = mode === 'resize' ? initialSandbox : name.trim();
    if (!SANDBOX_NAME_RE.test(trimmed)) {
      setError('Use letters, digits, hyphens or underscores (1–32 characters, starting with a letter or digit).');
      return;
    }

    setSubmitting(true);
    setError(null);
    try {
      await onSubmit(trimmed, size);
      onOpenChange(false);
    } catch (err) {
      setError(getWorkspaceErrorInfo(err).message);
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <Dialog.Root open={open} onOpenChange={handleOpenChange}>
      <Dialog.Portal>
        <Dialog.Overlay className="fixed inset-0 z-50 bg-black/55 backdrop-blur-[2px]" />
        <Dialog.Content className="panel-surface fixed left-1/2 top-1/2 z-50 w-[min(460px,calc(100vw-2rem))] -translate-x-1/2 -translate-y-1/2 rounded-[14px] border border-border bg-surface p-5 shadow-2xl outline-none focus:outline-none focus-visible:outline-none">
          <div className="flex items-start justify-between gap-3">
            <div>
              <Dialog.Title className="font-display text-lg font-bold text-text">
                {mode === 'resize' ? `Resize sandbox “${initialSandbox}”` : 'New sandbox'}
              </Dialog.Title>
              <Dialog.Description className="mt-1 text-sm text-muted">
                {mode === 'resize'
                  ? 'Choose a new size for this sandbox.'
                  : 'Create an isolated Nix sandbox with its own /root filesystem and packages.'}
              </Dialog.Description>
            </div>
            <Dialog.Close asChild>
              <Button variant="quiet" size="icon" aria-label="Close dialog">
                <X className="h-4 w-4" />
              </Button>
            </Dialog.Close>
          </div>

          <form onSubmit={handleSubmit} className="mt-4 space-y-4">
            {mode === 'create' && (
              <div>
                <label
                  htmlFor="sandbox-name-input"
                  className="block text-xs font-medium text-text mb-1.5"
                >
                  Sandbox name
                </label>
                <Input
                  id="sandbox-name-input"
                  value={name}
                  onChange={(e) => {
                    setName(e.target.value);
                    setError(null);
                  }}
                  placeholder="dev"
                  maxLength={32}
                  autoFocus
                  aria-invalid={error ? 'true' : undefined}
                />
              </div>
            )}

            <fieldset className="space-y-2">
              <legend className="text-xs font-medium text-text mb-1">Size</legend>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                {SANDBOX_SIZES.map((opt) => {
                  const selected = size === opt.id;
                  return (
                    <label
                      key={opt.id}
                      className={`flex flex-col rounded-[8px] border p-2.5 cursor-pointer transition-colors ${
                        selected
                          ? 'border-brand bg-brand/10 text-text'
                          : 'border-border bg-surface text-muted hover:border-border-strong hover:text-text'
                      }`}
                    >
                      <input
                        type="radio"
                        name="sandbox-size"
                        value={opt.id}
                        checked={selected}
                        onChange={() => setSize(opt.id)}
                        className="sr-only"
                      />
                      <span className="text-xs font-semibold text-text">{opt.label}</span>
                      <span className="mt-0.5 text-[11px] text-muted leading-snug">{opt.spec}</span>
                    </label>
                  );
                })}
              </div>
            </fieldset>

            {error && (
              <p role="alert" className="text-xs text-danger">
                {error}
              </p>
            )}

            <div className="flex justify-end gap-2 pt-2">
              <Dialog.Close asChild>
                <Button variant="secondary" size="sm" disabled={submitting}>
                  Cancel
                </Button>
              </Dialog.Close>
              <Button variant="primary" size="sm" type="submit" disabled={submitting}>
                {submitting
                  ? mode === 'resize'
                    ? 'Resizing...'
                    : 'Creating...'
                  : mode === 'resize'
                    ? 'Resize sandbox'
                    : 'Create sandbox'}
              </Button>
            </div>
          </form>
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  );
}

interface SandboxDeleteDialogProps {
  sandbox: string | null;
  onOpenChange: (open: boolean) => void;
  onConfirm: (sandbox: string) => Promise<void>;
}

export function SandboxDeleteDialog({
  sandbox,
  onOpenChange,
  onConfirm,
}: SandboxDeleteDialogProps) {
  const [deleting, setDeleting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleConfirm = async () => {
    if (!sandbox) return;
    setDeleting(true);
    setError(null);
    try {
      await onConfirm(sandbox);
      onOpenChange(false);
    } catch (err) {
      setError(getWorkspaceErrorInfo(err).message);
    } finally {
      setDeleting(false);
    }
  };

  return (
    <Dialog.Root
      open={Boolean(sandbox)}
      onOpenChange={(next) => {
        if (!deleting) {
          setError(null);
          onOpenChange(next);
        }
      }}
    >
      <Dialog.Portal>
        <Dialog.Overlay className="fixed inset-0 z-50 bg-black/55 backdrop-blur-[2px]" />
        <Dialog.Content className="panel-surface fixed left-1/2 top-1/2 z-50 w-[min(420px,calc(100vw-2rem))] -translate-x-1/2 -translate-y-1/2 rounded-[14px] border border-danger/35 bg-surface p-5 shadow-2xl outline-none focus:outline-none focus-visible:outline-none">
          <div className="flex items-start gap-3">
            <AlertTriangle className="h-5 w-5 text-danger shrink-0 mt-0.5" />
            <div>
              <Dialog.Title className="font-display text-lg font-bold text-text">
                Delete sandbox “{sandbox}”?
              </Dialog.Title>
              <Dialog.Description className="mt-1.5 text-sm text-muted">
                This permanently erases all files in <code className="font-mono">/root</code> and
                all installed packages in <strong className="text-text">{sandbox}</strong>, and
                closes its terminal sessions.
              </Dialog.Description>
            </div>
          </div>

          {error && (
            <p role="alert" className="mt-3 text-xs text-danger">
              {error}
            </p>
          )}

          <div className="mt-5 flex justify-end gap-2">
            <Dialog.Close asChild>
              <Button variant="secondary" size="sm" disabled={deleting}>
                Cancel
              </Button>
            </Dialog.Close>
            <Button variant="danger" size="sm" onClick={handleConfirm} disabled={deleting}>
              {deleting ? 'Deleting...' : 'Delete sandbox'}
            </Button>
          </div>
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  );
}
