'use client';

import React, { useEffect, useMemo, useState } from 'react';
import dynamic from 'next/dynamic';
import { useRouter, useSearchParams } from 'next/navigation';
import { useQuery } from '@tanstack/react-query';
import {
  AlertTriangle,
  ChevronRight,
  Download,
  FlaskConical,
  Search,
  Upload,
} from 'lucide-react';
import { api } from '@/lib/api/client';
import { isApiError } from '@/lib/api/errors';
import {
  Button,
  CopyButton,
  EmptyState,
  ErrorState,
  Input,
  Skeleton,
  StatusChip,
  Textarea,
} from '@/components/ui/Primitives';
import { WeightsTreemap } from '@/components/graph/WeightsTreemap';
import { byteLength, formatBytes, truncateStorePath } from '@/lib/format/format';
import { LIMITS } from '@/content/site';
import { useFeedback } from '@/components/providers/Providers';
import { WorkspaceBuildPicker } from '@/components/workspace/WorkspaceBuildPicker';
import type { ClosureOut, NodeDetailOut } from '@/lib/api/types';

const ClosureFlowGraph = dynamic(
  () => import('@/components/graph/ClosureFlowGraph').then((m) => m.ClosureFlowGraph),
  { ssr: false, loading: () => <Skeleton className="h-[520px] w-full" /> },
);

const PATH_INFO_CMD = 'nix path-info --recursive --json $(which hello) > hello.json';

type ViewTab = 'graph' | 'table' | 'weight' | 'export';
type SortKey = 'name' | 'size' | 'closure_size' | 'referrers' | 'depth';

