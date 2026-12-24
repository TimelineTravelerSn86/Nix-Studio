import React from 'react';

const RINGS = [
  { r: 168, label: 'Hosts and API', color: 'var(--border-strong)', textColor: 'var(--muted)' },
  { r: 136, label: 'Nix Studio', color: 'var(--brand)', textColor: 'var(--brand)' },
  { r: 104, label: 'Platform', color: 'var(--link)', textColor: 'var(--link)' },
  { r: 72, label: 'Engine', color: 'var(--teal)', textColor: 'var(--teal)' },
  { r: 42, label: 'Kernel', color: 'var(--violet)', textColor: 'var(--violet)' },
];

export function ArcheRings({ compact = false }: { compact?: boolean }) {
  return (
    <figure className={compact ? 'mx-auto max-w-[300px]' : 'mx-auto max-w-[380px]'}>
      <svg
        viewBox="0 0 380 380"
        role="img"
        aria-label="Five concentric rings of Arche: Kernel, Engine, Platform, Nix Studio, and Hosts and API"
        className="w-full h-auto block"
      >
        {RINGS.map((ring) => (
          <g key={ring.label}>
            <circle
              cx={190}
              cy={190}
              r={ring.r}
              fill="none"
              stroke={ring.color}
              strokeWidth={ring.label === 'Nix Studio' ? 2 : 1.25}
              strokeOpacity={ring.label === 'Nix Studio' ? 0.9 : 0.65}
            />
            <text
              x={190}
              y={190 - ring.r + 16}
              textAnchor="middle"
              fill={ring.textColor}
              fontSize={11}
              fontWeight={600}
              className="font-sans"
            >
              {ring.label}
            </text>
          </g>
        ))}
        <text
          x={190}
          y={197}
          textAnchor="middle"
          fill="var(--text)"
          fontSize={20}
          fontStyle="italic"
          className="font-greek"
        >
          ἀρχή
        </text>
      </svg>
    </figure>
  );
}
