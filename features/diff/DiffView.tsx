'use client';

import React, { useEffect, useState } from 'react';
import { useSearchParams } from 'next/navigation';
import { useQuery } from '@tanstack/react-query';
import { ChevronDown, ChevronRight, GitCompare, Copy } from 'lucide-react';
import { api } from '@/lib/api/client';
import {
  Button,
  EmptyState,
  ErrorState,
  StatusChip,
} from '@/components/ui/Primitives';
import { JsonInputPanel } from '@/components/ui/JsonInputPanel';
import { formatBytes, formatSignedBytes } from '@/lib/format/format';
import { useFeedback } from '@/components/providers/Providers';
import { WorkspaceBuildPicker } from '@/components/workspace/WorkspaceBuildPicker';
import type {
  ClosureDiffResult,
  DerivationDiff,
  DerivationDiffResult,
  DiffTokenOp,
} from '@/lib/api/types';

function TokenDiffText({ ops }: { ops: DiffTokenOp[] }) {
  return (
    <span className="font-mono text-xs break-all no-ligatures">
      {ops.map((part, i) => {
        if (part.op === 'insert') {
          return (
            <ins key={i} className="bg-success/20 text-success no-underline px-0.5 rounded-sm">
              {part.text}
            </ins>
          );
        }
        if (part.op === 'delete') {
          return (
            <del key={i} className="bg-danger/20 text-danger line-through px-0.5 rounded-sm">
              {part.text}
            </del>
          );
        }
        return <span key={i}>{part.text}</span>;
      })}
    </span>
  );
}

