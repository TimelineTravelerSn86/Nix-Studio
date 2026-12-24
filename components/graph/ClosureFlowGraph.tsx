'use client';

import React, { useMemo } from 'react';
import {
  ReactFlow,
  Background,
  Controls,
  Handle,
  Position,
  type NodeProps,
  type Node,
  type Edge,
} from '@xyflow/react';
import '@xyflow/react/dist/style.css';
import type { ClosureOut, NodeOut } from '@/lib/api/types';
import { formatBytes } from '@/lib/format/format';
import { LIMITS } from '@/content/site';

interface ClosureNodeData extends Record<string, unknown> {
  node: NodeOut;
  maxSqrt: number;
  selected: boolean;
  onWhy: boolean;
  dimmed: boolean;
}

function ClosureNodeCard({ data }: NodeProps<Node<ClosureNodeData>>) {
  const { node, maxSqrt, selected, onWhy, dimmed } = data;
  const barRatio = maxSqrt > 0 ? Math.max(0.04, Math.sqrt(node.size) / maxSqrt) : 0.05;

  return (
    <div
      className={`rounded-[8px] border px-2.5 py-1.5 text-start transition-opacity ${
        selected
          ? 'border-brand bg-raised ring-2 ring-brand/40'
          : onWhy
            ? 'border-brand bg-surface'
            : 'border-border bg-surface hover:border-border-strong'
      } ${dimmed ? 'opacity-30' : 'opacity-100'}`}
      style={{ minWidth: 132, maxWidth: 210 }}
    >
      <Handle type="target" position={Position.Top} className="!bg-link !w-1.5 !h-1.5 !border-0" />
      <div className="font-mono text-xs font-semibold text-text truncate">{node.pname}</div>
      <div className="flex items-center justify-between gap-2 text-[11px] text-muted tabular-nums">
        <span className="truncate">{node.version || '—'}</span>
        <span className="shrink-0">{formatBytes(node.size)}</span>
      </div>
      <div className="mt-1 h-1 w-full rounded-full bg-raised overflow-hidden">
        <div
          className="h-full rounded-full"
          style={{
            width: `${Math.round(barRatio * 100)}%`,
            backgroundColor: onWhy || selected ? 'var(--brand)' : 'var(--link)',
          }}
        />
      </div>
      <Handle type="source" position={Position.Bottom} className="!bg-link !w-1.5 !h-1.5 !border-0" />
    </div>
  );
}

const nodeTypes = { closureNode: ClosureNodeCard };

export function ClosureFlowGraph({
  closure,
  selectedId,
  whyIds,
  onSelectNode,
}: {
  closure: ClosureOut;
  selectedId: string | null;
  whyIds: Set<string>;
  onSelectNode: (id: string) => void;
}) {
  const byId = useMemo(
    () => new Map<string, NodeOut>(closure.nodes.map((n) => [n.id, n])),
    [closure.nodes],
  );

  const maxSqrt = useMemo(
    () => Math.max(...closure.nodes.map((n) => Math.sqrt(Math.max(1, n.size))), 1),
    [closure.nodes],
  );

  const hasSelection = Boolean(selectedId && whyIds.size > 0);
  const hiddenCount = Math.max(0, closure.nodes.length - LIMITS.maxGraphNodes);

  const { nodes, edges } = useMemo(() => {
    const shownIds = new Set<string>();
    const flowNodes: Node<ClosureNodeData>[] = [];
    const ROW_GAP = 104;
    const COL_GAP = 192;

    closure.layers.forEach((layer, rowIdx) => {
      const visibleLayer = layer.slice(0, Math.max(0, LIMITS.maxGraphNodes - shownIds.size));
      const rowWidth = (visibleLayer.length - 1) * COL_GAP;
      visibleLayer.forEach((id, colIdx) => {
        const node = byId.get(id);
        if (!node) return;
        shownIds.add(id);
        const onWhy = whyIds.has(id);
        flowNodes.push({
          id,
          type: 'closureNode',
          position: { x: colIdx * COL_GAP - rowWidth / 2, y: rowIdx * ROW_GAP },
          data: {
            node,
            maxSqrt,
            selected: selectedId === id,
            onWhy,
            dimmed: hasSelection && !onWhy,
          },
        });
      });
    });

    const flowEdges: Edge[] = closure.edges
      .filter(([from, to]) => shownIds.has(from) && shownIds.has(to))
      .map(([from, to], idx) => {
        const onWhyEdge = whyIds.has(from) && whyIds.has(to);
        return {
          id: `e-${idx}-${from}-${to}`,
          source: from,
          target: to,
          animated: false,
          style: {
            stroke: onWhyEdge ? 'var(--brand)' : 'var(--link)',
            strokeWidth: onWhyEdge ? 2.8 : 1.35,
            opacity: hasSelection ? (onWhyEdge ? 1 : 0.16) : 0.6,
          },
        };
      });

    return { nodes: flowNodes, edges: flowEdges };
  }, [byId, closure.edges, closure.layers, hasSelection, maxSqrt, selectedId, whyIds]);

  return (
    <div className="relative h-[520px] w-full rounded-[10px] border border-border bg-bg overflow-hidden">
      {hiddenCount > 0 && (
        <div className="absolute top-3 start-3 z-10 rounded-[6px] border border-warning/50 bg-raised px-3 py-1.5 text-xs text-warning">
          {hiddenCount} nodes hidden for performance. Use the Table view to inspect all packages.
        </div>
      )}
      <ReactFlow
        nodes={nodes}
        edges={edges}
        nodeTypes={nodeTypes}
        fitView
        fitViewOptions={{ padding: 0.22 }}
        onNodeClick={(_, node) => onSelectNode(node.id)}
        minZoom={0.25}
        maxZoom={1.8}
        nodesDraggable={false}
        nodesConnectable={false}
      >
        <Background color="var(--border)" gap={24} size={1} />
        <Controls showInteractive={false} />
      </ReactFlow>
    </div>
  );
}
