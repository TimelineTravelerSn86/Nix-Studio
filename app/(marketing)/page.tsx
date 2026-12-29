import React from 'react';
import Link from 'next/link';
import { redirect } from 'next/navigation';
import type { Metadata } from 'next';
import {
  ArrowRight,
  BookOpen,
  Cpu,
  ExternalLink,
  Eye,
  FileCode2,
  GitCompare,
  KeyRound,
  Layers,
  Network,
  ShieldCheck,
  Terminal,
} from 'lucide-react';
import { siteConfig } from '@/content/site';
import { LANDING_FAQS } from '@/content/public';
import { getServerEnv } from '@/lib/env';
import type { ClosureOut, DerivationDiffResult } from '@/lib/api/types';
import { HeroWorkbench } from '@/components/marketing/HeroWorkbench';
import { CapabilityMarquee } from '@/components/marketing/CapabilityMarquee';
import { SpotlightCard } from '@/components/marketing/SpotlightCard';
import { WorkspaceShowcase } from '@/components/marketing/WorkspaceShowcase';
import { MotionReveal } from '@/components/marketing/MotionReveal';
import { ArcheRings } from '@/components/marketing/ArcheRings';
import {
  DiffExcerpt,
  FaqAccordion,
  IllustrativeDiffExcerpt,
  NotebookCellExcerpt,
  TerminalExcerpt,
  WhyChainExcerpt,
} from '@/components/marketing/LandingExcerpts';
import { Button } from '@/components/ui/Primitives';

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

const PILLARS = [
  {
    eyebrow: 'Inspect',
    title: 'Closure graph',
    description:
      'See every package weight, dependency layer, and shortest reference path from root to leaf. Export JSON or Mermaid snapshots anytime.',
    href: '/docs/closures',
    cta: 'Explore closures',
    icon: Network,
    accent: 'text-teal',
  },
  {
    eyebrow: 'Compare',
    title: 'Derivation diff',
    description:
      'Surface configureFlags, compiler flags, and upgraded inputs right at the top instead of burying real changes beneath store hashes.',
    href: '/docs/comparing-builds',
    cta: 'Explore build diffs',
    icon: GitCompare,
    accent: 'text-brand',
  },
  {
    eyebrow: 'Run',
    title: 'Live sandboxes',
    description:
      'Evaluate Nix and Bash notebooks, edit /root files, and inspect real builds inside persistent isolated sandboxes for signed-in accounts.',
    href: '/docs/simulated-terminal',
    cta: 'Explore workspaces',
    icon: Terminal,
    accent: 'text-link',
  },
] as const;

const QUICK_STARTS = [
  {
    title: '13 curated examples',
    description: 'Open ready-made Nix expressions straight into your own notebook.',
    href: '/examples',
    icon: Layers,
  },
  {
    title: 'Closure analysis guide',
    description: 'Capture nix path-info JSON and trace transitive dependencies.',
    href: '/docs/closures',
    icon: Network,
  },
  {
    title: 'Comparing builds',
    description: 'Diff derivations for flag changes or closures for byte deltas.',
    href: '/docs/comparing-builds',
    icon: GitCompare,
  },
  {
    title: 'Notebooks and pinning',
    description: 'Share definitions across cells and lock a nixpkgs commit.',
    href: '/docs/notebooks-and-cells',
    icon: FileCode2,
  },
  {
    title: 'Workspace terminal',
    description: 'Connect to persistent sandboxes and manage /root files.',
    href: '/docs/simulated-terminal',
    icon: Terminal,
  },
  {
    title: 'API tokens and CI',
    description: 'Automate analysis and exports against the OpenAPI contract.',
    href: '/docs/api-tokens',
    icon: KeyRound,
  },
] as const;

