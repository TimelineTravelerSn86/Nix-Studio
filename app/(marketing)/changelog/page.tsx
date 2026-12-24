import React from 'react';
import type { Metadata } from 'next';
import { CHANGELOG_MILESTONES } from '@/content/public';

export const metadata: Metadata = {
  title: 'Changelog',
  description: 'Key engineering milestones delivered in Nix Studio, newest first.',
  alternates: { canonical: '/changelog' },
};

export default function ChangelogPage() {
  return (
    <div className="mx-auto max-w-[740px] px-4 sm:px-6 py-12 space-y-8">
      <header className="space-y-2 border-b border-border pb-6">
        <h1 className="font-display text-3xl sm:text-4xl font-bold tracking-tight text-text">
          Changelog
        </h1>
        <p className="text-base text-muted">
          Project milestones from newest to oldest.
        </p>
      </header>

      <ol className="space-y-6 border-s border-border ps-6">
        {CHANGELOG_MILESTONES.map((item) => (
          <li key={item.title} className="relative space-y-1">
            <span
              aria-hidden="true"
              className="absolute -start-[29px] top-1.5 h-2.5 w-2.5 rounded-full bg-brand ring-4 ring-bg"
            />
            <h2 className="font-display text-lg font-bold text-text">{item.title}</h2>
            <p className="text-sm text-muted leading-relaxed">{item.detail}</p>
          </li>
        ))}
      </ol>
    </div>
  );
}
