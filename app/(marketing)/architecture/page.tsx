import React from 'react';
import type { Metadata } from 'next';
import { ARCHE_PRINCIPLES } from '@/content/public';
import { siteConfig } from '@/content/site';
import { ArcheRings } from '@/components/marketing/ArcheRings';

export const metadata: Metadata = {
  title: 'Architecture',
  description: 'How Nix Studio is built on Arche and its seven engineering principles.',
  alternates: { canonical: '/architecture' },
};

export default function ArchitecturePage() {
  return (
    <div className="mx-auto max-w-[980px] px-4 sm:px-6 py-12 space-y-12">
      <div className="grid grid-cols-1 md:grid-cols-2 gap-10 items-center">
        <div className="space-y-4">
          <div className="font-greek italic text-5xl text-brand leading-none" lang="grc">
            {siteConfig.archeGreek}
          </div>
          <h1 className="font-display text-3xl sm:text-4xl font-bold tracking-tight text-text">
            Architecture
          </h1>
          <p className="text-base text-muted leading-relaxed">
            Nix Studio is built on {siteConfig.archeName}, a small modular kernel designed
            so optional capabilities plug in cleanly and missing tools degrade honestly
            rather than bringing down the workbench.
          </p>
        </div>
        <ArcheRings />
      </div>

      <section className="space-y-4 border-t border-border pt-10">
        <h2 className="font-display text-2xl font-bold text-text">
          The seven principles
        </h2>
        <div className="rounded-[12px] border border-border bg-surface divide-y divide-border">
          {ARCHE_PRINCIPLES.map((p) => (
            <div key={p.code} className="grid grid-cols-1 sm:grid-cols-[72px_1fr] gap-2 p-5">
              <div className="font-mono text-sm font-semibold text-brand">{p.code}</div>
              <div className="space-y-1">
                <h3 className="font-display text-base font-bold text-text">{p.title}</h3>
                <p className="text-sm text-muted leading-relaxed">{p.description}</p>
              </div>
            </div>
          ))}
        </div>
      </section>
    </div>
  );
}
