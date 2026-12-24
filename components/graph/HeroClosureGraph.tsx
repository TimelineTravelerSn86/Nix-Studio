'use client';

import React, { useMemo, useState } from 'react';
import type { ClosureOut, NodeOut } from '@/lib/api/types';
import { formatBytes } from '@/lib/format/format';

interface HeroClosureGraphProps {
  closure: ClosureOut;
}

/**
 * Compute shortest path from root (depth 0) to target node using BFS over edges.
 */
function computeWhyChain(closure: ClosureOut, targetId: string): Set<string> {
  const rootId = closure.roots[0] ?? closure.nodes[0]?.id;
  if (!rootId) return new Set([targetId]);
  if (rootId === targetId) return new Set([rootId]);

  const adj = new Map<string, string[]>();
  for (const [src, dst] of closure.edges) {
    const list = adj.get(src);
    if (list) list.push(dst);
    else adj.set(src, [dst]);
  }

  const queue: string[] = [rootId];
  const parent = new Map<string, string | null>([[rootId, null]]);

  while (queue.length > 0) {
    const curr = queue.shift()!;
    if (curr === targetId) break;
    for (const next of adj.get(curr) ?? []) {
      if (!parent.has(next)) {
        parent.set(next, curr);
        queue.push(next);
      }
    }
  }

  const chain = new Set<string>();
  let cur: string | null | undefined = targetId;
  while (cur) {
    chain.add(cur);
    cur = parent.get(cur);
  }
  return chain;
}

