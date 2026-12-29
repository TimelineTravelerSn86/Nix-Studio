'use client';

import React from 'react';

const CAPABILITIES = [
  'Closure why-chains',
  'Derivation diffs',
  'nixpkgs pinning',
  'Persistent sandboxes',
  'Shared definitions',
  'JSON & Mermaid export',
  'Scoped API tokens',
  'OpenAPI 3.1 contract',
  '.ipynb & .nix export',
  'Real-time SSE output',
  '13 curated examples',
  'Arche modular kernel',
];

/**
 * Feathered infinite horizontal marquee highlighting real Nix Studio capabilities.
 * Pauses on hover and collapses gracefully under prefers-reduced-motion.
 */
export function CapabilityMarquee() {
  return (
    <div className="border-t border-border/80 pt-7 mt-12">
      <div className="flex items-center gap-4">
        <span className="hidden sm:inline-block shrink-0 text-[11px] font-medium text-muted tracking-wide uppercase">
          Built in
        </span>
        <div className="nix-marquee-mask min-w-0 flex-1 overflow-hidden">
          <div className="nix-marquee-track items-center">
            {[0, 1].map((dup) => (
              <ul
                key={dup}
                aria-hidden={dup === 1 ? true : undefined}
                className="flex shrink-0 items-center gap-7 pr-7"
              >
                {CAPABILITIES.map((item) => (
                  <li
                    key={`${dup}-${item}`}
                    className="inline-flex items-center gap-7 whitespace-nowrap font-mono text-xs text-muted"
                  >
                    <span>{item}</span>
                    <span className="h-1 w-1 rounded-full bg-border-strong" aria-hidden="true" />
                  </li>
                ))}
              </ul>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}