export function ClosuresView() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const { toast } = useFeedback();

  const viewParam = (searchParams.get('view') as ViewTab) || 'graph';
  const sampleParam = searchParams.get('sample') || '';

  const [inputMode, setInputMode] = useState<'sample' | 'path' | 'paste' | 'workspace'>('sample');
  const [selectedSample, setSelectedSample] = useState(sampleParam || 'python');
  const [storePath, setStorePath] = useState('');
  const [pasteText, setPasteText] = useState('');
  const [edgeMode, setEdgeMode] = useState<'reduced' | 'all' | 'none'>('reduced');
  const [searchNode, setSearchNode] = useState('');

  const [closure, setClosure] = useState<ClosureOut | null>(null);
  const [selectedNodeId, setSelectedNodeId] = useState<string | null>(null);
  const [nodeDetail, setNodeDetail] = useState<NodeDetailOut | null>(null);
  const [analysing, setAnalysing] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [sortKey, setSortKey] = useState<SortKey>('size');
  const [sortDesc, setSortDesc] = useState(true);
  const [weightBy, setWeightBy] = useState<'package' | 'pname'>('pname');
  const [lastPayload, setLastPayload] = useState<{
    path?: string;
    data?: string;
    edges?: 'reduced' | 'all' | 'none';
  } | null>(null);

  const statusQuery = useQuery({
    queryKey: ['closures', 'status'],
    queryFn: api.getClosureStatus,
  });

  const weightsQuery = useQuery({
    queryKey: ['closures', closure?.id, 'weights', weightBy],
    queryFn: () => api.getClosureWeights(closure!.id, { top: 12, by: weightBy }),
    enabled: Boolean(closure && viewParam === 'weight'),
  });

  const mermaidQuery = useQuery({
    queryKey: ['closures', closure?.id, 'mermaid', selectedNodeId],
    queryFn: () =>
      api.getClosureMermaid(closure!.id, {
        highlight: nodeDetail?.node.pname,
        limit: 25,
      }),
    enabled: Boolean(closure && viewParam === 'export'),
  });

  const setView = (next: ViewTab) => {
    const sp = new URLSearchParams(searchParams.toString());
    sp.set('view', next);
    router.replace(`/app/closures?${sp.toString()}`);
  };

  const runAnalysis = async (payload: {
    path?: string;
    data?: string;
    edges?: 'reduced' | 'all' | 'none';
  }) => {
    setAnalysing(true);
    setErrorMsg(null);
    setSelectedNodeId(null);
    setNodeDetail(null);
    setLastPayload({ ...payload, edges: payload.edges ?? edgeMode });
    try {
      const res = await api.analyseClosure({ ...payload, edges: payload.edges ?? edgeMode });
      setClosure(res);
      if (res.nodes.length > 0) {
        const heavy =
          res.nodes.find((n) => n.pname === 'glibc') ?? res.nodes[0];
        if (heavy) setSelectedNodeId(heavy.id);
      }
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Analysis failed.');
    } finally {
      setAnalysing(false);
    }
  };

  // Auto-load sample if passed via URL query param
  useEffect(() => {
    if (!sampleParam || closure) return;
    let cancelled = false;
    api
      .analyseClosure({ path: `sample:${sampleParam}`, edges: edgeMode })
      .then((res) => {
        if (cancelled) return;
        setSelectedSample(sampleParam);
        setLastPayload({ path: `sample:${sampleParam}`, edges: edgeMode });
        setClosure(res);
        setErrorMsg(null);
        if (res.nodes.length > 0) {
          const heavy = res.nodes.find((n) => n.pname === 'glibc') ?? res.nodes[0];
          if (heavy) setSelectedNodeId(heavy.id);
        }
      })
      .catch((err) => {
        if (!cancelled) {
          setErrorMsg(err instanceof Error ? err.message : 'Analysis failed.');
        }
      });
    return () => {
      cancelled = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [sampleParam]);

  // Fetch node detail whenever selected node changes
  const retriedAnalysisRef = React.useRef<string | null>(null);
  useEffect(() => {
    if (!closure || !selectedNodeId) return;
    let cancelled = false;
    api
      .getClosureNode(closure.id, selectedNodeId)
      .then((detail) => {
        if (!cancelled) {
          retriedAnalysisRef.current = null;
          setNodeDetail(detail);
        }
      })
      .catch((err) => {
        if (cancelled) return;
        const retryKey = `${closure.id}:${selectedNodeId}`;
        if (
          isApiError(err) &&
          err.status === 404 &&
          lastPayload &&
          retriedAnalysisRef.current !== retryKey
        ) {
          retriedAnalysisRef.current = retryKey;
          // Analysis expired on server: re-run transparently with same input per SPEC §10.7
          api
            .analyseClosure(lastPayload)
            .then((refreshed) => {
              if (cancelled) return;
              setClosure(refreshed);
              return api.getClosureNode(refreshed.id, selectedNodeId);
            })
            .then((detail) => {
              if (!cancelled && detail) setNodeDetail(detail);
            })
            .catch(() => {
              if (!cancelled) setNodeDetail(null);
            });
          return;
        }
        setNodeDetail(null);
      });
    return () => {
      cancelled = true;
    };
  }, [closure, lastPayload, selectedNodeId]);

  const whyIds = useMemo(
    () => new Set<string>(nodeDetail?.why.map((n) => n.id) ?? []),
    [nodeDetail],
  );

  const sortedNodes = useMemo(() => {
    if (!closure) return [];
    const q = searchNode.toLowerCase().trim();
    const list = q
      ? closure.nodes.filter(
          (n) =>
            n.name.toLowerCase().includes(q) ||
            n.pname.toLowerCase().includes(q) ||
            n.hash.toLowerCase().includes(q),
        )
      : [...closure.nodes];
    list.sort((a, b) => {
      const dir = sortDesc ? -1 : 1;
      if (sortKey === 'name') return a.name.localeCompare(b.name) * dir;
      return (a[sortKey] - b[sortKey]) * dir;
    });
    return list;
  }, [closure, searchNode, sortDesc, sortKey]);

  const pasteBytes = byteLength(pasteText);

  const handleSort = (key: SortKey) => {
    if (sortKey === key) setSortDesc((d) => !d);
    else {
      setSortKey(key);
      setSortDesc(key !== 'name');
    }
  };

  const handleDownloadJson = () => {
    if (!closure) return;
    const blob = new Blob([JSON.stringify(closure, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `closure-${closure.id}.json`;
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="mx-auto max-w-[1200px] px-4 sm:px-6 py-8 space-y-6">
      <header className="flex flex-wrap items-end justify-between gap-4">
        <div className="space-y-1.5">
          <div className="text-[11px] font-mono uppercase tracking-[0.14em] text-muted">
            Inspect
          </div>
          <h1 className="font-display text-3xl sm:text-4xl font-bold tracking-[-0.03em] text-text leading-[1.1]">
            Closure analyser
          </h1>
          <p className="text-sm text-muted">
            Inspect package sizes, dependency layers, and the shortest reason a package is there.
          </p>
        </div>
        {closure && lastPayload?.path?.startsWith('sample:') && (
          <StatusChip
            tone="violet"
            icon={<FlaskConical className="h-3 w-3" />}
            title="Built-in sample closures use illustrative sizes and hashes."
          >
            Sample sizes illustrative
          </StatusChip>
        )}
      </header>

      {/* Input panel */}
      <section className="space-y-5 border-b border-border pb-6">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-border">
          <div className="flex flex-wrap gap-1 text-xs">
            {(
              [
                { id: 'sample', label: 'Sample' },
                { id: 'path', label: 'Store path' },
                { id: 'paste', label: 'Paste / upload JSON' },
                { id: 'workspace', label: 'Analyse my build' },
              ] as const
            ).map((tab) => (
              <button
                key={tab.id}
                type="button"
                onClick={() => setInputMode(tab.id)}
                className={`relative px-3 pb-2.5 pt-1 font-medium cursor-pointer transition-colors whitespace-nowrap ${
                  inputMode === tab.id
                    ? 'text-text after:absolute after:inset-x-1 after:bottom-0 after:h-[2px] after:bg-brand'
                    : 'text-muted hover:text-text'
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>

          <select
            aria-label="Edge reduction mode"
            value={edgeMode}
            onChange={(e) => setEdgeMode(e.target.value as 'reduced' | 'all' | 'none')}
            className="mb-1.5 h-8 rounded-[6px] border border-border hover:border-border-strong bg-surface px-2.5 text-xs text-text transition-colors"
          >
            <option value="reduced">Edges: reduced</option>
            <option value="all">Edges: all</option>
            <option value="none">Edges: none</option>
          </select>
        </div>

        {inputMode === 'sample' && (
          <div className="flex flex-wrap items-center gap-3">
            <select
              aria-label="Choose a sample closure"
              value={selectedSample}
              onChange={(e) => setSelectedSample(e.target.value)}
              className="h-9 rounded-[6px] border border-border hover:border-border-strong bg-surface px-3 text-sm text-text transition-colors"
            >
              {(statusQuery.data?.samples ?? ['hello', 'hello-patched', 'python']).map((s) => (
                <option key={s} value={s}>
                  sample:{s}
                </option>
              ))}
            </select>
            <Button
              variant="primary"
              disabled={analysing}
              onClick={() => runAnalysis({ path: `sample:${selectedSample}` })}
            >
              {analysing ? 'Analysing...' : 'Analyse closure'}
            </Button>
          </div>
        )}

        {inputMode === 'path' && (
          <div className="space-y-2">
            <div className="flex flex-wrap gap-2">
              <Input
                value={storePath}
                onChange={(e) => setStorePath(e.target.value)}
                disabled={!statusQuery.data?.nix_available}
                placeholder="/nix/store/... or /run/current-system"
                className="flex-1 min-w-[240px] font-mono text-xs"
              />
              <Button
                variant="primary"
                disabled={!statusQuery.data?.nix_available || analysing || !storePath.trim()}
                onClick={() => runAnalysis({ path: storePath.trim() })}
              >
                Analyse closure
              </Button>
            </div>
            {!statusQuery.data?.nix_available && (
              <p className="text-xs text-muted">
                Nix is not installed on this server, so store paths cannot be queried directly. Use
                a sample or paste JSON from your machine.
              </p>
            )}
          </div>
        )}

        {inputMode === 'paste' && (
          <div className="space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2 rounded-[6px] border border-border bg-bg px-3 py-2 text-xs">
              <code className="font-mono text-text truncate">{PATH_INFO_CMD}</code>
              <CopyButton value={PATH_INFO_CMD} label="Copy command" />
            </div>
            <Textarea
              value={pasteText}
              onChange={(e) => setPasteText(e.target.value)}
              rows={5}
              placeholder='Paste output of `nix path-info --recursive --json ...`'
              className="font-mono text-xs"
            />
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="flex items-center gap-3 text-xs text-muted tabular-nums">
                <span>Size: {formatBytes(pasteBytes)} / {formatBytes(LIMITS.closurePasteBytes)}</span>
                <label className="inline-flex items-center gap-1.5 text-link hover:underline cursor-pointer">
                  <Upload className="h-3.5 w-3.5" />
                  <span>Upload JSON file</span>
                  <input
                    type="file"
                    accept=".json,application/json"
                    className="sr-only"
                    onChange={async (e) => {
                      const f = e.target.files?.[0];
                      if (!f) return;
                      if (f.size > LIMITS.closurePasteBytes) {
                        toast({ tone: 'danger', message: 'File exceeds the 32 MiB limit.' });
                        return;
                      }
                      setPasteText(await f.text());
                    }}
                  />
                </label>
              </div>
              <Button
                variant="primary"
                disabled={analysing || !pasteText.trim() || pasteBytes > LIMITS.closurePasteBytes}
                onClick={() => runAnalysis({ data: pasteText })}
              >
                {analysing ? 'Analysing...' : 'Analyse JSON'}
              </Button>
            </div>
          </div>
        )}

        {inputMode === 'workspace' && (
          <div className="space-y-2.5">
            <p className="text-xs text-muted">
              Select a workspace sandbox and installable (such as{' '}
              <code className="font-mono">./result</code>,{' '}
              <code className="font-mono">/root/.nix-profile</code> or{' '}
              <code className="font-mono">path:/root/project#default</code>) to extract its runtime
              closure JSON and inspect it here.
            </p>
            <WorkspaceBuildPicker
              kind="closure"
              label="Analyse my build"
              returnPath="/app/closures"
              disabled={analysing}
              onLoaded={async (jsonText, meta) => {
                setPasteText(jsonText);
                toast({
                  tone: 'info',
                  message: `Loaded closure from ${meta.sandbox} (${meta.installable}).`,
                });
                await runAnalysis({ data: jsonText });
              }}
            />
          </div>
        )}
      </section>

      {errorMsg && <ErrorState message={errorMsg} />}

      {!closure && !analysing ? (
        <EmptyState
          title="Analyse a closure to see what it is made of."
          description="Pick one of the built-in samples or paste output from nix path-info --recursive --json."
          action={
            <Button
              variant="primary"
              onClick={() => {
                setSelectedSample('python');
                runAnalysis({ path: 'sample:python' });
              }}
            >
              Try sample:python
            </Button>
          }
        />
      ) : closure ? (
        <div className="space-y-5">
          {/* Summary strip */}
          <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 flex-1 tabular-nums">
              <div className="panel-surface rounded-[12px] border border-border px-4 py-3">
                <div className="text-[11px] font-mono uppercase tracking-[0.08em] text-muted">Packages</div>
                <div className="mt-0.5 font-display text-2xl font-bold tracking-[-0.02em] text-text">
                  {closure.path_count}
                </div>
              </div>
              <div className="panel-surface rounded-[12px] border border-border px-4 py-3">
                <div className="text-[11px] font-mono uppercase tracking-[0.08em] text-muted">Total size</div>
                <div
                  className="mt-0.5 font-display text-2xl font-bold tracking-[-0.02em] text-text"
                  title={`${closure.total_size} bytes`}
                >
                  {formatBytes(closure.total_size)}
                </div>
              </div>
              <div className="panel-surface rounded-[12px] border border-border px-4 py-3">
                <div className="text-[11px] font-mono uppercase tracking-[0.08em] text-muted">Edges</div>
                <div className="mt-0.5 font-display text-2xl font-bold tracking-[-0.02em] text-text">
                  {closure.edge_count}
                </div>
              </div>
              <div className="panel-surface rounded-[12px] border border-border px-4 py-3">
                <div className="text-[11px] font-mono uppercase tracking-[0.08em] text-muted">Complete</div>
                <div className="mt-0.5 font-display text-2xl font-bold tracking-[-0.02em] text-text">
                  {closure.complete ? 'Yes' : 'Partial'}
                </div>
              </div>
            </div>

            <div className="inline-flex self-start lg:self-center rounded-[8px] border border-border bg-bg p-0.5 text-xs">
              {(
                [
                  { id: 'graph', label: 'Graph' },
                  { id: 'table', label: 'Table' },
                  { id: 'weight', label: 'Weight' },
                  { id: 'export', label: 'Export' },
                ] as const
              ).map((tab) => (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setView(tab.id)}
                  className={`px-3 py-1.5 rounded-[6px] font-medium cursor-pointer transition-colors ${
                    viewParam === tab.id ? 'bg-raised text-brand shadow-xs' : 'text-muted hover:text-text'
                  }`}
                >
                  {tab.label}
                </button>
              ))}
            </div>
          </div>

          {closure.warnings.length > 0 && (
            <div className="rounded-[10px] border border-warning/30 bg-warning/[0.06] p-3 text-xs text-warning space-y-1">
              {closure.warnings.map((w, i) => (
                <div key={i} className="flex items-center gap-1.5">
                  <AlertTriangle className="h-3.5 w-3.5 shrink-0" strokeWidth={1.5} />
                  <span>{w}</span>
                </div>
              ))}
            </div>
          )}

          {/* Graph + Node Detail */}
          {viewParam === 'graph' && (
            <div className="grid grid-cols-1 lg:grid-cols-[1fr_320px] gap-4">
              <div className="space-y-3 min-w-0">
                <div className="relative max-w-xs">
                  <Search className="h-4 w-4 text-muted absolute start-3 top-1/2 -translate-y-1/2" />
                  <Input
                    value={searchNode}
                    onChange={(e) => {
                      const val = e.target.value;
                      setSearchNode(val);
                      const hit = closure.nodes.find((n) =>
                        n.pname.toLowerCase().includes(val.toLowerCase().trim()),
                      );
                      if (val.trim() && hit) setSelectedNodeId(hit.id);
                    }}
                    placeholder="Find package to highlight..."
                    className="h-8 ps-9 text-xs"
                  />
                </div>
                <ClosureFlowGraph
                  closure={closure}
                  selectedId={selectedNodeId}
                  whyIds={whyIds}
                  onSelectNode={(id) => setSelectedNodeId(id)}
                />
              </div>

              {/* Node inspector panel */}
              <aside className="panel-surface rounded-[14px] border border-border p-4 space-y-4 h-fit">
                {!nodeDetail ? (
                  <p className="text-sm text-muted">
                    Select any package node to inspect its sizes, references, and shortest why-chain.
                  </p>
                ) : (
                  <>
                    <div>
                      <div className="font-mono text-base font-bold text-text">
                        {nodeDetail.node.pname}
                      </div>
                      <div className="text-xs text-muted font-mono">
                        {nodeDetail.node.version || 'no version'}
                      </div>
                      <div className="mt-1.5 flex items-center justify-between gap-2 text-[11px] font-mono text-muted">
                        <span className="truncate" title={nodeDetail.node.path}>
                          {truncateStorePath(nodeDetail.node.path)}
                        </span>
                        <CopyButton value={nodeDetail.node.path} label="Copy" />
                      </div>
                    </div>

                    <dl className="grid grid-cols-2 gap-2 border-y border-border py-3 text-xs tabular-nums">
                      <div>
                        <dt className="text-muted">Package size</dt>
                        <dd className="font-semibold text-text mt-0.5">
                          {formatBytes(nodeDetail.node.size)}
                        </dd>
                      </div>
                      <div>
                        <dt className="text-muted">Closure size</dt>
                        <dd className="font-semibold text-text mt-0.5">
                          {formatBytes(nodeDetail.node.closure_size)}
                        </dd>
                      </div>
                      <div>
                        <dt className="text-muted">Closure count</dt>
                        <dd className="font-semibold text-text mt-0.5">
                          {nodeDetail.node.closure_count} packages
                        </dd>
                      </div>
                      <div>
                        <dt className="text-muted">Depth</dt>
                        <dd className="font-semibold text-text mt-0.5">{nodeDetail.node.depth}</dd>
                      </div>
                    </dl>

                    <div>
                      <h3 className="text-xs font-medium text-muted mb-2">Why is this here?</h3>
                      <nav aria-label="Dependency why chain" className="flex flex-wrap items-center gap-1 text-xs font-mono">
                        {nodeDetail.why.map((step, i) => (
                          <React.Fragment key={step.id}>
                            {i > 0 && <ChevronRight className="h-3 w-3 text-brand shrink-0" />}
                            <button
                              type="button"
                              onClick={() => setSelectedNodeId(step.id)}
                              className={`rounded px-1.5 py-0.5 cursor-pointer ${
                                step.id === nodeDetail.node.id
                                  ? 'bg-brand/15 text-brand font-semibold'
                                  : 'bg-raised text-text hover:text-link'
                              }`}
                            >
                              {step.pname}
                            </button>
                          </React.Fragment>
                        ))}
                      </nav>
                    </div>

                    <div className="space-y-2 text-xs">
                      <div>
                        <span className="text-muted font-medium">
                          References ({nodeDetail.references.length}):
                        </span>{' '}
                        {nodeDetail.references.length === 0 ? (
                          <span className="text-muted">none</span>
                        ) : (
                          nodeDetail.references.map((r, i) => (
                            <React.Fragment key={r.id}>
                              {i > 0 && ', '}
                              <button
                                type="button"
                                onClick={() => setSelectedNodeId(r.id)}
                                className="font-mono text-link hover:underline cursor-pointer"
                              >
                                {r.pname}
                              </button>
                            </React.Fragment>
                          ))
                        )}
                      </div>
                      <div>
                        <span className="text-muted font-medium">
                          Referrers ({nodeDetail.referrers.length}):
                        </span>{' '}
                        {nodeDetail.referrers.length === 0 ? (
                          <span className="text-muted">none (root)</span>
                        ) : (
                          nodeDetail.referrers.map((r, i) => (
                            <React.Fragment key={r.id}>
                              {i > 0 && ', '}
                              <button
                                type="button"
                                onClick={() => setSelectedNodeId(r.id)}
                                className="font-mono text-link hover:underline cursor-pointer"
                              >
                                {r.pname}
                              </button>
                            </React.Fragment>
                          ))
                        )}
                      </div>
                    </div>
                  </>
                )}
              </aside>
            </div>
          )}

          {/* Table view */}
          {viewParam === 'table' && (
            <div className="space-y-3">
              <div className="relative max-w-xs">
                <Search className="h-4 w-4 text-muted absolute start-3 top-1/2 -translate-y-1/2" />
                <Input
                  value={searchNode}
                  onChange={(e) => setSearchNode(e.target.value)}
                  placeholder="Filter packages..."
                  className="h-8 ps-9 text-xs"
                />
              </div>
              <div className="panel-surface rounded-[14px] border border-border overflow-x-auto">
                <table className="w-full text-sm">
                  <thead className="border-b border-border bg-raised/50 text-xs text-muted">
                    <tr>
                      <th className="py-2.5 px-4 text-start">
                        <button type="button" onClick={() => handleSort('name')} className="cursor-pointer hover:text-text">
                          Package
                        </button>
                      </th>
                      <th className="py-2.5 px-4 text-start font-medium">Version</th>
                      <th className="py-2.5 px-4 text-end">
                        <button type="button" onClick={() => handleSort('size')} className="cursor-pointer hover:text-text">
                          Size
                        </button>
                      </th>
                      <th className="py-2.5 px-4 text-end">
                        <button type="button" onClick={() => handleSort('closure_size')} className="cursor-pointer hover:text-text">
                          Closure size
                        </button>
                      </th>
                      <th className="py-2.5 px-4 text-end">
                        <button type="button" onClick={() => handleSort('referrers')} className="cursor-pointer hover:text-text">
                          Referrers
                        </button>
                      </th>
                      <th className="py-2.5 px-4 text-end">
                        <button type="button" onClick={() => handleSort('depth')} className="cursor-pointer hover:text-text">
                          Depth
                        </button>
                      </th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-border tabular-nums">
                    {sortedNodes.map((n) => (
                      <tr
                        key={n.id}
                        onClick={() => {
                          setSelectedNodeId(n.id);
                          setView('graph');
                        }}
                        className="hover:bg-raised/40 cursor-pointer"
                      >
                        <td className="py-2.5 px-4 font-mono text-xs text-text">{n.pname}</td>
                        <td className="py-2.5 px-4 font-mono text-xs text-muted">{n.version || '—'}</td>
                        <td className="py-2.5 px-4 text-end text-xs" title={`${n.size} bytes`}>
                          {formatBytes(n.size)}
                        </td>
                        <td className="py-2.5 px-4 text-end text-xs text-muted" title={`${n.closure_size} bytes`}>
                          {formatBytes(n.closure_size)}
                        </td>
                        <td className="py-2.5 px-4 text-end text-xs text-muted">{n.referrers}</td>
                        <td className="py-2.5 px-4 text-end text-xs text-muted">{n.depth}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}

          {/* Weight treemap */}
          {viewParam === 'weight' && (
            <div className="space-y-4">
              <div className="flex items-center justify-between gap-3">
                <p className="text-sm text-muted">
                  Where the bytes live across this closure. Click a rectangle to inspect its why-chain.
                </p>
                <div className="inline-flex rounded-[6px] border border-border bg-surface p-0.5 text-xs">
                  <button
                    type="button"
                    onClick={() => setWeightBy('pname')}
                    className={`px-2.5 py-1 rounded-[4px] cursor-pointer ${
                      weightBy === 'pname' ? 'bg-raised text-text' : 'text-muted'
                    }`}
                  >
                    By name
                  </button>
                  <button
                    type="button"
                    onClick={() => setWeightBy('package')}
                    className={`px-2.5 py-1 rounded-[4px] cursor-pointer ${
                      weightBy === 'package' ? 'bg-raised text-text' : 'text-muted'
                    }`}
                  >
                    By path
                  </button>
                </div>
              </div>
              {weightsQuery.data ? (
                <WeightsTreemap
                  weights={weightsQuery.data}
                  onSelect={(key) => {
                    setSelectedNodeId(key);
                    setView('graph');
                  }}
                />
              ) : (
                <Skeleton className="h-[380px] w-full" />
              )}
            </div>
          )}

          {/* Export */}
          {viewParam === 'export' && (
            <div className="space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <h2 className="font-display text-base font-bold text-text">Mermaid diagram</h2>
                <div className="flex items-center gap-2">
                  {mermaidQuery.data && (
                    <CopyButton value={mermaidQuery.data} label="Copy Mermaid" />
                  )}
                  <Button variant="secondary" size="sm" onClick={handleDownloadJson}>
                    <Download className="h-3.5 w-3.5" />
                    Download JSON
                  </Button>
                </div>
              </div>
              <pre
                dir="ltr"
                className="panel-surface no-ligatures overflow-x-auto rounded-[14px] border border-border p-4 font-mono text-xs text-text leading-relaxed"
              >
                {mermaidQuery.data ?? 'Generating Mermaid diagram...'}
              </pre>
            </div>
          )}
        </div>
      ) : null}
    </div>
  );
}
