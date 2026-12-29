'use client';

import React, { useState } from 'react';
import { motion } from 'motion/react';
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
    <div className="panel-surface rounded-[12px] border border-border overflow-hidden">
      <div
        className="flex flex-wrap items-center gap-1 border-b border-border bg-bg/50 px-3 pt-2"
        role="tablist"
        aria-label="Sample package"
      >
        {(['libunistring', 'glibc', 'openssl'] as const).map((key) => {
          const isSelected = selected === key;
          return (
            <button
              key={key}
              type="button"
              role="tab"
              aria-selected={isSelected}
              onClick={() => setSelected(key)}
              className={`relative px-2.5 pb-2 pt-1 font-mono text-xs transition-colors cursor-pointer whitespace-nowrap ${
                isSelected ? 'text-text font-semibold' : 'text-muted hover:text-text'
              }`}
            >
              {key}
              {isSelected && (
                <motion.span
                  layoutId="why-chain-tab"
                  transition={{ type: 'spring', stiffness: 460, damping: 36 }}
                  className="absolute inset-x-1 bottom-0 h-[2px] bg-brand rounded-t-full"
                />
              )}
            </button>
          );
        })}
      </div>

      <div className="p-4 sm:p-5 space-y-3.5">
        <div className="flex flex-wrap items-baseline justify-between gap-2">
          <div className="font-mono text-sm font-semibold text-text">{selected}</div>
          <div className="text-xs text-muted tabular-nums">
            {active.size} · closure {active.closure}
          </div>
        </div>
        <div className="rounded-[8px] bg-bg px-3.5 py-3 flex flex-wrap items-center gap-1.5 font-mono text-xs">
          {active.steps.map((step, i) => (
            <React.Fragment key={step}>
              <span
                className={
                  i === active.steps.length - 1
                    ? 'text-brand font-semibold'
                    : 'text-text/85'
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
        <p className="text-xs text-muted leading-relaxed">{active.note}</p>
      </div>
    </div>
  );
}

export function DiffExcerpt({ diff }: { diff: DerivationDiffResult }) {
  const flagChange = diff.root.env.find((e) => e.category === 'flags') ?? diff.root.env[0];
  const upgraded = diff.summary.upgraded[0];

  return (
    <div className="panel-surface rounded-[12px] border border-border overflow-hidden">
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-border bg-bg/50 px-4 py-2.5">
        <div className="font-mono text-xs text-muted">
          sample:hello → sample:hello-patched
        </div>
        <StatusChip tone="warning">Flags changed</StatusChip>
      </div>

      <div className="p-4 sm:p-5 space-y-3.5">
        {upgraded && (
          <div className="rounded-[8px] bg-bg px-3.5 py-2.5 text-xs flex flex-wrap items-center justify-between gap-2">
            <span className="font-medium text-text">Upgraded input</span>
            <span className="font-mono tabular-nums">
              <span className="text-text">{upgraded.pname}</span>{' '}
              <span className="text-danger line-through">{upgraded.from}</span>{' '}
              <span className="text-muted">→</span>{' '}
              <span className="text-success font-semibold">{upgraded.to}</span>
            </span>
          </div>
        )}

        {flagChange && (
          <div className="rounded-[8px] bg-bg px-3.5 py-3 text-xs space-y-1.5">
            <div className="font-mono font-semibold text-text">{flagChange.key}</div>
            <div className="font-mono leading-relaxed break-words no-ligatures">
              {flagChange.diff.ops.map((op, idx) => {
                if (op.op === 'insert') {
                  return (
                    <span
                      key={idx}
                      className="rounded-[4px] bg-success/14 text-success px-1 py-0.5"
                    >
                      {op.text}
                    </span>
                  );
                }
                if (op.op === 'delete') {
                  return (
                    <span
                      key={idx}
                      className="rounded-[4px] bg-danger/14 text-danger line-through px-1 py-0.5"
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
    </div>
  );
}

export function IllustrativeDiffExcerpt({ backendConfigured }: { backendConfigured: boolean }) {
  return (
    <div className="panel-surface rounded-[12px] border border-border overflow-hidden">
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-border bg-bg/50 px-4 py-2.5">
        <div className="font-mono text-xs text-muted">
          sample:hello → sample:hello-patched
        </div>
        <StatusChip
          tone="violet"
          title={
            !backendConfigured
              ? 'Illustrative preview shown while BACKEND_URL is not configured.'
              : 'Illustrative preview shown while the live diff endpoint is unavailable.'
          }
        >
          Illustrative sample
        </StatusChip>
      </div>

      <div className="p-4 sm:p-5 space-y-3.5">
        <div className="rounded-[8px] bg-bg px-3.5 py-3 text-xs space-y-1.5">
          <div className="font-mono font-semibold text-text">configureFlags</div>
          <div className="font-mono leading-relaxed flex flex-wrap items-center gap-1.5 no-ligatures">
            <span className="text-muted">--prefix=/nix/store/...</span>
            <span className="rounded-[4px] bg-danger/14 text-danger line-through px-1.5 py-0.5">
              --disable-nls
            </span>
            <span className="rounded-[4px] bg-success/14 text-success px-1.5 py-0.5">
              --enable-nls
            </span>
            <span className="text-muted">--enable-unicode</span>
          </div>
        </div>

        <div className="text-xs text-muted tabular-nums">
          Illustrative preview · Sign in to compare your own derivations and closures.
        </div>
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
    <div className="panel-surface rounded-[12px] border border-border overflow-hidden">
      <div className="flex items-center justify-between gap-2 border-b border-border bg-bg/50 px-3.5 py-2 text-xs">
        <div className="flex items-center gap-2 font-mono text-muted">
          <span className="tabular-nums text-brand">[{String(execCount).padStart(2, ' ')}]</span>
          <span className="font-sans font-medium text-text">Nix</span>
          <span aria-hidden="true">·</span>
          <span>eval</span>
        </div>
        <Button
          variant="secondary"
          size="sm"
          disabled={running}
          onClick={handleRun}
          className="h-7 px-2.5 text-xs"
        >
          <Play className="h-3 w-3" strokeWidth={1.5} />
          {running ? 'Running...' : 'Run'}
        </Button>
      </div>
      <pre
        dir="ltr"
        className="px-4 py-4 font-mono text-[13px] leading-relaxed text-text no-ligatures overflow-x-auto"
      >
        {`let
  x = 2;
  answer = x * 21;
in answer`}
      </pre>
      <div className="border-t border-border bg-bg/80 px-4 py-2.5 flex flex-wrap items-center justify-between gap-2 text-xs">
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
            Illustrative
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
      className="rounded-[12px] border border-term-border bg-term-bg p-5 font-mono text-[13px] leading-relaxed text-term-text no-ligatures space-y-2.5 overflow-x-auto"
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
      <div className="pt-2 border-t border-term-border/70 text-[11px] font-sans text-term-muted">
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
      className="border-t border-border divide-y divide-border"
    >
      {items.map((item, idx) => (
        <Accordion.Item key={item.q} value={`faq-${idx}`}>
          <Accordion.Header>
            <Accordion.Trigger className="group flex w-full items-center justify-between gap-4 py-4 text-start text-[15px] font-semibold text-text hover:text-brand transition-colors cursor-pointer">
              <span>{item.q}</span>
              <ChevronDown
                className="h-4 w-4 shrink-0 text-muted transition-transform duration-150 group-data-[state=open]:rotate-180"
                strokeWidth={1.5}
              />
            </Accordion.Trigger>
          </Accordion.Header>
          <Accordion.Content className="pb-5 text-sm text-muted leading-relaxed max-w-[65ch]">
            {item.a}
          </Accordion.Content>
        </Accordion.Item>
      ))}
    </Accordion.Root>
  );
}

export { formatBytes };
