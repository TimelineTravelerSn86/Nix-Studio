import React from 'react';
import type { Metadata } from 'next';
import { ExternalLink } from 'lucide-react';
import { siteConfig } from '@/content/site';

export const metadata: Metadata = {
  title: 'Security',
  description: 'How to report security vulnerabilities in Nix Studio.',
  alternates: { canonical: '/security' },
};

export default function SecurityPage() {
  return (
    <div className="mx-auto max-w-[740px] px-4 sm:px-6 py-12 space-y-8">
      <header className="space-y-2 border-b border-border pb-6">
        <h1 className="font-display text-3xl sm:text-4xl font-bold tracking-tight text-text">
          Security
        </h1>
        <p className="text-base text-muted">
          Responsible disclosure and built-in security practices.
        </p>
      </header>

      <section className="space-y-3 text-sm text-text/90 leading-relaxed">
        <h2 className="font-display text-xl font-bold text-text">Reporting a vulnerability</h2>
        <p>
          If you discover a security issue in Nix Studio, please report it privately
          through GitHub Security Advisories instead of opening a public issue.
        </p>
        <p>
          <a
            href={siteConfig.securityUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-1.5 text-link hover:underline font-medium"
          >
            Open a private security advisory
            <ExternalLink className="h-3.5 w-3.5" />
          </a>
        </p>
      </section>

      <section className="space-y-3 text-sm text-text/90 leading-relaxed">
        <h2 className="font-display text-xl font-bold text-text">Client-side protections</h2>
        <ul className="list-disc ps-5 space-y-2">
          <li>Content Security Policy and strict response headers set by middleware.</li>
          <li>Untrusted notebook Markdown is rendered with raw HTML disabled and strict link protocol checks.</li>
          <li>API tokens are shown once upon creation and never stored in browser storage, URLs or logs.</li>
          <li>No third-party analytics or external tracking scripts.</li>
        </ul>
      </section>
    </div>
  );
}
