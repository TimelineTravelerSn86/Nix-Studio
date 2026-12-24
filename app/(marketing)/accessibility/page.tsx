import React from 'react';
import type { Metadata } from 'next';
import { ExternalLink } from 'lucide-react';
import { siteConfig } from '@/content/site';

export const metadata: Metadata = {
  title: 'Accessibility',
  description: 'Accessibility target, testing notes and how to report barriers in Nix Studio.',
  alternates: { canonical: '/accessibility' },
};

export default function AccessibilityPage() {
  return (
    <div className="mx-auto max-w-[740px] px-4 sm:px-6 py-12 space-y-8">
      <header className="space-y-2 border-b border-border pb-6">
        <h1 className="font-display text-3xl sm:text-4xl font-bold tracking-tight text-text">
          Accessibility
        </h1>
        <p className="text-base text-muted">
          Target standard: WCAG 2.2 Level AA across both light and dark themes.
        </p>
      </header>

      <section className="space-y-3 text-sm text-text/90 leading-relaxed">
        <h2 className="font-display text-xl font-bold text-text">What is supported</h2>
        <ul className="list-disc ps-5 space-y-2">
          <li>Full keyboard navigation with visible 2 px focus indicators and a skip link.</li>
          <li>Semantic landmarks, ordered headings and labelled form controls.</li>
          <li>Polite live-region announcements for run start/finish and save errors.</li>
          <li>Code editors exit cleanly on Esc so keyboard focus is never trapped.</li>
          <li>Closure graphs include accessible table equivalents.</li>
          <li>Respects prefers-reduced-motion and high-contrast/forced-colour settings.</li>
        </ul>
      </section>

      <section className="space-y-3 text-sm text-text/90 leading-relaxed">
        <h2 className="font-display text-xl font-bold text-text">Known gaps</h2>
        <p>
          Complex interactive dependency graphs in React Flow are easiest to inspect with
          a mouse or touch screen; the adjacent sortable Table view provides full keyboard
          access to the same data.
        </p>
      </section>

      <section className="space-y-3 text-sm text-text/90 leading-relaxed">
        <h2 className="font-display text-xl font-bold text-text">Report an issue</h2>
        <p>
          If you encounter an accessibility barrier, please file an issue on GitHub with
          the page URL and assistive technology used.
        </p>
        <p>
          <a
            href={siteConfig.issuesUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-1.5 text-link hover:underline font-medium"
          >
            Report an accessibility issue on GitHub
            <ExternalLink className="h-3.5 w-3.5" />
          </a>
        </p>
      </section>
    </div>
  );
}
