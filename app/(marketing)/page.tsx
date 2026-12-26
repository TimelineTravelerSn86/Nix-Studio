import React from 'react';
import Link from 'next/link';
import { redirect } from 'next/navigation';
import type { Metadata } from 'next';
import { ArrowRight, ExternalLink, AlertTriangle } from 'lucide-react';
import { siteConfig } from '@/content/site';
import { LANDING_FAQS } from '@/content/public';
import { getServerEnv } from '@/lib/env';
import type { ClosureOut, DerivationDiffResult } from '@/lib/api/types';
import { HeroClosureGraph } from '@/components/graph/HeroClosureGraph';
import { ArcheRings } from '@/components/marketing/ArcheRings';
import { MiniGraph } from '@/components/brand/MiniGraph';
import {
  DiffExcerpt,
  FaqAccordion,
  NotebookCellExcerpt,
  TerminalExcerpt,
  WhyChainExcerpt,
} from '@/components/marketing/LandingExcerpts';
import { Button, CopyButton, StatusChip } from '@/components/ui/Primitives';

export const dynamic = 'force-dynamic';

export const metadata: Metadata = {
  title: { absolute: `${siteConfig.name} — Same result every time, and see why.` },
  description:
    'Same result every time, and see why. A Nix workbench for developers and learners: run real Nix in isolated sandboxes, inspect closures, and compare builds.',
  alternates: { canonical: '/' },
  openGraph: {
    title: `${siteConfig.name} — Same result every time, and see why.`,
    description: 'Same result every time, and see why.',
    type: 'website',
  },
};

const CURL_SNIPPET = `curl -H "Authorization: Bearer $NIXSTUDIO_TOKEN" \\
  https://your-host.example/api/notebooks`;

async function fetchPublicPreviews(): Promise<{
  backendConfigured: boolean;
  closure: ClosureOut | null;
  diff: DerivationDiffResult | null;
}> {
  const { BACKEND_URL } = getServerEnv();
  if (!BACKEND_URL) {
    return { backendConfigured: false, closure: null, diff: null };
  }
  const base = BACKEND_URL.replace(/\/+$/, '');
  const [closureRes, diffRes] = await Promise.allSettled([
    fetch(`${base}/api/closures`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ path: 'sample:python', edges: 'reduced' }),
      cache: 'no-store',
    }).then(async (r) => (r.ok ? ((await r.json()) as ClosureOut) : null)),
    fetch(`${base}/api/diff/derivations`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        a: { path: 'sample:hello' },
        b: { path: 'sample:hello-patched' },
        recursive: true,
      }),
      cache: 'no-store',
    }).then(async (r) => (r.ok ? ((await r.json()) as DerivationDiffResult) : null)),
  ]);

  return {
    backendConfigured: true,
    closure: closureRes.status === 'fulfilled' ? closureRes.value : null,
    diff: diffRes.status === 'fulfilled' ? diffRes.value : null,
  };
}

