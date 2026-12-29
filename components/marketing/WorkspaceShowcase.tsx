'use client';

import React from 'react';
import Link from 'next/link';
import {
  ArrowRight,
  Cpu,
  FileCode2,
  GitBranch,
  KeyRound,
  Lock,
  Terminal,
} from 'lucide-react';
import { Button, CopyButton, StatusChip } from '@/components/ui/Primitives';

const WORKSPACE_ROWS = [
  {
    name: 'sandbox-main',
    meta: 'NixOS · persistent /root',
    status: 'Ready',
    dotClass: 'bg-success nix-status-dot',
    icon: Terminal,
  },
  {
    name: 'hello-2.12.3.drv',
    meta: 'Closure graph · analysed',
    status: '38.4 MiB',
    dotClass: 'bg-brand-fill',
    icon: Cpu,
  },
  {
    name: 'flake.lock',
    meta: 'Pinned nixpkgs commit',
    status: 'Locked',
    dotClass: 'bg-teal',
    icon: Lock,
  },
  {
    name: 'notebook-01.nix',
    meta: 'Shared definitions · 3 cells',
    status: 'Saved',
    dotClass: 'bg-link',
    icon: FileCode2,
  },
] as const;

const WORKSPACE_FEATURES = [
  {
    title: 'Persistent /root sandboxes',
    description:
      'Keep files, profiles, and terminal sessions alive across tab switches and restarts for signed-in accounts.',
    icon: Terminal,
  },
  {
    title: 'Shared notebook definitions',
    description:
      'Define helper bindings once in any Nix cell and reuse them automatically across every cell below or above.',
    icon: FileCode2,
  },
  {
    title: 'Pinned nixpkgs commits',
    description:
      'Lock an entire notebook to a 40-character nixpkgs commit or release branch so evaluations stay reproducible.',
    icon: GitBranch,
  },
  {
    title: 'Scoped API & OpenAPI contract',
    description:
      'Issue read, write, or run tokens to automate notebooks, closure analysis, and diffs straight from CI.',
    icon: KeyRound,
  },
] as const;

const CLI_SNIPPET = `# export a closure from your own machine
nix path-info --recursive --json $(which hello) > hello.json

# list notebooks via a scoped API token
curl -H "Authorization: Bearer $NIXSTUDIO_TOKEN" \\
  https://your-host.example/api/notebooks`;

export function WorkspaceShowcase() {
  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-12 items-center">
      {/* Left copy & feature checklist */}
      <div className="lg:col-span-6 space-y-6">
        <div className="space-y-3">
          <p className="text-xs font-semibold uppercase tracking-[0.12em] text-brand">
            Nix Studio workspace
          </p>
          <h2 className="font-display text-3xl sm:text-4xl lg:text-[2.65rem] font-bold tracking-[-0.03em] leading-[1.08] text-text">
            Isolated Nix environments, ready when you sign in.
          </h2>
          <p className="text-base text-muted leading-relaxed max-w-[50ch]">
            Go from reading an expression to inspecting its real derivation, dependency closure, and
            live sandbox files without switching tools.
          </p>
        </div>

        <ul className="space-y-4 pt-1">
          {WORKSPACE_FEATURES.map((item) => {
            const Icon = item.icon;
            return (
              <li key={item.title} className="flex items-start gap-3.5">
                <span className="mt-0.5 inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-[8px] border border-border bg-surface text-brand">
                  <Icon className="h-4 w-4" strokeWidth={1.5} />
                </span>
                <div className="space-y-0.5">
                  <h3 className="font-display text-sm font-semibold text-text">{item.title}</h3>
                  <p className="text-sm text-muted leading-relaxed">{item.description}</p>
                </div>
              </li>
            );
          })}
        </ul>

        <div className="flex flex-wrap items-center gap-3 pt-2">
          <Button asChild variant="primary" size="md">
            <Link href="/sign-in?demo=1">
              Start a demo
              <ArrowRight className="h-4 w-4" strokeWidth={1.5} />
            </Link>
          </Button>
          <Button asChild variant="secondary" size="md">
            <Link href="/docs/simulated-terminal">Read workspace docs</Link>
          </Button>
        </div>
      </div>

      {/* Right framed illustrative workspace preview + real CLI snippet */}
      <div className="lg:col-span-6 space-y-4">
        <div className="panel-surface rounded-[14px] border border-border overflow-hidden shadow-[0_24px_60px_-32px_rgba(0,0,0,0.55)]">
          {/* Window chrome */}
          <div className="flex items-center justify-between gap-2 border-b border-border bg-bg/60 px-4 py-2.5">
            <div className="flex items-center gap-2.5 min-w-0">
              <div className="flex items-center gap-1.5" aria-hidden="true">
                <span className="h-2.5 w-2.5 rounded-full bg-border-strong/70" />
                <span className="h-2.5 w-2.5 rounded-full bg-border-strong/70" />
                <span className="h-2.5 w-2.5 rounded-full bg-border-strong/70" />
              </div>
              <span className="font-mono text-xs text-muted truncate">
                nix-studio / app / workspace
              </span>
            </div>
            <StatusChip
              tone="violet"
              title="Illustrative layout preview shown on the public landing page."
            >
              Illustrative
            </StatusChip>
          </div>

          <div className="p-4 sm:p-5 space-y-3">
            <div className="flex items-baseline justify-between gap-2 pb-1">
              <span className="font-display text-sm font-semibold text-text">
                Sandbox overview
              </span>
              <span className="text-xs text-muted font-mono tabular-nums">
                1 sandbox · 4 items
              </span>
            </div>

            <ul className="divide-y divide-border rounded-[10px] border border-border bg-bg/50 overflow-hidden">
              {WORKSPACE_ROWS.map((row) => {
                const Icon = row.icon;
                return (
                  <li
                    key={row.name}
                    className="flex items-center justify-between gap-3 px-3.5 py-3 hover:bg-raised/45 transition-colors"
                  >
                    <div className="flex items-center gap-3 min-w-0">
                      <span className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-[7px] border border-border bg-surface text-muted">
                        <Icon className="h-3.5 w-3.5" strokeWidth={1.5} />
                      </span>
                      <div className="min-w-0">
                        <div className="font-mono text-xs font-semibold text-text truncate">
                          {row.name}
                        </div>
                        <div className="text-xs text-muted truncate">{row.meta}</div>
                      </div>
                    </div>
                    <span className="inline-flex items-center gap-1.5 font-mono text-[11px] text-muted tabular-nums shrink-0">
                      <span className={`h-1.5 w-1.5 rounded-full ${row.dotClass}`} aria-hidden="true" />
                      {row.status}
                    </span>
                  </li>
                );
              })}
            </ul>
          </div>
        </div>

        {/* Companion terminal command block */}
        <div className="rounded-[12px] border border-term-border bg-term-bg text-term-text overflow-hidden">
          <div className="flex items-center justify-between border-b border-term-border bg-term-surface px-4 py-2">
            <span className="font-mono text-[11px] text-term-muted">terminal · real commands</span>
            <CopyButton
              value={CLI_SNIPPET}
              label="Copy"
              className="h-6 px-2 text-xs text-term-muted hover:text-term-text"
            />
          </div>
          <pre
            dir="ltr"
            className="p-4 font-mono text-[12.5px] leading-relaxed overflow-x-auto no-ligatures text-term-text/95"
          >
            {CLI_SNIPPET}
          </pre>
        </div>
      </div>
    </div>
  );
}