export function HeroClosureGraph({ closure }: HeroClosureGraphProps) {
  const nodeMap = useMemo(() => {
    const map = new Map<string, NodeOut>();
    for (const n of closure.nodes) map.set(n.id, n);
    return map;
  }, [closure.nodes]);

  const defaultSelectedId = useMemo(() => {
    const target = closure.nodes.find((n) => n.pname === 'glibc') ?? closure.nodes[0];
    return target?.id ?? '';
  }, [closure.nodes]);

  const [selectedId, setSelectedId] = useState<string>(defaultSelectedId);

  const layerCount = Math.max(closure.layers.length, 1);

  // Desktop SVG layout: 600 x 380, root at top (layer 0), leaves at bottom
  const layout = useMemo(() => {
    const W = 600;
    const H = 372;
    const padX = 36;
    const padY = 28;
    const usableW = W - padX * 2;
    const usableH = H - padY * 2;

    const coords = new Map<string, { x: number; y: number; layer: number; idx: number }>();

    closure.layers.forEach((layerIds, layerIdx) => {
      const y =
        layerCount === 1
          ? H / 2
          : padY + (layerIdx / (layerCount - 1)) * usableH;
      const count = layerIds.length;
      layerIds.forEach((id, idx) => {
        const x =
          count === 1
            ? W / 2
            : padX + (idx / (count - 1)) * usableW;
        coords.set(id, { x, y, layer: layerIdx, idx });
      });
    });

    // Order for arrow-key navigation
    const orderedIds = closure.layers.flat();
    return { W, H, coords, orderedIds };
  }, [closure.layers, layerCount]);

  const activeChain = useMemo(
    () => (selectedId ? computeWhyChain(closure, selectedId) : new Set<string>()),
    [closure, selectedId],
  );

  const activeEdges = useMemo(() => {
    const set = new Set<string>();
    for (const [src, dst] of closure.edges) {
      if (activeChain.has(src) && activeChain.has(dst)) {
        const srcNode = nodeMap.get(src);
        const dstNode = nodeMap.get(dst);
        if (srcNode && dstNode && dstNode.depth >= srcNode.depth) {
          set.add(`${src}->${dst}`);
        }
      }
    }
    return set;
  }, [activeChain, closure.edges, nodeMap]);

  const selectedNode = nodeMap.get(selectedId) ?? closure.nodes[0];

  const handleKeyDown = (e: React.KeyboardEvent, currentId: string) => {
    const idx = layout.orderedIds.indexOf(currentId);
    if (idx === -1) return;
    if (e.key === 'ArrowRight' || e.key === 'ArrowDown') {
      e.preventDefault();
      const nextId = layout.orderedIds[(idx + 1) % layout.orderedIds.length];
      if (nextId) {
        setSelectedId(nextId);
        document.getElementById(`hero-node-${nextId}`)?.focus();
      }
    } else if (e.key === 'ArrowLeft' || e.key === 'ArrowUp') {
      e.preventDefault();
      const prevId =
        layout.orderedIds[(idx - 1 + layout.orderedIds.length) % layout.orderedIds.length];
      if (prevId) {
        setSelectedId(prevId);
        document.getElementById(`hero-node-${prevId}`)?.focus();
      }
    }
  };

  return (
    <figure className="space-y-2.5">
      <div className="relative rounded-[14px] border border-border bg-surface p-3 sm:p-4 overflow-hidden">
        <svg
          viewBox={`0 0 ${layout.W} ${layout.H}`}
          role="img"
          aria-label="Interactive dependency graph for sample:python with 19 packages across 7 layers"
          className="w-full h-auto block select-none"
        >
          {/* Edges */}
          <g aria-hidden="true">
            {closure.edges.map(([src, dst]) => {
              const p1 = layout.coords.get(src);
              const p2 = layout.coords.get(dst);
              if (!p1 || !p2) return null;
              const isHighlighted = activeEdges.has(`${src}->${dst}`);
              const midY = (p1.y + p2.y) / 2;
              const delayMs = Math.max(0, (layerCount - 1 - p2.layer) * 140);
              return (
                <path
                  key={`${src}-${dst}`}
                  d={`M ${p1.x} ${p1.y} C ${p1.x} ${midY}, ${p2.x} ${midY}, ${p2.x} ${p2.y}`}
                  fill="none"
                  pathLength={1}
                  stroke={isHighlighted ? 'var(--brand)' : 'var(--border-strong)'}
                  strokeOpacity={isHighlighted ? 0.95 : 0.25}
                  strokeWidth={isHighlighted ? 2.4 : 1}
                  className="hero-graph-edge transition-[stroke,stroke-opacity,stroke-width] duration-150"
                  style={{
                    animationDelay: `${delayMs}ms`,
                  }}
                />
              );
            })}
          </g>

          {/* Nodes */}
          <g>
            {closure.nodes.map((node) => {
              const pos = layout.coords.get(node.id);
              if (!pos) return null;
              const isSelected = node.id === selectedId;
              const inChain = activeChain.has(node.id);
              const r = Math.max(5.5, Math.min(13, 5 + Math.sqrt(node.size / (1024 * 1024)) * 0.95));
              const delayMs = Math.max(0, (layerCount - 1 - pos.layer) * 150);

              return (
                <g
                  key={node.id}
                  id={`hero-node-${node.id}`}
                  role="button"
                  tabIndex={isSelected ? 0 : -1}
                  aria-label={`${node.pname} ${node.version}, ${formatBytes(node.size)}`}
                  aria-pressed={isSelected}
                  onMouseEnter={() => setSelectedId(node.id)}
                  onFocus={() => setSelectedId(node.id)}
                  onClick={() => setSelectedId(node.id)}
                  onKeyDown={(e) => handleKeyDown(e, node.id)}
                  className="hero-graph-node cursor-pointer outline-none"
                  style={{
                    transformOrigin: `${pos.x}px ${pos.y}px`,
                    animationDelay: `${delayMs}ms`,
                  }}
                >
                  {/* Generous invisible hit area */}
                  <circle cx={pos.x} cy={pos.y} r={18} fill="transparent" />
                  <circle
                    cx={pos.x}
                    cy={pos.y}
                    r={isSelected ? r + 2.5 : r}
                    fill={
                      isSelected
                        ? 'var(--brand-fill)'
                        : inChain
                          ? 'var(--brand)'
                          : 'var(--raised)'
                    }
                    stroke={
                      isSelected || inChain ? 'var(--brand)' : 'var(--border-strong)'
                    }
                    strokeWidth={isSelected ? 2.5 : inChain ? 2 : 1.25}
                    className="transition-[fill,stroke,r] duration-150"
                  />
                  {/* Show label for root, selected, or chain nodes on desktop; chain only on small screens */}
                  {(inChain || node.depth === 0) && (
                    <text
                      x={pos.x}
                      y={pos.layer === 0 ? pos.y - r - 6 : pos.y + r + 13}
                      textAnchor="middle"
                      fill={isSelected ? 'var(--text)' : 'var(--muted)'}
                      fontSize={isSelected ? 11.5 : 10}
                      fontWeight={isSelected ? 700 : 500}
                      paintOrder="stroke"
                      stroke="var(--surface)"
                      strokeWidth={4}
                      strokeLinejoin="round"
                      className="font-mono pointer-events-none"
                    >
                      {node.pname}
                    </text>
                  )}
                </g>
              );
            })}
          </g>
        </svg>

        {/* Compact inspector card for active node */}
        {selectedNode && (
          <div className="mt-3 flex flex-wrap items-center justify-between gap-3 rounded-[10px] border border-border bg-bg px-3.5 py-2.5 text-xs">
            <div className="min-w-0">
              <div className="font-mono font-semibold text-text truncate">
                {selectedNode.pname}
                <span className="text-muted font-normal">-{selectedNode.version}</span>
              </div>
              <div className="text-muted mt-0.5 tabular-nums">
                Layer {selectedNode.depth} · {activeChain.size} step
                {activeChain.size === 1 ? '' : 's'} from root
              </div>
            </div>
            <div className="flex items-center gap-4 tabular-nums shrink-0">
              <div>
                <div className="text-[11px] text-muted">Package</div>
                <div className="font-mono font-semibold text-text">
                  {formatBytes(selectedNode.size)}
                </div>
              </div>
              <div>
                <div className="text-[11px] text-muted">Closure</div>
                <div className="font-mono font-semibold text-brand">
                  {formatBytes(selectedNode.closure_size)}
                </div>
              </div>
            </div>
          </div>
        )}

        {/* Visually hidden accessible table equivalent */}
        <table className="sr-only">
          <caption>Packages in sample:python closure</caption>
          <thead>
            <tr>
              <th scope="col">Package</th>
              <th scope="col">Version</th>
              <th scope="col">Layer</th>
              <th scope="col">Size</th>
              <th scope="col">Closure size</th>
            </tr>
          </thead>
          <tbody>
            {closure.nodes.map((node) => (
              <tr key={node.id}>
                <td>{node.pname}</td>
                <td>{node.version}</td>
                <td>{node.depth}</td>
                <td>{formatBytes(node.size)}</td>
                <td>{formatBytes(node.closure_size)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <figcaption className="text-xs text-muted text-center sm:text-start">
        sample:python, a built-in example. Its sizes are illustrative. Hover, focus or tap
        any node to trace why it is included.
      </figcaption>
    </figure>
  );
}
