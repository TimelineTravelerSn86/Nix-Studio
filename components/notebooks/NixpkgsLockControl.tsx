'use client';

import React, { useState } from 'react';
import * as Popover from '@radix-ui/react-popover';
import { Lock, GitBranch, Trash2 } from 'lucide-react';
import { Button, Input, StatusChip } from '@/components/ui/Primitives';
import {
  classifyNixpkgsRef,
  describeNixpkgsRefKind,
  type NixpkgsLockInfo,
} from '@/lib/notebooks/nixCells';

interface NixpkgsLockControlProps {
  lock: NixpkgsLockInfo | null;
  hasNixCell: boolean;
  onSetPin: (ref: string) => { error?: string };
  onRemovePin: () => void;
}

export function NixpkgsLockControl({
  lock,
  hasNixCell,
  onSetPin,
  onRemovePin,
}: NixpkgsLockControlProps) {
  const [open, setOpen] = useState(false);
  const [draft, setDraft] = useState('');
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const handleOpenChange = (next: boolean) => {
    setOpen(next);
    if (next) {
      setDraft(lock?.ref ?? '');
      setErrorMsg(null);
    }
  };

  const draftKind = classifyNixpkgsRef(draft);
  const lockLabel = lock ? describeNixpkgsRefKind(lock.kind) : null;
  const shortRef =
    lock && lock.kind === 'commit' ? `${lock.ref.slice(0, 7)}…` : lock?.ref;

  const handleApply = (e: React.FormEvent) => {
    e.preventDefault();
    const res = onSetPin(draft);
    if (res.error) {
      setErrorMsg(res.error);
      return;
    }
    setErrorMsg(null);
    setOpen(false);
  };

  const handleRemove = () => {
    onRemovePin();
    setErrorMsg(null);
    setOpen(false);
  };

  return (
    <Popover.Root open={open} onOpenChange={handleOpenChange}>
      <Popover.Trigger asChild>
        <button
          type="button"
          aria-label={
            lock
              ? `nixpkgs pin: ${lock.ref} (${lockLabel})`
              : 'Pin nixpkgs version for this notebook'
          }
          className="inline-flex items-center gap-1.5 rounded-[6px] border border-border bg-surface px-2 py-1 text-xs hover:bg-raised transition-colors cursor-pointer whitespace-nowrap"
        >
          {lock?.kind === 'commit' ? (
            <Lock className="h-3.5 w-3.5 text-success shrink-0" />
          ) : lock?.kind === 'branch' ? (
            <GitBranch className="h-3.5 w-3.5 text-warning shrink-0" />
          ) : (
            <Lock className="h-3.5 w-3.5 text-muted shrink-0" />
          )}
          <span className="font-mono text-text">
            {lock ? `nixpkgs: ${shortRef}` : 'Pin nixpkgs'}
          </span>
          {lock && (
            <span
              className={`hidden sm:inline rounded-full px-1.5 py-0.5 text-[10px] font-medium ${
                lock.kind === 'commit'
                  ? 'bg-success/15 text-success'
                  : 'bg-warning/15 text-warning'
              }`}
            >
              {lockLabel}
            </span>
          )}
        </button>
      </Popover.Trigger>

      <Popover.Portal>
        <Popover.Content
          align="end"
          sideOffset={6}
          className="z-50 w-[340px] max-w-[calc(100vw-2rem)] rounded-[10px] border border-border-strong bg-raised p-4 shadow-xl space-y-3"
        >
          <div className="space-y-1">
            <div className="flex items-center justify-between gap-2">
              <h3 className="font-display text-sm font-bold text-text">nixpkgs lock</h3>
              {lock && (
                <StatusChip tone={lock.kind === 'commit' ? 'success' : 'warning'}>
                  {lockLabel}
                </StatusChip>
              )}
            </div>
            <p className="text-xs text-muted leading-relaxed">
              Stored as <code className="font-mono text-text"># nixpkgs: &lt;ref&gt;</code> on the
              first line of the first Nix cell. Applies to every Nix cell in this notebook.
            </p>
          </div>

          {!hasNixCell ? (
            <p className="rounded-[6px] border border-border bg-surface px-3 py-2 text-xs text-muted">
              Add a Nix cell first to pin nixpkgs.
            </p>
          ) : (
            <form onSubmit={handleApply} className="space-y-2.5">
              <div className="space-y-1.5">
                <label
                  htmlFor="nixpkgs-lock-input"
                  className="block text-xs font-medium text-text"
                >
                  40-character commit or nixos-YY.MM branch
                </label>
                <Input
                  id="nixpkgs-lock-input"
                  value={draft}
                  onChange={(e) => {
                    setDraft(e.target.value);
                    setErrorMsg(null);
                  }}
                  placeholder="nixos-24.11 or 40-char commit SHA"
                  className="font-mono text-xs h-8"
                  autoComplete="off"
                  spellCheck={false}
                />
                {draft.trim().length > 0 && (
                  <div className="text-[11px]">
                    {draftKind === 'commit' ? (
                      <span className="text-success font-medium">
                        Valid 40-character commit (locked)
                      </span>
                    ) : draftKind === 'branch' ? (
                      <span className="text-warning font-medium">
                        Branch name (moves over time)
                      </span>
                    ) : (
                      <span className="text-muted">
                        Use a 40-character hex commit or nixos-YY.MM branch name.
                      </span>
                    )}
                  </div>
                )}
              </div>

              {errorMsg && (
                <p role="alert" className="text-xs text-danger">
                  {errorMsg}
                </p>
              )}

              <div className="flex items-center justify-between gap-2 pt-1">
                {lock ? (
                  <Button type="button" variant="quiet" size="sm" onClick={handleRemove}>
                    <Trash2 className="h-3.5 w-3.5" />
                    Remove pin
                  </Button>
                ) : (
                  <span />
                )}
                <Button type="submit" variant="primary" size="sm">
                  Set pin
                </Button>
              </div>
            </form>
          )}
        </Popover.Content>
      </Popover.Portal>
    </Popover.Root>
  );
}
