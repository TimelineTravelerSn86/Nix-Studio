'use client';

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import * as Popover from '@radix-ui/react-popover';
import {
  ArrowRight,
  BookOpen,
  ChevronDown,
  Cpu,
  FileCode2,
  FolderGit2,
  GitCompare,
  KeyRound,
  Layers,
  Menu,
  Network,
  Server,
  Terminal,
  X,
} from 'lucide-react';
import { Logo } from '@/components/brand/Logo';
import { ThemeSwitch } from '@/components/ui/ThemeSwitch';
import { Button } from '@/components/ui/Primitives';
import { siteConfig } from '@/content/site';

interface MegaItem {
  href: string;
  label: string;
  description: string;
  icon: React.ComponentType<{ className?: string; strokeWidth?: number }>;
  hint?: string;
}

const WORKBENCH_ITEMS: MegaItem[] = [
  {
    href: '/app',
    label: 'Notebooks',
    description: 'Markdown, Nix and Bash cells with shared definitions and autosave.',
    icon: FileCode2,
  },
  {
    href: '/app/closures',
    label: 'Closure analyser',
    description: 'Dependency graph layers, byte weights and shortest why-chains.',
    icon: Network,
  },
  {
    href: '/app/diff',
    label: 'Build diff',
    description: 'Flag changes, env diffs and signed byte deltas between builds.',
    icon: GitCompare,
  },
  {
    href: '/app/projects',
    label: 'Projects',
    description: 'Git-backed flakes, locked inputs and sandbox build actions.',
    icon: FolderGit2,
    hint: 'Accounts',
  },
  {
    href: '/app/terminal',
    label: 'Workspace terminal',
    description: 'Persistent NixOS sandbox shells with /root file editing.',
    icon: Terminal,
    hint: 'Real Nix',
  },
  {
    href: '/app/tokens',
    label: 'API tokens',
    description: 'Scoped read, write and run keys for scripts and CI pipelines.',
    icon: KeyRound,
    hint: 'Accounts',
  },
];

const DOCS_ITEMS: MegaItem[] = [
  {
    href: '/docs/getting-started',
    label: 'Getting started',
    description: 'Open a demo account or sign in for real Nix in a minute.',
    icon: BookOpen,
  },
  {
    href: '/docs/notebooks-and-cells',
    label: 'Notebooks and cells',
    description: 'Shared definitions, nixpkgs pinning and keyboard shortcuts.',
    icon: FileCode2,
  },
  {
    href: '/docs/closures',
    label: 'Closures',
    description: 'Export nix path-info JSON and inspect reference paths.',
    icon: Network,
  },
  {
    href: '/docs/comparing-builds',
    label: 'Comparing builds',
    description: 'Derivations vs closures and filtering noisy store hashes.',
    icon: GitCompare,
  },
  {
    href: '/docs/simulated-terminal',
    label: 'Workspace terminal',
    description: 'Persistent sandboxes, file editing and direct build analysis.',
    icon: Cpu,
  },
  {
    href: '/docs/running-your-own-server',
    label: 'Self-hosting',
    description: 'Connect your own Python backend and reverse proxy cleanly.',
    icon: Server,
  },
];

