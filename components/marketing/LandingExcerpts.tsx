'use client';

import React, { useState } from 'react';
import * as Accordion from '@radix-ui/react-accordion';
import { ChevronDown, Cpu, Play } from 'lucide-react';
import { formatBytes } from '@/lib/format/format';
import { Button, StatusChip } from '@/components/ui/Primitives';
import type { DerivationDiffResult } from '@/lib/api/types';

export function WhyChainExcerpt() {
  const [selected, setSelected] = useState<'libunistring' | 'glibc' | 'openssl'>('libunistring');

  const chains = {
    libunistring: {
      size: '538 KiB',
      closure: '538 KiB',
      steps: ['python3-3.12.1', 'glibc-2.38-27', 'libidn2-2.3.4', 'libunistring-1.1'],
      note: 'Pulled in transitively through DNS IDN support in glibc.',
    },
    glibc: {
      size: '28.4 MiB',
      closure: '31.2 MiB',
      steps: ['python3-3.12.1', 'glibc-2.38-27'],
      note: 'Required directly by Python and nearly every compiled library below it.',
    },
    openssl: {
      size: '8.7 MiB',
      closure: '9.4 MiB',
      steps: ['python3-3.12.1', 'openssl-3.0.12'],
      note: 'Direct runtime reference for Python TLS and hashing modules.',
    },
  };

  const active = chains[selected];

  return (
    <div className="rounded-[12px] border border-border bg-surface p-4 space-y-3">
      <div className="flex flex-wrap items-center gap-1.5" role="tablist" aria-label="Sample package">
        {(['libunistring', 'glibc', 'openssl'] as const).map((key) => (
          <button
            key={key}
            type="button"
            role="tab"
            aria-selected={selected === key}
            onClick={() => setSelected(key)}
            className={`rounded-[6px] px-2.5 py-1 font-mono text-xs transition-colors cursor-pointer ${
              selected === key
                ? 'bg-raised text-brand border border-brand/40 font-semibold'
                : 'text-muted hover:text-text border border-border'
            }`}
          >
            {key}
          </button>
        ))}
      </div>

      <div className="rounded-[8px] border border-border bg-bg p-3.5 space-y-3">
        <div className="flex flex-wrap items-baseline justify-between gap-2">
          <div className="font-mono text-sm font-semibold text-text">{selected}</div>
          <div className="text-xs text-muted tabular-nums">
            {active.size} · closure {active.closure}
          </div>
        </div>
        <div className="flex flex-wrap items-center gap-1.5 font-mono text-xs">
          {active.steps.map((step, i) => (
            <React.Fragment key={step}>
              <span
                className={
                  i === active.steps.length - 1
                    ? 'rounded bg-brand/15 px-2 py-0.5 text-brand font-semibold border border-brand/30'
                    : 'rounded bg-surface px-2 py-0.5 text-text border border-border'
                }
              >
                {step}
              </span>
              {i < active.steps.length - 1 && (
                <span className="text-muted" aria-hidden="true">
                  →
                </span>
              )}
            </React.Fragment>
          ))}
        </div>
        <p className="text-xs text-muted">{active.note}</p>
      </div>
    </div>
  );
}

export function DiffExcerpt({ diff }: { diff: DerivationDiffResult }) {
  const flagChange = diff.root.env.find((e) => e.category === 'flags') ?? diff.root.env[0];
  const upgraded = diff.summary.upgraded[0];

  return (
    <div className="rounded-[12px] border border-border bg-surface p-4 space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="font-mono text-xs text-muted">
          sample:hello → sample:hello-patched
        </div>
        <StatusChip tone="warning">Flags changed</StatusChip>
      </div>

      {upgraded && (
        <div className="rounded-[8px] border border-border bg-bg p-3 text-xs space-y-1">
          <div className="font-medium text-text">Upgraded input</div>
          <div className="font-mono tabular-nums">
            <span className="text-text">{upgraded.pname}</span>{' '}
            <span className="text-danger line-through">{upgraded.from}</span>{' '}
            <span className="text-muted">→</span>{' '}
            <span className="text-success font-semibold">{upgraded.to}</span>
          </div>
        </div>
      )}

      {flagChange && (
        <div className="rounded-[8px] border border-border bg-bg p-3 text-xs space-y-1.5">
          <div className="font-mono font-semibold text-text">{flagChange.key}</div>
          <div className="font-mono leading-relaxed break-words">
            {flagChange.diff.ops.map((op, idx) => {
              if (op.op === 'insert') {
                return (
                  <span
                    key={idx}
                    className="rounded bg-success/15 text-success px-1 py-0.5"
                  >
                    {op.text}
                  </span>
                );
              }
              if (op.op === 'delete') {
                return (
                  <span
                    key={idx}
                    className="rounded bg-danger/15 text-danger line-through px-1 py-0.5"
                  >
                    {op.text}
                  </span>
                );
              }
              return (
                <span key={idx} className="text-muted">
                  {op.text}
                </span>
              );
            })}
          </div>
        </div>
      )}

      <div className="text-xs text-muted tabular-nums">
        {diff.summary.compared} derivations compared · {diff.summary.env_changed} env
        change{diff.summary.env_changed === 1 ? '' : 's'}
      </div>
    </div>
  );
}