export default async function LandingPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const params = await searchParams;
  if (typeof params.auth_error === 'string' && params.auth_error) {
    redirect(`/sign-in?auth_error=${encodeURIComponent(params.auth_error)}`);
  }

  const { backendConfigured, closure, diff } = await fetchPublicPreviews();

  const jsonLd = {
    '@context': 'https://schema.org',
    '@type': 'SoftwareSourceCode',
    name: siteConfig.name,
    description: 'Same result every time, and see why.',
    codeRepository: siteConfig.repoUrl,
    license: 'https://opensource.org/licenses/MIT',
    author: {
      '@type': 'Person',
      name: siteConfig.author,
    },
  };

  return (
    <>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }}
      />

      {/* 1. Hero */}
      <section className="mx-auto max-w-[1200px] px-4 sm:px-6 pt-12 pb-16 sm:pt-16 sm:pb-24">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-8 items-center">
          <div className="lg:col-span-5 space-y-6">
            <h1 className="font-display text-4xl sm:text-5xl lg:text-[3.5rem] font-bold tracking-tight leading-[1.05] text-text">
              <span className="block">Same result every time,</span>
              <span className="block text-brand">and see why.</span>
            </h1>
            <p className="text-base sm:text-lg text-muted leading-relaxed max-w-[44ch]">
              A Nix workbench for developers and learners. Signed-in Google and GitHub accounts
              run real Nix in their own sandbox, inspect closures, and compare builds.
            </p>
            <div className="flex flex-wrap items-center gap-3">
              <Button asChild variant="primary" size="lg">
                <Link href="/sign-in?demo=1">Start a demo</Link>
              </Button>
              <Button asChild variant="secondary" size="lg">
                <Link href="/sign-in">Sign in</Link>
              </Button>
              <a
                href={siteConfig.repoUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1.5 text-sm font-medium text-link hover:underline px-1 py-2"
              >
                View the source
                <ExternalLink className="h-3.5 w-3.5" />
              </a>
            </div>
            <p className="text-xs text-muted">
              Nothing to install. Demo notebook cells are simulated and erased after one day.
            </p>
          </div>

          <div className="lg:col-span-7">
            {closure ? (
              <HeroClosureGraph closure={closure} />
            ) : (
              <div className="rounded-[14px] border border-border bg-surface p-6 sm:p-8 flex flex-col items-center justify-center text-center gap-4 min-h-[280px]">
                <MiniGraph className="scale-110" />
                <div className="space-y-1.5 max-w-sm">
                  {!backendConfigured && (
                    <StatusChip tone="warning">Back end not configured</StatusChip>
                  )}
                  <p className="text-sm text-muted leading-relaxed">
                    {!backendConfigured
                      ? 'Set BACKEND_URL to load live closure graphs and sample data from the server.'
                      : 'Closure preview is currently unavailable. Sign in to analyse your own build or sample closures.'}
                  </p>
                </div>
              </div>
            )}
          </div>
        </div>
      </section>

      {/* 2. Four questions (alternating text and real-component excerpts) */}
      <section className="mx-auto max-w-[1200px] px-4 sm:px-6 py-16 space-y-20 border-t border-border">
        {/* Question 1 */}
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-8 lg:gap-14 items-center">
          <div className="space-y-4">
            <h2 className="font-display text-2xl sm:text-3xl font-bold tracking-tight text-text">
              How big is this, really?
            </h2>
            <p className="text-base text-muted leading-relaxed max-w-[46ch]">
              Sizes, layers and the shortest reason a package is there. Export to JSON or
              Mermaid when you want to keep a snapshot.
            </p>
            <Link
              href="/docs/closures"
              className="inline-flex items-center gap-1.5 text-sm font-medium text-link hover:underline"
            >
              Read about closures
              <ArrowRight className="h-3.5 w-3.5" />
            </Link>
          </div>
          <WhyChainExcerpt />
        </div>

        {/* Question 2 */}
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-8 lg:gap-14 items-center">
          <div className="order-2 lg:order-1">
            {diff ? (
              <DiffExcerpt diff={diff} />
            ) : (
              <div className="rounded-[12px] border border-border bg-surface p-5 flex items-start gap-3 text-sm text-muted">
                <AlertTriangle className="h-4 w-4 text-warning shrink-0 mt-0.5" />
                <span>
                  {!backendConfigured
                    ? 'Back end not configured. Connect BACKEND_URL to load a derivation diff from the server.'
                    : 'Derivation diff preview is currently unavailable.'}
                </span>
              </div>
            )}
          </div>
          <div className="order-1 lg:order-2 space-y-4">
            <h2 className="font-display text-2xl sm:text-3xl font-bold tracking-tight text-text">
              Why did my build change?
            </h2>
            <p className="text-base text-muted leading-relaxed max-w-[46ch]">
              Which packages changed, which only rebuilt, and what it costs in bytes. Flag
              changes sit at the top instead of hiding beneath store hashes.
            </p>
            <Link
              href="/docs/comparing-builds"
              className="inline-flex items-center gap-1.5 text-sm font-medium text-link hover:underline"
            >
              Read about comparing builds
              <ArrowRight className="h-3.5 w-3.5" />
            </Link>
          </div>
        </div>

        {/* Question 3 */}
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-8 lg:gap-14 items-center">
          <div className="space-y-4">
            <h2 className="font-display text-2xl sm:text-3xl font-bold tracking-tight text-text">
              What should I try next?
            </h2>
            <p className="text-base text-muted leading-relaxed max-w-[46ch]">
              Nix and Bash cells with shared definitions, nixpkgs pinning and 13 curated examples
              you can open straight into your own notebook. Output appears when each cell finishes.
            </p>
            <Link
              href="/examples"
              className="inline-flex items-center gap-1.5 text-sm font-medium text-link hover:underline"
            >
              Browse the 13 examples
              <ArrowRight className="h-3.5 w-3.5" />
            </Link>
          </div>
          <NotebookCellExcerpt />
        </div>

        {/* Question 4 */}
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-8 lg:gap-14 items-center">
          <div className="order-2 lg:order-1">
            <TerminalExcerpt />
          </div>
          <div className="order-1 lg:order-2 space-y-4">
            <h2 className="font-display text-2xl sm:text-3xl font-bold tracking-tight text-text">
              Where do I run real Nix?
            </h2>
            <p className="text-base text-muted leading-relaxed max-w-[46ch]">
              Signed-in Google and GitHub accounts get persistent Nix sandboxes with a terminal,
              file editor and direct build inspection. Sessions survive tab changes and server
              restarts.
            </p>
            <Link
              href="/docs/simulated-terminal"
              className="inline-flex items-center gap-1.5 text-sm font-medium text-link hover:underline"
            >
              Read about workspaces
              <ArrowRight className="h-3.5 w-3.5" />
            </Link>
          </div>
        </div>
      </section>

      {/* 3. What is real and what is simulated */}
      <section className="mx-auto max-w-[1200px] px-4 sm:px-6 py-16 border-t border-border">
        <div className="max-w-[760px] space-y-6">
          <h2 className="font-display text-2xl sm:text-3xl font-bold tracking-tight text-text">
            What is real and what is simulated.
          </h2>
          <p className="text-sm text-muted">
            Nix Studio never pretends a simulation is real output. Every run and sample is
            labelled with where it came from.
          </p>
          <div className="overflow-hidden rounded-[12px] border border-border bg-surface">
            <table className="w-full text-start text-sm">
              <thead>
                <tr className="border-b border-border bg-raised/60">
                  <th
                    scope="col"
                    className="px-4 py-3 text-start font-display font-bold text-text w-1/2"
                  >
                    Real
                  </th>
                  <th
                    scope="col"
                    className="px-4 py-3 text-start font-display font-bold text-text w-1/2"
                  >
                    Simulated
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border align-top">
                <tr>
                  <td className="px-4 py-3.5 text-text">
                    Signed-in Google and GitHub accounts: real Nix terminal, notebook cells, files
                    and builds in your own sandbox.
                  </td>
                  <td className="px-4 py-3.5 text-text">
                    Demo account notebook cells (demo accounts cannot use workspaces).
                  </td>
                </tr>
                <tr>
                  <td className="px-4 py-3.5 text-text">
                    Analysis and diffs of your own builds or data pasted from your machine.
                  </td>
                  <td className="px-4 py-3.5 text-text">
                    The built-in sample closures (illustrative sizes and hashes).
                  </td>
                </tr>
              </tbody>
            </table>
          </div>
        </div>
      </section>

      {/* 4. For scripts and CI */}
      <section className="mx-auto max-w-[1200px] px-4 sm:px-6 py-16 border-t border-border">
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-8 items-center">
          <div className="space-y-4">
            <h2 className="font-display text-2xl sm:text-3xl font-bold tracking-tight text-text">
              For scripts and CI.
            </h2>
            <p className="text-base text-muted leading-relaxed max-w-[46ch]">
              Create scoped API tokens (read, write, run), export notebooks to{' '}
              <code className="font-mono text-sm text-text">.ipynb</code>,{' '}
              <code className="font-mono text-sm text-text">.json</code> and{' '}
              <code className="font-mono text-sm text-text">.nix</code>, and automate
              against a documented OpenAPI contract.
            </p>
            <Link
              href="/docs/api-tokens"
              className="inline-flex items-center gap-1.5 text-sm font-medium text-link hover:underline"
            >
              Read API token docs
              <ArrowRight className="h-3.5 w-3.5" />
            </Link>
          </div>
          <div className="rounded-[12px] border border-border bg-surface overflow-hidden">
            <div className="flex items-center justify-between border-b border-border bg-raised/60 px-4 py-2">
              <span className="font-mono text-xs text-muted">shell</span>
              <CopyButton value={CURL_SNIPPET} label="Copy" />
            </div>
            <pre
              dir="ltr"
              className="p-4 font-mono text-[13px] text-text overflow-x-auto no-ligatures leading-relaxed"
            >
              {CURL_SNIPPET}
            </pre>
          </div>
        </div>
      </section>

      {/* 5. Built on Arche */}
      <section className="mx-auto max-w-[1200px] px-4 sm:px-6 py-16 border-t border-border">
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-10 items-center">
          <div className="space-y-4">
            <div
              className="font-greek italic text-5xl sm:text-6xl text-brand leading-none"
              lang="grc"
            >
              {siteConfig.archeGreek}
            </div>
            <h2 className="font-display text-2xl sm:text-3xl font-bold tracking-tight text-text">
              Built on Arche.
            </h2>
            <p className="text-base text-muted leading-relaxed max-w-[48ch]">
              Nix Studio rests on a small kernel of contracts and one place where the
              system is composed. When an optional capability is unavailable, modules
              degrade cleanly instead of collapsing.
            </p>
            <Link
              href="/architecture"
              className="inline-flex items-center gap-1.5 text-sm font-medium text-link hover:underline"
            >
              Read the seven principles
              <ArrowRight className="h-3.5 w-3.5" />
            </Link>
          </div>
          <ArcheRings compact />
        </div>
      </section>

      {/* 6. Questions (FAQ accordion) */}
      <section className="mx-auto max-w-[1200px] px-4 sm:px-6 py-16 border-t border-border">
        <div className="max-w-[760px] space-y-6">
          <h2 className="font-display text-2xl sm:text-3xl font-bold tracking-tight text-text">
            Questions
          </h2>
          <FaqAccordion items={LANDING_FAQS} />
        </div>
      </section>

      {/* 7. Closing band */}
      <section className="mx-auto max-w-[1200px] px-4 sm:px-6 py-16 border-t border-border">
        <div className="rounded-[14px] border border-border bg-surface px-6 py-12 sm:px-10 text-center space-y-5">
          <h2 className="font-display text-3xl sm:text-4xl font-bold tracking-tight text-text">
            Look inside a build.
          </h2>
          <div>
            <Button asChild variant="primary" size="lg">
              <Link href="/sign-in?demo=1">Start a demo</Link>
            </Button>
          </div>
        </div>
      </section>
    </>
  );
}