function MegaMenu({
  label,
  eyebrow,
  summary,
  items,
  footerLeft,
  footerRight,
  active,
}: {
  label: string;
  eyebrow: string;
  summary: string;
  items: MegaItem[];
  footerLeft: { label: string; href: string };
  footerRight: { label: string; href: string };
  active?: boolean;
}) {
  const [open, setOpen] = useState(false);

  return (
    <Popover.Root open={open} onOpenChange={setOpen}>
      <Popover.Trigger asChild>
        <button
          type="button"
          className={`inline-flex items-center gap-1 transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
            active || open ? 'text-text' : 'text-muted hover:text-text'
          }`}
        >
          <span>{label}</span>
          <ChevronDown
            className={`h-3.5 w-3.5 transition-transform duration-150 ${
              open ? 'rotate-180 text-brand' : ''
            }`}
            strokeWidth={1.5}
          />
        </button>
      </Popover.Trigger>
      <Popover.Portal>
        <Popover.Content
          align="center"
          sideOffset={14}
          className="panel-surface z-50 w-[min(640px,calc(100vw-2rem))] rounded-[14px] border border-border bg-surface shadow-[0_24px_70px_-24px_rgba(0,0,0,0.65)] overflow-hidden outline-none focus:outline-none focus-visible:outline-none"
        >
          <div className="border-b border-border bg-bg/50 px-5 py-3.5">
            <div className="text-[11px] font-semibold uppercase tracking-[0.12em] text-brand">
              {eyebrow}
            </div>
            <p className="mt-0.5 text-xs text-muted">{summary}</p>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-1 p-2.5">
            {items.map((item) => {
              const Icon = item.icon;
              return (
                <Link
                  key={item.href}
                  href={item.href}
                  onClick={() => setOpen(false)}
                  className="group flex items-start gap-3 rounded-[9px] p-3 hover:bg-raised/80 transition-colors"
                >
                  <span className="mt-0.5 inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-[7px] border border-border bg-bg text-muted group-hover:text-brand group-hover:border-border-strong transition-colors">
                    <Icon className="h-4 w-4" strokeWidth={1.5} />
                  </span>
                  <div className="min-w-0">
                    <div className="flex items-center gap-2">
                      <span className="text-sm font-medium text-text group-hover:text-text">
                        {item.label}
                      </span>
                      {item.hint && (
                        <span className="font-mono text-[10px] text-muted bg-raised rounded-[4px] px-1.5 py-px">
                          {item.hint}
                        </span>
                      )}
                    </div>
                    <p className="mt-0.5 text-xs text-muted leading-snug">
                      {item.description}
                    </p>
                  </div>
                </Link>
              );
            })}
          </div>

          <div className="flex items-center justify-between gap-4 border-t border-border bg-bg/50 px-5 py-2.5 text-xs">
            <Link
              href={footerLeft.href}
              onClick={() => setOpen(false)}
              className="text-muted hover:text-text transition-colors"
            >
              {footerLeft.label}
            </Link>
            <Link
              href={footerRight.href}
              onClick={() => setOpen(false)}
              className="inline-flex items-center gap-1 font-medium text-link hover:underline"
            >
              {footerRight.label}
              <ArrowRight className="h-3 w-3" strokeWidth={1.5} />
            </Link>
          </div>
        </Popover.Content>
      </Popover.Portal>
    </Popover.Root>
  );
}