function DerivationNodeTree({ diff, depth = 0 }: { diff: DerivationDiff; depth?: number }) {
  const [open, setOpen] = useState(depth === 0);
  const [showHashOnly, setShowHashOnly] = useState(false);

  const visibleEnv = showHashOnly ? diff.env : diff.env.filter((e) => !e.only_hashes);
  const hiddenHashCount = diff.env.length - diff.env.filter((e) => !e.only_hashes).length;

  return (
    <div className="space-y-3">
      <button
        type="button"
        onClick={() => setOpen((o) => !o)}
        className="flex items-center gap-2 text-start font-mono text-sm font-semibold text-text cursor-pointer"
      >
        {open ? <ChevronDown className="h-4 w-4 text-muted" /> : <ChevronRight className="h-4 w-4 text-muted" />}
        <span>{diff.a.pname}</span>
        <span className="text-xs font-normal text-muted">
          {diff.a.version} → {diff.b.version}
        </span>
      </button>

      {open && (
        <div className="ps-5 space-y-4">
          {diff.env.length > 0 && (
            <div className="space-y-2">
              <div className="flex items-center justify-between gap-2 text-xs">
                <span className="font-medium text-muted">Environment changes</span>
                {hiddenHashCount > 0 && (
                  <button
                    type="button"
                    onClick={() => setShowHashOnly((s) => !s)}
                    className="text-link hover:underline cursor-pointer"
                  >
                    {showHashOnly
                      ? `Hide ${hiddenHashCount} hash-only rows`
                      : `Show ${hiddenHashCount} hash-only rows`}
                  </button>
                )}
              </div>
              <div className="panel-surface rounded-[12px] border border-border overflow-x-auto">
                <table className="w-full text-xs">
                  <thead className="border-b border-border bg-raised/50 text-muted">
                    <tr>
                      <th className="py-2 px-3 text-start font-medium">Key</th>
                      <th className="py-2 px-3 text-start font-medium">Category</th>
                      <th className="py-2 px-3 text-start font-medium">Change</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-border">
                    {visibleEnv.map((env) => (
                      <tr
                        key={env.key}
                        className={env.only_hashes ? 'opacity-55' : undefined}
                      >
                        <td className="py-2 px-3 font-mono font-semibold text-text align-top">
                          {env.key}
                        </td>
                        <td className="py-2 px-3 text-muted align-top whitespace-nowrap">
                          {env.category}
                          {env.only_hashes ? ' (hashes only)' : ''}
                        </td>
                        <td className="py-2 px-3 align-top">
                          <TokenDiffText ops={env.diff.ops} />
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}

          {diff.sources.length > 0 && (
            <div className="space-y-1.5 text-xs">
              <div className="font-medium text-muted">Sources</div>
              <ul className="space-y-1">
                {diff.sources.map((src, i) => (
                  <li key={i} className="flex items-center gap-2 font-mono">
                    <StatusChip
                      tone={src.kind === 'added' ? 'success' : src.kind === 'removed' ? 'danger' : 'muted'}
                    >
                      {src.kind}
                    </StatusChip>
                    <span className="text-text">{src.name}</span>
                  </li>
                ))}
              </ul>
            </div>
          )}

          {diff.inputs.length > 0 && (
            <div className="space-y-2">
              <div className="text-xs font-medium text-muted">Changed inputs</div>
              <div className="space-y-2">
                {diff.inputs.map((inp, idx) => (
                  <div
                    key={`${inp.pname}-${idx}`}
                    className="rounded-[8px] border border-border bg-bg/50 p-3 space-y-2"
                  >
                    <div className="flex flex-wrap items-center gap-2 text-xs">
                      <StatusChip
                        tone={
                          inp.kind === 'upgraded'
                            ? 'teal'
                            : inp.kind === 'added'
                              ? 'success'
                              : inp.kind === 'removed'
                                ? 'danger'
                                : inp.kind === 'downgraded'
                                  ? 'warning'
                                  : 'violet'
                        }
                      >
                        {inp.kind}
                      </StatusChip>
                      <span className="font-mono font-semibold text-text">{inp.pname}</span>
                      {inp.a && inp.b && inp.a.version !== inp.b.version && (
                        <span className="font-mono text-muted">
                          {inp.a.version} → {inp.b.version}
                        </span>
                      )}
                      {inp.shared && <span className="text-muted">(shared)</span>}
                    </div>
                    {inp.diff && <DerivationNodeTree diff={inp.diff} depth={depth + 1} />}
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
}

export function DiffView() {
  const searchParams = useSearchParams();
  const { toast } = useFeedback();

  const [mode, setMode] = useState<'derivations' | 'closures'>('derivations');
  const [sourceA, setSourceA] = useState('sample:hello');
  const [sourceB, setSourceB] = useState('sample:hello-patched');
  const [buildMetaA, setBuildMetaA] = useState<string | null>(null);
  const [buildMetaB, setBuildMetaB] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [drvResult, setDrvResult] = useState<DerivationDiffResult | null>(null);
  const [clsResult, setClsResult] = useState<ClosureDiffResult | null>(null);

  useQuery({ queryKey: ['diff', 'status'], queryFn: api.getDiffStatus });

  const runCompare = async (
    targetMode = mode,
    aVal = sourceA,
    bVal = sourceB,
  ) => {
    setLoading(true);
    setErrorMsg(null);
    const toSource = (val: string) =>
      val.trim().startsWith('{') || val.trim().startsWith('[')
        ? { data: val.trim() }
        : { path: val.trim() };

    try {
      if (targetMode === 'derivations') {
        const res = await api.diffDerivations({
          a: toSource(aVal),
          b: toSource(bVal),
          recursive: true,
        });
        setDrvResult(res);
      } else {
        const res = await api.diffClosures({
          a: toSource(aVal),
          b: toSource(bVal),
        });
        setClsResult(res);
      }
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Diff failed.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (searchParams.get('example') !== 'hello') return;
    let cancelled = false;
    api
      .diffDerivations({
        a: { path: 'sample:hello' },
        b: { path: 'sample:hello-patched' },
        recursive: true,
      })
      .then((res) => {
        if (!cancelled) {
          setDrvResult(res);
          setErrorMsg(null);
        }
      })
      .catch((err) => {
        if (!cancelled) {
          setErrorMsg(err instanceof Error ? err.message : 'Diff failed.');
        }
      });
    return () => {
      cancelled = true;
    };
  }, [searchParams]);

  const copyMarkdownSummary = async () => {
    let md = '';
    if (mode === 'derivations' && drvResult) {
      const s = drvResult.summary;
      md = [
        `## Derivation diff: ${drvResult.root.a.name} → ${drvResult.root.b.name}`,
        `- Upgraded: ${s.upgraded.map((u) => `${u.pname} (${u.from} → ${u.to})`).join(', ') || 'none'}`,
        `- Added: ${s.added.join(', ') || 'none'}`,
        `- Removed: ${s.removed.join(', ') || 'none'}`,
        `- Rebuilt: ${s.rebuilt}`,
        `- Flag changes: ${s.flags.map((f) => `${f.derivation}:${f.key}`).join(', ') || 'none'}`,
      ].join('\n');
    } else if (mode === 'closures' && clsResult) {
      md = [
        `## Closure diff`,
        `- Size A: ${formatBytes(clsResult.size_a)} (${clsResult.paths_a} paths)`,
        `- Size B: ${formatBytes(clsResult.size_b)} (${clsResult.paths_b} paths)`,
        `- Delta: ${formatSignedBytes(clsResult.delta)}`,
        `- Counts: ${clsResult.counts.added} added, ${clsResult.counts.removed} removed, ${clsResult.counts.changed} changed, ${clsResult.counts.rebuilt} rebuilt`,
      ].join('\n');
    }
    if (!md) return;
    await navigator.clipboard.writeText(md).catch(() => {});
    toast({ tone: 'success', message: 'Summary copied as Markdown.' });
  };

  const maxAbsDelta = clsResult
    ? Math.max(...clsResult.changes.map((c) => Math.abs(c.delta)), 1)
    : 1;

  return (
    <div className="mx-auto max-w-[1120px] px-4 sm:px-6 py-8 space-y-6">
      <header className="flex flex-wrap items-end justify-between gap-4">
        <div className="space-y-1.5">
          <div className="text-[11px] font-mono uppercase tracking-[0.14em] text-muted">
            Compare
          </div>
          <h1 className="font-display text-3xl sm:text-4xl font-bold tracking-[-0.03em] text-text leading-[1.1]">
            Diff
          </h1>
          <p className="text-sm text-muted">
            See what was upgraded, added, removed or only rebuilt, and the cost in bytes.
          </p>
        </div>
        <Button
          variant="secondary"
          size="sm"
          onClick={() => {
            setSourceA('sample:hello');
            setSourceB(mode === 'derivations' ? 'sample:hello-patched' : 'sample:python');
            runCompare(mode, 'sample:hello', mode === 'derivations' ? 'sample:hello-patched' : 'sample:python');
          }}
        >
          <GitCompare className="h-3.5 w-3.5" />
          Load example
        </Button>
      </header>

      {/* Mode toggle + Inputs */}
      <section className="space-y-5 border-b border-border pb-6">
        <div className="flex gap-1 border-b border-border text-xs">
          <button
            type="button"
            onClick={() => setMode('derivations')}
            className={`relative px-3 pb-2.5 pt-1 font-medium cursor-pointer transition-colors ${
              mode === 'derivations'
                ? 'text-text after:absolute after:inset-x-1 after:bottom-0 after:h-[2px] after:bg-brand'
                : 'text-muted hover:text-text'
            }`}
          >
            Derivations
          </button>
          <button
            type="button"
            onClick={() => setMode('closures')}
            className={`relative px-3 pb-2.5 pt-1 font-medium cursor-pointer transition-colors ${
              mode === 'closures'
                ? 'text-text after:absolute after:inset-x-1 after:bottom-0 after:h-[2px] after:bg-brand'
                : 'text-muted hover:text-text'
            }`}
          >
            Closures
          </button>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4 items-start">
          <div className="space-y-2 min-w-0">
            <JsonInputPanel
              id="diff-a"
              label="Side A (sample name, store path, or pasted JSON)"
              meta={buildMetaA}
              value={sourceA}
              onChange={(next) => {
                setSourceA(next);
                setBuildMetaA(null);
              }}
            />
            <div className="rounded-[10px] border border-border bg-surface/60 p-3 space-y-1.5">
              <div className="text-[11px] font-medium text-muted">
                Analyse my build (Side A)
              </div>
              <WorkspaceBuildPicker
                kind={mode === 'derivations' ? 'derivation' : 'closure'}
                label="Load Side A"
                compact
                returnPath="/app/diff"
                disabled={loading}
                onLoaded={(jsonText, meta) => {
                  setSourceA(jsonText);
                  setBuildMetaA(`${meta.sandbox}: ${meta.installable}`);
                  toast({
                    tone: 'info',
                    message: `Loaded Side A from ${meta.sandbox} (${meta.installable}).`,
                  });
                }}
              />
            </div>
          </div>

          <div className="space-y-2 min-w-0">
            <JsonInputPanel
              id="diff-b"
              label="Side B (sample name, store path, or pasted JSON)"
              meta={buildMetaB}
              value={sourceB}
              onChange={(next) => {
                setSourceB(next);
                setBuildMetaB(null);
              }}
            />
            <div className="rounded-[10px] border border-border bg-surface/60 p-3 space-y-1.5">
              <div className="text-[11px] font-medium text-muted">
                Analyse my build (Side B)
              </div>
              <WorkspaceBuildPicker
                kind={mode === 'derivations' ? 'derivation' : 'closure'}
                label="Load Side B"
                compact
                returnPath="/app/diff"
                disabled={loading}
                onLoaded={(jsonText, meta) => {
                  setSourceB(jsonText);
                  setBuildMetaB(`${meta.sandbox}: ${meta.installable}`);
                  toast({
                    tone: 'info',
                    message: `Loaded Side B from ${meta.sandbox} (${meta.installable}).`,
                  });
                }}
              />
            </div>
          </div>
        </div>

        <div className="flex items-center justify-end gap-2">
          {((mode === 'derivations' && drvResult) || (mode === 'closures' && clsResult)) && (
            <Button variant="secondary" size="sm" onClick={copyMarkdownSummary}>
              <Copy className="h-3.5 w-3.5" />
              Copy summary
            </Button>
          )}
          <Button variant="primary" disabled={loading} onClick={() => runCompare()}>
            {loading ? 'Comparing...' : 'Compare'}
          </Button>
        </div>
      </section>

      {errorMsg && <ErrorState message={errorMsg} />}

      {mode === 'derivations' && !drvResult && !loading && (
        <EmptyState
          title="Compare two derivations"
          description="See which compiler flags, sources, or upgraded inputs caused a rebuild."
          action={
            <Button
              variant="primary"
              onClick={() => runCompare('derivations', 'sample:hello', 'sample:hello-patched')}
            >
              Compare hello vs hello-patched
            </Button>
          }
        />
      )}

      {mode === 'derivations' && drvResult && (
        <div className="space-y-6">
          {drvResult.warnings.length > 0 && (
            <div className="rounded-[10px] border border-warning/30 bg-warning/[0.06] px-3.5 py-2.5 text-xs text-warning space-y-1">
              {drvResult.warnings.map((w, i) => (
                <p key={i}>{w}</p>
              ))}
            </div>
          )}
          <div className="panel-surface rounded-[14px] border border-border p-5 space-y-4">
            <p className="text-sm text-text leading-relaxed">
              Compared <strong>{drvResult.summary.compared}</strong> derivations:{' '}
              {drvResult.summary.upgraded.length > 0 && (
                <span>
                  upgraded{' '}
                  <strong>
                    {drvResult.summary.upgraded.map((u) => `${u.pname} ${u.from} → ${u.to}`).join(', ')}
                  </strong>
                  ,{' '}
                </span>
              )}
              {drvResult.summary.added.length > 0 && (
                <span>
                  added <strong>{drvResult.summary.added.join(', ')}</strong>,{' '}
                </span>
              )}
              {drvResult.summary.removed.length > 0 && (
                <span>
                  removed <strong>{drvResult.summary.removed.join(', ')}</strong>,{' '}
                </span>
              )}
              and rebuilt <strong>{drvResult.summary.rebuilt}</strong> dependents.
            </p>

            {drvResult.summary.flags.length > 0 && (
              <div className="flex flex-wrap items-center gap-2 text-xs">
                <span className="text-muted">Flag changes:</span>
                {drvResult.summary.flags.map((f, i) => (
                  <StatusChip key={i} tone="warning">
                    {f.derivation}: {f.key}
                  </StatusChip>
                ))}
              </div>
            )}
          </div>

          <DerivationNodeTree diff={drvResult.root} />
        </div>
      )}

      {mode === 'closures' && !clsResult && !loading && (
        <EmptyState
          title="Compare two closures"
          description="See which packages were added, removed, or changed and how much each moved the total size."
          action={
            <Button
              variant="primary"
              onClick={() => runCompare('closures', 'sample:hello', 'sample:python')}
            >
              Compare hello vs python
            </Button>
          }
        />
      )}

      {mode === 'closures' && clsResult && (
        <div className="space-y-5">
          {clsResult.warnings.length > 0 && (
            <div className="rounded-[10px] border border-warning/30 bg-warning/[0.06] px-3.5 py-2.5 text-xs text-warning space-y-1">
              {clsResult.warnings.map((w, i) => (
                <p key={i}>{w}</p>
              ))}
            </div>
          )}
          <div className="grid grid-cols-1 sm:grid-cols-3 lg:grid-cols-[1fr_1fr_1fr_auto] gap-3 items-stretch tabular-nums">
            <div className="panel-surface rounded-[12px] border border-border px-4 py-3">
              <div className="text-[11px] font-mono uppercase tracking-[0.08em] text-muted">
                Size A ({clsResult.paths_a} paths)
              </div>
              <div className="mt-0.5 font-display text-2xl font-bold tracking-[-0.02em] text-text">
                {formatBytes(clsResult.size_a)}
              </div>
            </div>
            <div className="panel-surface rounded-[12px] border border-border px-4 py-3">
              <div className="text-[11px] font-mono uppercase tracking-[0.08em] text-muted">
                Size B ({clsResult.paths_b} paths)
              </div>
              <div className="mt-0.5 font-display text-2xl font-bold tracking-[-0.02em] text-text">
                {formatBytes(clsResult.size_b)}
              </div>
            </div>
            <div className="panel-surface rounded-[12px] border border-border px-4 py-3">
              <div className="text-[11px] font-mono uppercase tracking-[0.08em] text-muted">Delta</div>
              <div
                className={`mt-0.5 font-display text-2xl font-bold tracking-[-0.02em] ${
                  clsResult.delta > 0 ? 'text-warning' : clsResult.delta < 0 ? 'text-success' : 'text-text'
                }`}
              >
                {formatSignedBytes(clsResult.delta)}
              </div>
            </div>
            <div className="panel-surface rounded-[12px] border border-border px-4 py-3 flex flex-wrap lg:grid lg:grid-cols-2 items-center gap-1.5 text-xs">
              <StatusChip tone="success">{clsResult.counts.added} added</StatusChip>
              <StatusChip tone="danger">{clsResult.counts.removed} removed</StatusChip>
              <StatusChip tone="teal">{clsResult.counts.changed} changed</StatusChip>
              <StatusChip tone="violet">{clsResult.counts.rebuilt} rebuilt</StatusChip>
            </div>
          </div>

          <div className="panel-surface rounded-[14px] border border-border overflow-x-auto">
            <table className="w-full text-sm">
              <thead className="border-b border-border bg-raised/50 text-xs text-muted">
                <tr>
                  <th className="py-2.5 px-4 text-start font-medium">Package</th>
                  <th className="py-2.5 px-4 text-start font-medium">Status</th>
                  <th className="py-2.5 px-4 text-start font-medium">Versions</th>
                  <th className="py-2.5 px-4 text-end font-medium">Delta</th>
                  <th className="py-2.5 px-4 text-start font-medium w-[180px]">Impact</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border tabular-nums text-xs">
                {clsResult.changes
                  .slice()
                  .sort((a, b) => Math.abs(b.delta) - Math.abs(a.delta))
                  .map((c) => {
                  const pct = Math.min(100, (Math.abs(c.delta) / maxAbsDelta) * 100);
                  return (
                    <tr key={c.pname} className="hover:bg-raised/40">
                      <td className="py-2.5 px-4 font-mono text-text font-medium">{c.pname}</td>
                      <td className="py-2.5 px-4">
                        <StatusChip
                          tone={
                            c.kind === 'added'
                              ? 'success'
                              : c.kind === 'removed'
                                ? 'danger'
                                : c.kind === 'upgraded'
                                  ? 'teal'
                                  : 'violet'
                          }
                        >
                          {c.kind}
                        </StatusChip>
                      </td>
                      <td className="py-2.5 px-4 font-mono text-muted">
                        {c.a_versions.join(',') || '—'} → {c.b_versions.join(',') || '—'}
                      </td>
                      <td
                        className={`py-2.5 px-4 text-end font-mono font-semibold ${
                          c.delta > 0 ? 'text-warning' : c.delta < 0 ? 'text-success' : 'text-muted'
                        }`}
                      >
                        {formatSignedBytes(c.delta)}
                      </td>
                      <td className="py-2.5 px-4">
                        <div className="h-2 w-full rounded bg-raised overflow-hidden flex">
                          <div
                            className="h-full rounded"
                            style={{
                              width: `${Math.max(2, pct)}%`,
                              backgroundColor: c.delta >= 0 ? 'var(--warning)' : 'var(--success)',
                            }}
                          />
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  );
}
