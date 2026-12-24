import React from 'react';
import Link from 'next/link';
import { redirect } from 'next/navigation';
import type { Metadata } from 'next';
import { ArrowRight, ExternalLink } from 'lucide-react';
import { siteConfig } from '@/content/site';
import {
  GLIBC_DIFF_EXCERPT,
  LANDING_FAQS,
  PYTHON_CLOSURE_SAMPLE,
} from '@/content/public';
import { HeroClosureGraph } from '@/components/graph/HeroClosureGraph';
import { ArcheRings } from '@/components/marketing/ArcheRings';
import {
  DiffExcerpt,
  FaqAccordion,
  NotebookCellExcerpt,
  TerminalExcerpt,
  WhyChainExcerpt,
} from '@/components/marketing/LandingExcerpts';
import { Button, CopyButton } from '@/components/ui/Primitives';

export const metadata: Metadata = {
  title: { absolute: `${siteConfig.name} — ${siteConfig.tagline}` },
  description:
    'A learning workbench for Nix, NixOS and flakes. Run cells, find out why a package is in your closure, compare two builds, and practise on a simulated NixOS machine.',
  alternates: { canonical: '/' },
  openGraph: {
    title: `${siteConfig.name} — ${siteConfig.tagline}`,
    description: siteConfig.description,
    type: 'website',
  },
};

const CURL_SNIPPET = `curl -H "Authorization: Bearer $NIXSTUDIO_TOKEN" \\
  https://your-host.example/api/notebooks`;

export default async function LandingPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const params = await searchParams;
  if (typeof params.auth_error === 'string' && params.auth_error) {
    redirect(`/sign-in?auth_error=${encodeURIComponent(params.auth_error)}`);
  }

  const jsonLd = {
    '@context': 'https://schema.org',
    '@type': 'SoftwareSourceCode',
    name: siteConfig.name,
    description: siteConfig.description,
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
              <span className="block">See what</span>
              <span className="block text-brand">Nix hides.</span>
            </h1>
            <p className="text-base sm:text-lg text-muted leading-relaxed max-w-[44ch]">
              A learning workbench for Nix, NixOS and flakes. Run cells, find out why a
              package is in your closure, compare two builds, and practise on a simulated
              NixOS machine.
            </p>
            <div className="flex flex-wrap items-center gap-3">
              <Button asChild variant="primary" size="lg">
                <Link href="/sign-in?demo=1">
                  Start a demo
                </Link>
              </Button>
              <Button asChild variant="secondary" size="lg">
                <Link href="/sign-in">
                  Sign in
                </Link>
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
              Nothing to install. A demo account needs no email and is erased after one day.
            </p>
          </div>

          <div className="lg:col-span-7">
            <HeroClosureGraph closure={PYTHON_CLOSURE_SAMPLE} />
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
            <DiffExcerpt diff={GLIBC_DIFF_EXCERPT} />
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
              Nix and Bash cells with live output, revisions and 13 curated examples you
              can open straight into your own notebook.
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
              Where can I practise safely?
            </h2>
            <p className="text-base text-muted leading-relaxed max-w-[46ch]">
              A 36-command simulated shell with generations and rollback. Try commands and
              break things without touching a real system.
            </p>
            <Link
              href="/docs/simulated-terminal"
              className="inline-flex items-center gap-1.5 text-sm font-medium text-link hover:underline"
            >
              Read about the terminal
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
                    Evaluation by Nix when the server has Nix installed.
                  </td>
                  <td className="px-4 py-3.5 text-text">The terminal machine.</td>
                </tr>
                <tr>
                  <td className="px-4 py-3.5 text-text">
                    Analysis and diffs of data you paste from your own machine.
                  </td>
                  <td className="px-4 py-3.5 text-text">
                    The built-in sample closures (invented sizes and hashes).
                  </td>
                </tr>
                <tr>
                  <td className="px-4 py-3.5 text-muted">—</td>
                  <td className="px-4 py-3.5 text-text">
                    The runner on a server without Nix, which only answers prepared
                    examples.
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
              system is composed. When an external tool like Nix is absent, modules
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
              <Link href="/sign-in?demo=1">
                Start a demo
              </Link>
            </Button>
          </div>
        </div>
      </section>
    </>
  );
}
