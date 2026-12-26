import React from 'react';
import Link from 'next/link';
import type { Metadata } from 'next';
import { ExternalLink } from 'lucide-react';
import { siteConfig } from '@/content/site';

export const metadata: Metadata = {
  title: 'About',
  description: 'Why Nix Studio exists, who it is for, and where to find its source code.',
  alternates: { canonical: '/about' },
};

export default function AboutPage() {
  return (
    <div className="mx-auto max-w-[740px] px-4 sm:px-6 py-12 space-y-8">
      <header className="space-y-2 border-b border-border pb-6">
        <h1 className="font-display text-3xl sm:text-4xl font-bold tracking-tight text-text">
          About Nix Studio
        </h1>
        <p className="text-base text-muted">{siteConfig.description}</p>
      </header>

      <section className="space-y-3 text-base text-text/90 leading-relaxed">
        <h2 className="font-display text-xl font-bold text-text">Why it exists</h2>
        <p>
          Nix is powerful because it tracks every input, hash and runtime dependency.
          For newcomers and seasoned operators alike, those details are often hidden
          inside opaque store paths and sprawling build logs.
        </p>
        <p>
          Nix Studio brings those mechanics into the open: executable notebooks for trying
          expressions, a layered closure graph for answering why a package is present, a
          derivation and closure diff tool for spotting what triggered a rebuild, and persistent
          Nix sandbox terminals for signed-in accounts.
        </p>
      </section>

      <section className="space-y-3 text-base text-text/90 leading-relaxed">
        <h2 className="font-display text-xl font-bold text-text">Who it is for</h2>
        <p>
          Learners exploring Nix, NixOS and flakes for the first time, teams teaching Nix
          internally, and engineers inspecting closures or derivation diffs without
          memorising every command-line flag.
        </p>
      </section>

      <section className="space-y-3 text-base text-text/90 leading-relaxed">
        <h2 className="font-display text-xl font-bold text-text">Source and licence</h2>
        <p>
          Nix Studio is created by {siteConfig.author} and released under the{' '}
          <a
            href={siteConfig.licenceUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="text-link hover:underline"
          >
            {siteConfig.licence} licence
          </a>
          .
        </p>
        <p>
          <a
            href={siteConfig.repoUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-1.5 text-link hover:underline font-medium"
          >
            View the repository on GitHub
            <ExternalLink className="h-3.5 w-3.5" />
          </a>
        </p>
        <p className="text-sm text-muted pt-2">{siteConfig.disclaimer}</p>
        <p className="text-sm text-muted">
          Read more about how the pieces fit together on the{' '}
          <Link href="/architecture" className="text-link hover:underline">
            Architecture
          </Link>{' '}
          page.
        </p>
      </section>
    </div>
  );
}
