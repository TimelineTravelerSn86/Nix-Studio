'use client';

import React, { useMemo } from 'react';
import { hierarchy, treemap } from 'd3-hierarchy';
import type { WeightsOut } from '@/lib/api/types';
import { formatBytes } from '@/lib/format/format';

const CHART_PALETTE = [
  'var(--link)',
  'var(--teal)',
  'var(--violet)',
  'var(--success)',
  'var(--warning)',
  'var(--muted)',
];

interface LeafDatum {
  name: string;
  size: number;
  percent: number;
  key: string;
}

export function WeightsTreemap({
  weights,
  onSelect,
}: {
  weights: WeightsOut;
  onSelect?: (key: string) => void;
}) {
  const width = 800;
  const height = 380;

  const leaves = useMemo(() => {
    const items: LeafDatum[] = weights.items.map((i) => ({
      name: i.name,
      size: Math.max(1, i.size),
      percent: i.percent,
      key: i.key,
    }));
    if (weights.other && weights.other.size > 0) {
      items.push({
        name: weights.other.name,
        size: weights.other.size,
        percent: weights.other.percent,
        key: 'other',
      });
    }

    const root = hierarchy<{ children?: LeafDatum[]; size?: number }>({ children: items }).sum(
      (d) => ('size' in d && d.size ? d.size : 0),
    );

    const layout = treemap<{ children?: LeafDatum[]; size?: number }>()
      .size([width, height])
      .padding(3)
      .round(true);

    const laid = layout(root);
    return laid.leaves().map((leaf, idx) => ({
      data: leaf.data as unknown as LeafDatum,
      x0: leaf.x0,
      y0: leaf.y0,
      x1: leaf.x1,
      y1: leaf.y1,
      color: CHART_PALETTE[idx % CHART_PALETTE.length]!,
    }));
  }, [weights]);

  return (
    <div className="space-y-3">
      <div className="rounded-[10px] border border-border bg-bg p-2 overflow-hidden">
        <svg
          viewBox={`0 0 ${width} ${height}`}
          className="w-full h-auto block"
          role="img"
          aria-label="Closure size treemap"
        >
          {leaves.map((leaf) => {
            const w = Math.max(0, leaf.x1 - leaf.x0);
            const h = Math.max(0, leaf.y1 - leaf.y0);
            const showLabel = w > 72 && h > 34;
            const showSub = w > 72 && h > 52;
            const clickable = onSelect && leaf.data.key !== 'other';
            return (
              <g
                key={leaf.data.key}
                transform={`translate(${leaf.x0},${leaf.y0})`}
                onClick={() => clickable && onSelect(leaf.data.key)}
                className={clickable ? 'cursor-pointer' : undefined}
              >
                <rect
                  width={w}
                  height={h}
                  rx={4}
                  fill={leaf.color}
                  fillOpacity={0.22}
                  stroke={leaf.color}
                  strokeWidth={1.25}
                >
                  <title>
                    {leaf.data.name}: {formatBytes(leaf.data.size)} ({leaf.data.percent.toFixed(1)}%)
                  </title>
                </rect>
                {showLabel && (
                  <text
                    x={8}
                    y={20}
                    fill="var(--text)"
                    fontSize={12}
                    fontWeight={600}
                    fontFamily="var(--font-mono)"
                  >
                    {leaf.data.name.slice(0, Math.max(4, Math.floor((w - 16) / 7.5)))}
                  </text>
                )}
                {showSub && (
                  <text
                    x={8}
                    y={38}
                    fill="var(--muted)"
                    fontSize={11}
                    fontFamily="var(--font-sans)"
                  >
                    {formatBytes(leaf.data.size)} · {leaf.data.percent.toFixed(1)}%
                  </text>
                )}
              </g>
            );
          })}
        </svg>
      </div>
    </div>
  );
}
