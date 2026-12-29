'use client';

import React, { useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import { GitCompare, Network, Play, Terminal } from 'lucide-react';
import type { ClosureOut, DerivationDiffResult } from '@/lib/api/types';
import { HeroClosureGraph } from '@/components/graph/HeroClosureGraph';
import { DiffExcerpt } from '@/components/marketing/LandingExcerpts';
import { Button, StatusChip } from '@/components/ui/Primitives';

type WorkbenchTab = 'closure' | 'diff' | 'notebook';

const TABS: { id: WorkbenchTab; label: string; icon: React.ComponentType<{ className?: string; strokeWidth?: number }> }[] = [
  { id: 'closure', label: 'Closure', icon: Network },
  { id: 'diff', label: 'Diff', icon: GitCompare },
  { id: 'notebook', label: 'Notebook', icon: Terminal },
];

const SAMPLE_NODES = [
  {
    id: 'glibc',
    name: 'glibc-2.38-27',
    size: '28.4 MiB',
    share: 72,
    why: ['python3-3.12.1', 'glibc-2.38-27'],
    note: 'Core C library referenced directly by Python and nearly every compiled dependency.',
  },
  {
    id: 'openssl',
    name: 'openssl-3.0.12',
    size: '8.7 MiB',
    share: 22,
    why: ['python3-3.12.1', 'openssl-3.0.12'],
    note: 'Direct runtime link for TLS sockets, certificates, and hashlib.',
  },
  {
    id: 'libunistring',
    name: 'libunistring-1.1',
    size: '538 KiB',
    share: 6,
    why: ['python3-3.12.1', 'glibc-2.38-27', 'libidn2-2.3.4', 'libunistring-1.1'],
    note: 'Pulled in transitively through DNS internationalised domain support in glibc.',
  },
] as const;

const SAMPLE_DIFFS = [
  {
    id: 'flags',
    label: 'Flag change',
    pair: 'sample:hello → sample:hello-patched',
    headerLabel: 'Modified attribute',
    headerKey: 'configureFlags',
    upgrade: null,
    summary: 'configureFlags changed · 1 derivation rebuilt (no input version bumps)',
    tokens: [
      { kind: 'equal', text: '--prefix=/nix/store/...' },
      { kind: 'delete', text: '--disable-nls' },
      { kind: 'insert', text: '--enable-nls' },
      { kind: 'equal', text: '--enable-unicode' },
    ],
  },
  {
    id: 'input',
    label: 'Input bump',
    pair: 'sample:python → sample:python-next',
    headerLabel: 'Upgraded input',
    headerKey: null,
    upgrade: { pname: 'openssl', from: '3.0.12', to: '3.2.1' },
    summary: 'openssl upgraded · 3 dependent derivations rebuilt',
    tokens: [
      { kind: 'equal', text: 'CFLAGS="-O2' },
      { kind: 'delete', text: '-DOPENSSL_API_COMPAT=30000' },
      { kind: 'insert', text: '-DOPENSSL_API_COMPAT=30200' },
      { kind: 'equal', text: '"' },
    ],
  },
] as const;

const SAMPLE_CELLS = [
  {
    id: 'let',
    label: 'Let binding',
    source: `let\n  base = 2;\n  factor = 21;\nin base * factor`,
    output: '42',
  },
  {
    id: 'map',
    label: 'List map',
    source: `builtins.map (n: n * n) [ 1 2 3 4 5 ]`,
    output: '[ 1 4 9 16 25 ]',
  },
  {
    id: 'merge',
    label: 'Attr merge',
    source: `let\n  defaults = { opt = true; debug = false; };\nin defaults // { debug = true; }`,
    output: '{ debug = true; opt = true; }',
  },
] as const;

export function HeroWorkbench({
  closure,
  diff,
  backendConfigured,
}: {
  closure: ClosureOut | null;
  diff: DerivationDiffResult | null;
  backendConfigured: boolean;
}) {
  const [activeTab, setActiveTab] = useState<WorkbenchTab>('closure');
  const [selectedNodeId, setSelectedNodeId] = useState<(typeof SAMPLE_NODES)[number]['id']>('libunistring');
  const [selectedDiffId, setSelectedDiffId] = useState<(typeof SAMPLE_DIFFS)[number]['id']>('flags');
  const [selectedCellId, setSelectedCellId] = useState<(typeof SAMPLE_CELLS)[number]['id']>('let');
  const [runCount, setRunCount] = useState(1);
  const [evaluating, setEvaluating] = useState(false);

  const selectedNode = SAMPLE_NODES.find((n) => n.id === selectedNodeId) ?? SAMPLE_NODES[0];
  const selectedDiff = SAMPLE_DIFFS.find((d) => d.id === selectedDiffId) ?? SAMPLE_DIFFS[0];
  const selectedCell = SAMPLE_CELLS.find((c) => c.id === selectedCellId) ?? SAMPLE_CELLS[0];

  const isIllustrative =
    (activeTab === 'closure' && !closure) ||
    (activeTab === 'diff' && !diff) ||
    activeTab === 'notebook';

  const handleRunCell = () => {
    if (evaluating) return;
    setEvaluating(true);
    setTimeout(() => {
      setRunCount((c) => c + 1);
      setEvaluating(false);
    }, 160);
  };

  return (
    <div className="panel-surface rounded-[12px] border border-border overflow-hidden">
      {/* Instrument tab bar */}
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-border px-3 pt-2 bg-bg/50">
        <div role="tablist" aria-label="Workbench preview" className="flex items-center gap-1">
          {TABS.map((tab) => {
            const Icon = tab.icon;
            const active = activeTab === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                role="tab"
                aria-selected={active}
                onClick={() => setActiveTab(tab.id)}
                className={`relative inline-flex items-center gap-1.5 px-3 pb-2.5 pt-1 text-xs font-medium cursor-pointer transition-colors whitespace-nowrap ${
                  active ? 'text-text' : 'text-muted hover:text-text'
                }`}
              >
                <Icon className={`h-3.5 w-3.5 ${active ? 'text-brand' : ''}`} strokeWidth={1.5} />
                <span>{tab.label}</span>
                {active && (
                  <motion.span
                    layoutId="hero-wb-tab"
                    transition={{ type: 'spring', stiffness: 460, damping: 36 }}
                    className="absolute inset-x-1 bottom-0 h-[2px] bg-brand rounded-t-full"
                  />
                )}
              </button>
            );
          })}
        </div>

        <div className="pb-2">
          {isIllustrative ? (
            <StatusChip
              tone="violet"
              title={
                !backendConfigured
                  ? 'Preview uses illustrative sample data while BACKEND_URL is not configured.'
                  : 'Illustrative preview shown on the public landing page.'
              }
            >
              Illustrative sample
            </StatusChip>
          ) : (
            <StatusChip tone="success">Live sample</StatusChip>
          )}
        </div>
      </div>

      {/* Interactive viewport */}
      <div className="p-4 sm:p-5 min-h-[308px] flex flex-col justify-between">
        <AnimatePresence mode="wait">
          {activeTab === 'closure' && (
            <motion.div
              key="closure"
              initial={{ opacity: 0, y: 6 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -4 }}
              transition={{ duration: 0.16, ease: [0.16, 1, 0.3, 1] }}
              className="space-y-4"
            >
              {closure ? (
                <HeroClosureGraph closure={closure} />
              ) : (
                <>
                  <div className="flex flex-wrap items-baseline justify-between gap-2">
                    <div className="font-mono text-xs text-muted">
                      Root: <span className="text-text font-semibold">python3-3.12.1</span>
                    </div>
                    <div className="text-xs text-muted tabular-nums">
                      Click a package to trace why it is included
                    </div>
                  </div>

                  <div className="divide-y divide-border">
                    {SAMPLE_NODES.map((node) => {
                      const active = node.id === selectedNodeId;
                      return (
                        <button
                          key={node.id}
                          type="button"
                          onClick={() => setSelectedNodeId(node.id)}
                          className={`w-full py-2.5 px-2.5 text-start transition-colors cursor-pointer rounded-[6px] flex flex-col gap-1.5 ${
                            active ? 'bg-raised' : 'hover:bg-raised/45'
                          }`}
                        >
                          <div className="flex items-center justify-between gap-3 text-xs">
                            <span
                              className={`font-mono ${
                                active ? 'text-text font-semibold' : 'text-text/85'
                              }`}
                            >
                              {node.name}
                            </span>
                            <span className="font-mono tabular-nums text-muted">{node.size}</span>
                          </div>
                          <div className="h-1.5 w-full rounded-full bg-bg overflow-hidden">
                            <div
                              className={`h-full rounded-full transition-all duration-200 ${
                                active ? 'bg-brand-fill' : 'bg-border-strong/70'
                              }`}
                              style={{ width: `${node.share}%` }}
                            />
                          </div>
                        </button>
                      );
                    })}
                  </div>

                  <div className="rounded-[8px] bg-bg px-3.5 py-3 space-y-2">
                    <div className="flex flex-wrap items-center gap-1.5 font-mono text-xs">
                      {selectedNode.why.map((step, idx) => (
                        <React.Fragment key={step}>
                          <span
                            className={
                              idx === selectedNode.why.length - 1
                                ? 'text-brand font-semibold'
                                : 'text-text/85'
                            }
                          >
                            {step}
                          </span>
                          {idx < selectedNode.why.length - 1 && (
                            <span className="text-muted" aria-hidden="true">
                              →
                            </span>
                          )}
                        </React.Fragment>
                      ))}
                    </div>
                    <p className="text-xs text-muted leading-relaxed">{selectedNode.note}</p>
                  </div>
                </>
              )}
            </motion.div>
          )}

          {activeTab === 'diff' && (
            <motion.div
              key="diff"
              initial={{ opacity: 0, y: 6 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -4 }}
              transition={{ duration: 0.16, ease: [0.16, 1, 0.3, 1] }}
              className="space-y-4"
            >
              {diff ? (
                <DiffExcerpt diff={diff} />
              ) : (
                <>
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="inline-flex rounded-[6px] bg-bg p-0.5 text-xs">
                      {SAMPLE_DIFFS.map((d) => (
                        <button
                          key={d.id}
                          type="button"
                          onClick={() => setSelectedDiffId(d.id)}
                          className={`px-2.5 py-1 rounded-[5px] font-medium cursor-pointer transition-colors ${
                            selectedDiffId === d.id
                              ? 'bg-raised text-text'
                              : 'text-muted hover:text-text'
                          }`}
                        >
                          {d.label}
                        </button>
                      ))}
                    </div>
                    <span className="font-mono text-[11px] text-muted">{selectedDiff.pair}</span>
                  </div>

                  <div className="rounded-[8px] bg-bg p-3.5 space-y-3 text-xs">
                    <div className="flex flex-wrap items-center justify-between gap-2 border-b border-border pb-2.5">
                      <span className="font-medium text-text">{selectedDiff.headerLabel}</span>
                      {selectedDiff.upgrade ? (
                        <span className="font-mono tabular-nums">
                          <span className="text-text">{selectedDiff.upgrade.pname}</span>{' '}
                          <span className="text-danger line-through">{selectedDiff.upgrade.from}</span>{' '}
                          <span className="text-muted">→</span>{' '}
                          <span className="text-success font-semibold">{selectedDiff.upgrade.to}</span>
                        </span>
                      ) : (
                        <span className="font-mono text-brand">{selectedDiff.headerKey}</span>
                      )}
                    </div>

                    <div className="font-mono leading-loose flex flex-wrap items-center gap-1.5 no-ligatures">
                      {selectedDiff.tokens.map((tok, i) => {
                        if (tok.kind === 'delete') {
                          return (
                            <span
                              key={i}
                              className="rounded-[4px] bg-danger/14 text-danger line-through px-1.5 py-0.5"
                            >
                              {tok.text}
                            </span>
                          );
                        }
                        if (tok.kind === 'insert') {
                          return (
                            <span
                              key={i}
                              className="rounded-[4px] bg-success/14 text-success px-1.5 py-0.5"
                            >
                              {tok.text}
                            </span>
                          );
                        }
                        return (
                          <span key={i} className="text-muted">
                            {tok.text}
                          </span>
                        );
                      })}
                    </div>
                  </div>

                  <p className="text-xs text-muted tabular-nums">{selectedDiff.summary}</p>
                </>
              )}
            </motion.div>
          )}

          {activeTab === 'notebook' && (
            <motion.div
              key="notebook"
              initial={{ opacity: 0, y: 6 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -4 }}
              transition={{ duration: 0.16, ease: [0.16, 1, 0.3, 1] }}
              className="space-y-3"
            >
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="inline-flex rounded-[6px] bg-bg p-0.5 text-xs">
                  {SAMPLE_CELLS.map((cell) => (
                    <button
                      key={cell.id}
                      type="button"
                      onClick={() => setSelectedCellId(cell.id)}
                      className={`px-2.5 py-1 rounded-[5px] font-medium cursor-pointer transition-colors ${
                        selectedCellId === cell.id
                          ? 'bg-raised text-text'
                          : 'text-muted hover:text-text'
                      }`}
                    >
                      {cell.label}
                    </button>
                  ))}
                </div>
                <Button
                  variant="secondary"
                  size="sm"
                  disabled={evaluating}
                  onClick={handleRunCell}
                  className="h-7 px-2.5 text-xs"
                >
                  <Play className="h-3 w-3" strokeWidth={1.5} />
                  {evaluating ? 'Running...' : 'Run'}
                </Button>
              </div>

              <div className="rounded-[8px] bg-bg overflow-hidden">
                <div className="flex items-start gap-3 px-3.5 py-3.5 font-mono text-[13px] leading-relaxed no-ligatures overflow-x-auto">
                  <span className="text-brand/90 tabular-nums select-none text-xs pt-0.5">
                    [{String(runCount).padStart(2, ' ')}]
                  </span>
                  <pre dir="ltr" className="text-text m-0">
                    {selectedCell.source}
                  </pre>
                </div>
                <div className="border-t border-border px-3.5 py-2.5 flex flex-wrap items-center justify-between gap-2 text-xs">
                  <code className="font-mono text-sm font-semibold text-text">
                    {evaluating ? 'Evaluating...' : selectedCell.output}
                  </code>
                  <span className="font-mono text-success tabular-nums">exit 0</span>
                </div>
              </div>

              <p className="text-[11px] text-muted">
                Deterministic preset output for the public preview. Sign in to run arbitrary Nix expressions.
              </p>
            </motion.div>
          )}
        </AnimatePresence>
      </div>
    </div>
  );
}
