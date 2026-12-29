'use client';

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { Menu, X } from 'lucide-react';
import { Logo } from '@/components/brand/Logo';
import { ThemeSwitch } from '@/components/ui/ThemeSwitch';
import { Button } from '@/components/ui/Primitives';
import { siteConfig } from '@/content/site';

const NAV_LINKS = [
  { href: '/examples', label: 'Examples' },
  { href: '/docs', label: 'Docs' },
  { href: '/architecture', label: 'Architecture' },
  { href: siteConfig.repoUrl, label: 'GitHub', external: true },
];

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
          : 'bg-bg/60 backdrop-blur-sm border-b border-transparent'
      }`}
    >
      <div className="mx-auto flex h-14 max-w-[1200px] items-center justify-between gap-8 px-4 sm:px-6">
        <Link href="/" className="whitespace-nowrap shrink-0 rounded-[6px]">
          <Logo variant="lockup" size={26} />
        </Link>

        <nav aria-label="Primary" className="hidden md:flex items-center gap-7 text-sm font-medium">
          {NAV_LINKS.map((item) => {
            const active = !item.external && pathname.startsWith(item.href);
            if (item.external) {
              return (
                <a
                  key={item.href}
                  href={item.href}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="text-muted hover:text-text transition-colors whitespace-nowrap shrink-0"
                >
                  {item.label}
                </a>
              );
            }
            return (
              <Link
                key={item.href}
                href={item.href}
                className={`transition-colors whitespace-nowrap shrink-0 ${
                  active
                    ? 'text-text underline underline-offset-[6px] decoration-brand'
                    : 'text-muted hover:text-text'
                }`}
              >
                {item.label}
              </Link>
            );
          })}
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
            {menuOpen ? <X className="h-4 w-4" strokeWidth={1.5} /> : <Menu className="h-4 w-4" strokeWidth={1.5} />}
          </button>
        </div>
      </div>

      {menuOpen && (
        <div className="md:hidden border-t border-border bg-bg/95 backdrop-blur-md px-4 py-4">
          <nav aria-label="Mobile" className="flex flex-col gap-3 text-sm font-medium">
            {NAV_LINKS.map((item) =>
              item.external ? (
                <a
                  key={item.href}
                  href={item.href}
                  target="_blank"
                  rel="noopener noreferrer"
                  onClick={() => setMenuOpen(false)}
                  className="text-muted hover:text-text py-1"
                >
                  {item.label}
                </a>
              ) : (
                <Link
                  key={item.href}
                  href={item.href}
                  onClick={() => setMenuOpen(false)}
                  className="text-text hover:text-link py-1"
                >
                  {item.label}
                </Link>
              ),
            )}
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
