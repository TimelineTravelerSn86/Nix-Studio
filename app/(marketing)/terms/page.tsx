import React from 'react';
import type { Metadata } from 'next';
import { StatusChip } from '@/components/ui/Primitives';
import { siteConfig } from '@/content/site';

export const metadata: Metadata = {
  title: 'Terms of use',
  description: 'Acceptable use terms for running Nix Studio.',
  alternates: { canonical: '/terms' },
};

export default function TermsPage() {
  return (
    <div className="mx-auto max-w-[740px] px-4 sm:px-6 py-12 space-y-8">
      <header className="space-y-3 border-b border-border pb-6">
        <StatusChip tone="warning">
          Draft: to be reviewed by the operator before public launch
        </StatusChip>
        <h1 className="font-display text-3xl sm:text-4xl font-bold tracking-tight text-text">
          Terms of use
        </h1>
      </header>

      <section className="space-y-3 text-sm text-text/90 leading-relaxed">
        <h2 className="font-display text-xl font-bold text-text">Acceptable use</h2>
        <p>
          Nix Studio provides a learning environment that may evaluate user-supplied Nix
          or Bash expressions on the server. Do not attempt to bypass sandbox controls,
          exhaust server CPU/memory/storage limits, interfere with other users or submit
          unlawful content.
        </p>
      </section>

      <section className="space-y-3 text-sm text-text/90 leading-relaxed">
        <h2 className="font-display text-xl font-bold text-text">Demo accounts</h2>
        <p>
          Demo accounts are temporary sandboxes provided without uptime or durability
          guarantees. Do not store irreplaceable work in a demo workspace.
        </p>
      </section>

      <section className="space-y-3 text-sm text-text/90 leading-relaxed">
        <h2 className="font-display text-xl font-bold text-text">No warranty</h2>
        <p>
          This software is provided as-is under the {siteConfig.licence} licence without
          warranty of any kind. {siteConfig.disclaimer}
        </p>
      </section>
    </div>
  );
}