export function NotebookCellExcerpt() {
  const [execCount, setExecCount] = useState(2);
  const [running, setRunning] = useState(false);

  const handleRun = () => {
    if (running) return;
    setRunning(true);
    setTimeout(() => {
      setExecCount((c) => c + 1);
      setRunning(false);
    }, 180);
  };

  return (
    <div className="rounded-[12px] border border-border bg-surface overflow-hidden">
      <div className="flex items-center justify-between gap-2 border-b border-border bg-raised/60 px-3 py-2 text-xs">
        <div className="flex items-center gap-2 font-mono text-muted">
          <span className="tabular-nums">[{String(execCount).padStart(2, ' ')}]</span>
          <span className="font-sans font-medium text-text">Nix</span>
          <span>eval</span>
        </div>
        <Button
          variant="secondary"
          size="sm"
          disabled={running}
          onClick={handleRun}
          className="h-7 px-2.5 text-xs"
        >
          <Play className="h-3 w-3" />
          {running ? 'Running...' : 'Run'}
        </Button>
      </div>
      <pre
        dir="ltr"
        className="px-4 py-3 font-mono text-[13px] leading-relaxed text-text no-ligatures overflow-x-auto"
      >
        {`let
  x = 2;
  answer = x * 21;
in answer`}
      </pre>
      <div className="border-t border-border bg-bg px-4 py-2.5 flex flex-wrap items-center justify-between gap-2 text-xs">
        <code className="font-mono text-sm font-semibold text-text">
          {running ? 'Evaluating...' : '42'}
        </code>
        <div className="flex items-center gap-3 text-muted tabular-nums">
          <span className="text-success font-mono">exit 0</span>
          <span>1.2 ms</span>
          <StatusChip
            tone="success"
            icon={<Cpu className="h-3 w-3" />}
            title="Illustrative example output shown on the public landing page."
          >
            Nix
          </StatusChip>
        </div>
      </div>
    </div>
  );
}

export function TerminalExcerpt() {
  return (
    <div
      dir="ltr"
      className="rounded-[12px] border border-term-border bg-term-bg p-4 font-mono text-[13px] leading-relaxed text-term-text no-ligatures space-y-2 overflow-x-auto"
    >
      <div>
        <span className="text-term-brand font-semibold">nixos@studio:~$ </span>
        <span>nix-shell -p cowsay</span>
      </div>
      <div className="text-term-muted text-xs">
        building in your isolated Nix sandbox...
      </div>
      <div>
        <span className="text-term-brand font-semibold">[nix-shell:~]$ </span>
        <span>cowsay moo</span>
      </div>
      <pre className="text-term-text text-xs leading-snug">{` _____
< moo >
 -----
        \\   ^__^
         \\  (oo)\\_______
            (__)\\       )\\/\\
                ||----w |
                ||     ||`}</pre>
      <div className="pt-1 text-[11px] font-sans text-term-muted">
        Real Nix sandbox for signed-in GitHub and Google accounts. Demo accounts cannot use workspaces.
      </div>
    </div>
  );
}

export function FaqAccordion({ items }: { items: { q: string; a: string }[] }) {
  return (
    <Accordion.Root
      type="single"
      collapsible
      className="rounded-[12px] border border-border bg-surface divide-y divide-border"
    >
      {items.map((item, idx) => (
        <Accordion.Item key={item.q} value={`faq-${idx}`}>
          <Accordion.Header>
            <Accordion.Trigger className="group flex w-full items-center justify-between gap-4 px-5 py-4 text-start text-sm font-semibold text-text hover:bg-raised/40 transition-colors cursor-pointer">
              <span>{item.q}</span>
              <ChevronDown className="h-4 w-4 shrink-0 text-muted transition-transform duration-150 group-data-[state=open]:rotate-180" />
            </Accordion.Trigger>
          </Accordion.Header>
          <Accordion.Content className="px-5 pb-4 text-sm text-muted leading-relaxed">
            {item.a}
          </Accordion.Content>
        </Accordion.Item>
      ))}
    </Accordion.Root>
  );
}

export { formatBytes };