export function PublicHeader() {
  const pathname = usePathname();
  const [scrolled, setScrolled] = useState(false);
  const [menuOpen, setMenuOpen] = useState(false);

  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 8);
    onScroll();
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => window.removeEventListener('scroll', onScroll);
  }, []);

  return (
    <header
      className={`sticky top-0 z-40 transition-colors duration-150 ${
        scrolled
          ? 'bg-bg/85 backdrop-blur-md border-b border-border'
          : 'bg-bg/65 backdrop-blur-sm border-b border-transparent'
      }`}
    >
      <div className="mx-auto flex h-14 max-w-[1200px] items-center justify-between gap-6 px-4 sm:px-6">
        <Link href="/" className="whitespace-nowrap shrink-0 rounded-[6px]">
          <Logo variant="lockup" size={26} />
        </Link>

        <nav aria-label="Primary" className="hidden md:flex items-center gap-6 text-sm font-medium">
          <MegaMenu
            label="Workbench"
            eyebrow="Nix Studio Workbench"
            summary="Six connected tools for running, inspecting, and comparing Nix builds."
            items={WORKBENCH_ITEMS}
            footerLeft={{ label: 'Try a temporary demo', href: '/sign-in?demo=1' }}
            footerRight={{ label: 'Open studio', href: '/app' }}
            active={pathname.startsWith('/app')}
          />

          <Link
            href="/examples"
            className={`transition-colors whitespace-nowrap shrink-0 ${
              pathname.startsWith('/examples')
                ? 'text-text underline underline-offset-[6px] decoration-brand'
                : 'text-muted hover:text-text'
            }`}
          >
            Examples
          </Link>

          <MegaMenu
            label="Docs"
            eyebrow="Documentation"
            summary="Concise guides covering notebooks, closures, diffs, workspaces, and self-hosting."
            items={DOCS_ITEMS}
            footerLeft={{ label: 'Built on Arche', href: '/architecture' }}
            footerRight={{ label: 'Browse all docs', href: '/docs' }}
            active={pathname.startsWith('/docs')}
          />

          <Link
            href="/architecture"
            className={`transition-colors whitespace-nowrap shrink-0 ${
              pathname.startsWith('/architecture')
                ? 'text-text underline underline-offset-[6px] decoration-brand'
                : 'text-muted hover:text-text'
            }`}
          >
            Architecture
          </Link>

          <a
            href={siteConfig.repoUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="text-muted hover:text-text transition-colors whitespace-nowrap shrink-0"
          >
            GitHub
          </a>
        </nav>

        <div className="hidden md:flex items-center gap-2 shrink-0">
          <ThemeSwitch compact />
          <Button asChild variant="quiet" size="sm">
            <Link href="/sign-in">Sign in</Link>
          </Button>
          <Button asChild variant="primary" size="sm">
            <Link href="/sign-in?demo=1">Start a demo</Link>
          </Button>
        </div>

        <div className="flex md:hidden items-center gap-2">
          <ThemeSwitch compact />
          <button
            type="button"
            aria-label={menuOpen ? 'Close navigation menu' : 'Open navigation menu'}
            aria-expanded={menuOpen}
            onClick={() => setMenuOpen((o) => !o)}
            className="inline-flex h-9 w-9 items-center justify-center rounded-[6px] border border-border bg-surface text-text hover:bg-raised transition-colors"
          >
            {menuOpen ? (
              <X className="h-4 w-4" strokeWidth={1.5} />
            ) : (
              <Menu className="h-4 w-4" strokeWidth={1.5} />
            )}
          </button>
        </div>
      </div>

      {menuOpen && (
        <div className="md:hidden border-t border-border bg-bg/95 backdrop-blur-md px-4 py-4 max-h-[80dvh] overflow-y-auto">
          <nav aria-label="Mobile" className="flex flex-col gap-4 text-sm font-medium">
            <div className="space-y-2">
              <div className="text-[11px] font-semibold uppercase tracking-[0.12em] text-muted">
                Workbench
              </div>
              <div className="grid grid-cols-2 gap-1.5">
                {WORKBENCH_ITEMS.map((item) => {
                  const Icon = item.icon;
                  return (
                    <Link
                      key={item.href}
                      href={item.href}
                      onClick={() => setMenuOpen(false)}
                      className="flex items-center gap-2 rounded-[7px] border border-border bg-surface/70 px-2.5 py-2 text-xs text-text hover:bg-raised"
                    >
                      <Icon className="h-3.5 w-3.5 text-brand shrink-0" strokeWidth={1.5} />
                      <span className="truncate">{item.label}</span>
                    </Link>
                  );
                })}
              </div>
            </div>

            <div className="flex flex-col gap-2 border-t border-border pt-3">
              <Link
                href="/examples"
                onClick={() => setMenuOpen(false)}
                className="flex items-center gap-2 py-1 text-text hover:text-link"
              >
                <Layers className="h-4 w-4 text-muted" strokeWidth={1.5} />
                Examples
              </Link>
              <Link
                href="/docs"
                onClick={() => setMenuOpen(false)}
                className="flex items-center gap-2 py-1 text-text hover:text-link"
              >
                <BookOpen className="h-4 w-4 text-muted" strokeWidth={1.5} />
                Docs
              </Link>
              <Link
                href="/architecture"
                onClick={() => setMenuOpen(false)}
                className="flex items-center gap-2 py-1 text-text hover:text-link"
              >
                <Cpu className="h-4 w-4 text-muted" strokeWidth={1.5} />
                Architecture
              </Link>
              <a
                href={siteConfig.repoUrl}
                target="_blank"
                rel="noopener noreferrer"
                onClick={() => setMenuOpen(false)}
                className="py-1 text-muted hover:text-text"
              >
                GitHub
              </a>
            </div>

            <div className="pt-3 border-t border-border flex flex-col gap-2">
              <Button asChild variant="secondary" size="md" className="w-full">
                <Link href="/sign-in" onClick={() => setMenuOpen(false)}>
                  Sign in
                </Link>
              </Button>
              <Button asChild variant="primary" size="md" className="w-full">
                <Link href="/sign-in?demo=1" onClick={() => setMenuOpen(false)}>
                  Start a demo
                </Link>
              </Button>
            </div>
          </nav>
        </div>
      )}
    </header>
  );
}