const PRINCIPLES = [
  {
    title: 'Honest about what is real',
    description:
      'Demo cells and illustrative previews are always labelled clearly. Signed-in accounts run real Nix inside isolated sandboxes.',
    icon: Eye,
  },
  {
    title: 'Inspect before rebuilding',
    description:
      'See the shortest why-chain, exact flag diff, and byte delta before committing to another expensive build.',
    icon: Cpu,
  },
  {
    title: 'Resilient by design',
    description:
      'Built on the Arche modular kernel: when an optional capability is unavailable, views degrade cleanly instead of breaking.',
    icon: ShieldCheck,
  },
] as const;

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

      {/* 1. Signature Hero + Interactive Workbench + Capability Marquee */}
      <section className="hero-backdrop border-b border-border">
        <div className="relative z-10 mx-auto max-w-[1200px] px-4 sm:px-6 pt-12 pb-10 sm:pt-16 sm:pb-12">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-10 items-center">
            <div className="lg:col-span-5 space-y-6">
              {/* Hairline announcement link with subtle shimmer */}
              <Link
                href="/examples"
                className="group relative inline-flex items-center gap-2 overflow-hidden rounded-[7px] border border-border bg-surface/75 px-3 py-1.5 text-xs text-muted hover:text-text hover:border-border-strong transition-colors"
              >
                <span className="nix-shimmer pointer-events-none absolute inset-0" aria-hidden="true" />
                <span className="relative font-semibold text-brand">New</span>
                <span className="relative text-border-strong" aria-hidden="true">|</span>
                <span className="relative">13 curated Nix examples ready to run</span>
                <ArrowRight
                  className="relative h-3 w-3 transition-transform group-hover:translate-x-0.5"
                  strokeWidth={1.5}
                />
              </Link>

              <h1 className="font-display text-4xl sm:text-5xl lg:text-[3.85rem] font-bold tracking-[-0.038em] leading-[1.01] text-text">
                Same result every time,{' '}
                <span className="text-brand">and see why.</span>
              </h1>

              <p className="text-base text-muted leading-relaxed max-w-[44ch]">
                Run real Nix in persistent sandboxes, inspect dependency closures, and compare
                derivations down to the exact flag change that triggered a rebuild.
              </p>

              <div className="flex flex-wrap items-center gap-4 pt-1">
                <Button asChild variant="primary" size="lg">
                  <Link href="/sign-in?demo=1">
                    Start a demo
                    <ArrowRight className="h-4 w-4" strokeWidth={1.5} />
                  </Link>
                </Button>
                <a
                  href={siteConfig.repoUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1.5 text-sm font-medium text-muted hover:text-text transition-colors px-1 py-2"
                >
                  View source
                  <ExternalLink className="h-3.5 w-3.5" strokeWidth={1.5} />
                </a>
              </div>

              <p className="text-xs text-muted">
                Nothing to install. Demo notebook cells are simulated and erased after one day.
              </p>
            </div>

            <div className="lg:col-span-7">
              <HeroWorkbench
                closure={closure}
                diff={diff}
                backendConfigured={backendConfigured}
              />
            </div>
          </div>

          <CapabilityMarquee />
        </div>
      </section>

      {/* 2. Three Pillars Bento */}
      <section className="mx-auto max-w-[1200px] px-4 sm:px-6 py-20 sm:py-24">
        <MotionReveal>
          <div className="max-w-[680px] space-y-3 mb-10 sm:mb-12">
            <p className="text-xs font-semibold uppercase tracking-[0.12em] text-brand">
              What Nix Studio builds
            </p>
            <h2 className="font-display text-3xl sm:text-4xl lg:text-[2.65rem] font-bold tracking-[-0.03em] leading-[1.08] text-text">
              Three primitives. Every build explained.
            </h2>
            <p className="text-base text-muted leading-relaxed">
              Inspect what got pulled in, compare what changed, and experiment inside isolated
              sandboxes without leaving your browser.
            </p>
          </div>
        </MotionReveal>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
          {PILLARS.map((pillar, idx) => {
            const Icon = pillar.icon;
            return (
              <MotionReveal key={pillar.title} delay={idx * 0.06} className="h-full">
                <SpotlightCard className="h-full hover:border-border-strong">
                  <Link
                    href={pillar.href}
                    className="group flex h-full flex-col justify-between p-6 sm:p-7 gap-6"
                  >
                    <div className="space-y-4">
                      <div className="flex items-center justify-between gap-2">
                        <span className="inline-flex h-10 w-10 items-center justify-center rounded-[10px] border border-border bg-bg">
                          <Icon className={`h-5 w-5 ${pillar.accent}`} strokeWidth={1.5} />
                        </span>
                        <span className="font-mono text-[11px] uppercase tracking-[0.1em] text-muted">
                          {pillar.eyebrow}
                        </span>
                      </div>
                      <div className="space-y-2">
                        <h3 className="font-display text-xl font-bold tracking-[-0.02em] text-text">
                          {pillar.title}
                        </h3>
                        <p className="text-sm text-muted leading-relaxed">
                          {pillar.description}
                        </p>
                      </div>
                    </div>
                    <span className="inline-flex items-center gap-1.5 text-sm font-medium text-link group-hover:underline">
                      {pillar.cta}
                      <ArrowRight
                        className="h-3.5 w-3.5 transition-transform group-hover:translate-x-0.5"
                        strokeWidth={1.5}
                      />
                    </span>
                  </Link>
                </SpotlightCard>
              </MotionReveal>
            );
          })}
        </div>
      </section>

      {/* 3. Signature Workspace Showcase */}
      <section className="border-t border-border bg-surface/25">
        <div className="mx-auto max-w-[1200px] px-4 sm:px-6 py-20 sm:py-24">
          <MotionReveal>
            <WorkspaceShowcase />
          </MotionReveal>
        </div>
      </section>

      {/* 4. Interactive Deep-Dive Excerpts */}
      <section className="mx-auto max-w-[1200px] px-4 sm:px-6 py-20 sm:py-24 border-t border-border space-y-24">
        {/* Question 1 */}
        <MotionReveal>
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-8 lg:gap-14 items-center">
            <div className="space-y-4">
              <p className="font-mono text-xs uppercase tracking-[0.1em] text-teal">01 · Closures</p>
              <h2 className="font-display text-2xl sm:text-3xl lg:text-[2.1rem] font-bold tracking-[-0.025em] text-text">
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
                <ArrowRight className="h-3.5 w-3.5" strokeWidth={1.5} />
              </Link>
            </div>
            <WhyChainExcerpt />
          </div>
        </MotionReveal>

        {/* Question 2 */}
        <MotionReveal>
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-8 lg:gap-14 items-center">
            <div className="order-2 lg:order-1">
              {diff ? (
                <DiffExcerpt diff={diff} />
              ) : (
                <IllustrativeDiffExcerpt backendConfigured={backendConfigured} />
              )}
            </div>
            <div className="order-1 lg:order-2 space-y-4">
              <p className="font-mono text-xs uppercase tracking-[0.1em] text-brand">02 · Build diff</p>
              <h2 className="font-display text-2xl sm:text-3xl lg:text-[2.1rem] font-bold tracking-[-0.025em] text-text">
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
                <ArrowRight className="h-3.5 w-3.5" strokeWidth={1.5} />
              </Link>
            </div>
          </div>
        </MotionReveal>

        {/* Question 3 */}
        <MotionReveal>
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-8 lg:gap-14 items-center">
            <div className="space-y-4">
              <p className="font-mono text-xs uppercase tracking-[0.1em] text-link">03 · Notebooks</p>
              <h2 className="font-display text-2xl sm:text-3xl lg:text-[2.1rem] font-bold tracking-[-0.025em] text-text">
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
                <ArrowRight className="h-3.5 w-3.5" strokeWidth={1.5} />
              </Link>
            </div>
            <NotebookCellExcerpt />
          </div>
        </MotionReveal>

        {/* Question 4 */}
        <MotionReveal>
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-8 lg:gap-14 items-center">
            <div className="order-2 lg:order-1">
              <TerminalExcerpt />
            </div>
            <div className="order-1 lg:order-2 space-y-4">
              <p className="font-mono text-xs uppercase tracking-[0.1em] text-success">04 · Terminal</p>
              <h2 className="font-display text-2xl sm:text-3xl lg:text-[2.1rem] font-bold tracking-[-0.025em] text-text">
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
                <ArrowRight className="h-3.5 w-3.5" strokeWidth={1.5} />
              </Link>
            </div>
          </div>
        </MotionReveal>
      </section>

      {/* 5. Quick-Start Launchpad (3x2 grid) */}
      <section className="mx-auto max-w-[1200px] px-4 sm:px-6 py-20 border-t border-border">
        <MotionReveal>
          <div className="flex flex-wrap items-end justify-between gap-4 mb-10">
            <div className="space-y-2">
              <p className="text-xs font-semibold uppercase tracking-[0.12em] text-brand">
                Jump right in
              </p>
              <h2 className="font-display text-3xl sm:text-4xl font-bold tracking-[-0.03em] text-text">
                Pick where to start.
              </h2>
            </div>
            <Link
              href="/docs"
              className="inline-flex items-center gap-1.5 text-sm font-medium text-link hover:underline"
            >
              <BookOpen className="h-4 w-4" strokeWidth={1.5} />
              All documentation
            </Link>
          </div>
        </MotionReveal>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
          {QUICK_STARTS.map((item, idx) => {
            const Icon = item.icon;
            return (
              <MotionReveal key={item.href} delay={idx * 0.035} className="h-full">
                <SpotlightCard className="h-full hover:border-border-strong">
                  <Link
                    href={item.href}
                    className="group flex h-full items-start gap-3.5 p-5"
                  >
                    <span className="mt-0.5 inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-[8px] border border-border bg-bg text-muted group-hover:text-brand group-hover:border-border-strong transition-colors">
                      <Icon className="h-4 w-4" strokeWidth={1.5} />
                    </span>
                    <div className="min-w-0 flex-1 space-y-1">
                      <div className="flex items-center justify-between gap-2">
                        <h3 className="font-display text-sm font-semibold text-text">
                          {item.title}
                        </h3>
                        <ArrowRight
                          className="h-3.5 w-3.5 shrink-0 text-muted group-hover:text-brand group-hover:translate-x-0.5 transition-all"
                          strokeWidth={1.5}
                        />
                      </div>
                      <p className="text-xs text-muted leading-relaxed">
                        {item.description}
                      </p>
                    </div>
                  </Link>
                </SpotlightCard>
              </MotionReveal>
            );
          })}
        </div>
      </section>

      {/* 6. Why Nix Studio + Real vs Simulated */}
      <section className="mx-auto max-w-[1200px] px-4 sm:px-6 py-20 border-t border-border space-y-16">
        <MotionReveal>
          <div className="space-y-10">
            <div className="space-y-2 max-w-[620px]">
              <p className="text-xs font-semibold uppercase tracking-[0.12em] text-brand">
                Why Nix Studio
              </p>
              <h2 className="font-display text-3xl sm:text-4xl font-bold tracking-[-0.03em] text-text">
                A workbench built for clarity.
              </h2>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-3 gap-8">
              {PRINCIPLES.map((item) => {
                const Icon = item.icon;
                return (
                  <div key={item.title} className="space-y-3 border-t border-border pt-5">
                    <Icon className="h-5 w-5 text-brand" strokeWidth={1.5} />
                    <h3 className="font-display text-base font-bold text-text">{item.title}</h3>
                    <p className="text-sm text-muted leading-relaxed">{item.description}</p>
                  </div>
                );
              })}
            </div>
          </div>
        </MotionReveal>

        <MotionReveal>
          <div className="max-w-[780px] space-y-5">
            <h3 className="font-display text-xl sm:text-2xl font-bold tracking-[-0.02em] text-text">
              What is real and what is simulated.
            </h3>
            <p className="text-sm text-muted">
              Nix Studio never pretends a simulation is real output. Every run and sample is
              labelled with where it came from.
            </p>
            <div className="border-t border-border overflow-x-auto">
              <table className="w-full text-start text-sm">
                <thead>
                  <tr className="border-b border-border">
                    <th
                      scope="col"
                      className="py-3.5 pe-6 text-start text-xs font-semibold text-muted w-1/2"
                    >
                      Real
                    </th>
                    <th
                      scope="col"
                      className="py-3.5 ps-6 text-start text-xs font-semibold text-muted w-1/2"
                    >
                      Simulated
                    </th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-border align-top">
                  <tr>
                    <td className="py-4 pe-6 text-text leading-relaxed">
                      Signed-in Google and GitHub accounts: real Nix terminal, notebook cells, files
                      and builds in your own sandbox.
                    </td>
                    <td className="py-4 ps-6 text-muted leading-relaxed">
                      Demo account notebook cells (demo accounts cannot use workspaces).
                    </td>
                  </tr>
                  <tr>
                    <td className="py-4 pe-6 text-text leading-relaxed">
                      Analysis and diffs of your own builds or data pasted from your machine.
                    </td>
                    <td className="py-4 ps-6 text-muted leading-relaxed">
                      The built-in sample closures (illustrative sizes and hashes).
                    </td>
                  </tr>
                </tbody>
              </table>
            </div>
          </div>
        </MotionReveal>
      </section>

      {/* 7. Built on Arche */}
      <section className="mx-auto max-w-[1200px] px-4 sm:px-6 py-20 border-t border-border">
        <MotionReveal>
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-10 items-center">
            <div className="space-y-4">
              <div
                className="font-greek italic text-5xl sm:text-6xl text-brand leading-none"
                lang="grc"
              >
                {siteConfig.archeGreek}
              </div>
              <h2 className="font-display text-3xl sm:text-4xl font-bold tracking-[-0.03em] text-text">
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
                <ArrowRight className="h-3.5 w-3.5" strokeWidth={1.5} />
              </Link>
            </div>
            <ArcheRings compact />
          </div>
        </MotionReveal>
      </section>

      {/* 8. FAQ Accordion */}
      <section className="mx-auto max-w-[1200px] px-4 sm:px-6 py-20 border-t border-border">
        <MotionReveal>
          <div className="max-w-[760px] space-y-6">
            <h2 className="font-display text-3xl sm:text-4xl font-bold tracking-[-0.03em] text-text">
              Questions
            </h2>
            <FaqAccordion items={LANDING_FAQS} />
          </div>
        </MotionReveal>
      </section>

      {/* 9. Monumental Closing CTA with Dual Ambient Glow */}
      <section className="closing-aurora border-t border-border">
        <div className="relative z-10 mx-auto max-w-[820px] px-4 sm:px-6 py-24 sm:py-28 text-center space-y-6">
          <h2 className="font-display text-4xl sm:text-5xl font-bold tracking-[-0.035em] leading-[1.05] text-text">
            Look inside your next build.
          </h2>
          <p className="mx-auto max-w-[48ch] text-base text-muted leading-relaxed">
            Open a temporary demo account with nothing to install, or sign in for a persistent
            Nix sandbox.
          </p>
          <div className="flex flex-wrap items-center justify-center gap-3 pt-2">
            <Button asChild variant="primary" size="lg">
              <Link href="/sign-in?demo=1">
                Start a demo
                <ArrowRight className="h-4 w-4" strokeWidth={1.5} />
              </Link>
            </Button>
            <Button asChild variant="secondary" size="lg">
              <Link href="/sign-in">Sign in</Link>
            </Button>
          </div>
        </div>
      </section>
    </>
  );
}
