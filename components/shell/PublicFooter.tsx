import React from 'react';
import Link from 'next/link';
import { Logo } from '@/components/brand/Logo';
import { siteConfig } from '@/content/site';

export function PublicFooter() {
  return (
    <footer className="border-t border-border bg-bg mt-24">
      <div className="mx-auto max-w-[1200px] px-4 sm:px-6 py-14">
        <div className="grid grid-cols-1 gap-10 md:grid-cols-4">
          <div className="space-y-3">
            <Logo variant="lockup" size={24} />
            <p className="text-sm text-muted leading-relaxed max-w-[30ch]">{siteConfig.description}</p>
          </div>

          <div>
            <h2 className="text-xs font-semibold text-text mb-3">Product</h2>
            <ul className="space-y-2 text-sm text-muted">
              <li>
                <Link href="/examples" className="hover:text-text transition-colors">
                  Examples
                </Link>
              </li>
              <li>
                <Link href="/docs" className="hover:text-text transition-colors">
                  Docs
                </Link>
              </li>
              <li>
                <Link href="/changelog" className="hover:text-text transition-colors">
                  Changelog
                </Link>
              </li>
              <li>
                <Link href="/status" className="hover:text-text transition-colors">
                  Status
                </Link>
              </li>
            </ul>
          </div>

          <div>
            <h2 className="font-display text-sm font-bold text-text mb-3">Project</h2>
            <ul className="space-y-2 text-sm text-muted">
              <li>
                <Link href="/about" className="hover:text-text transition-colors">
                  About
                </Link>
              </li>
              <li>
                <Link href="/architecture" className="hover:text-text transition-colors">
                  Architecture
                </Link>
              </li>
              <li>
                <a
                  href={siteConfig.repoUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="hover:text-text transition-colors"
                >
                  GitHub
                </a>
              </li>
              <li>
                <a
                  href={siteConfig.licenceUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="hover:text-text transition-colors"
                >
                  Licence
                </a>
              </li>
            </ul>
          </div>

          <div>
            <h2 className="font-display text-sm font-bold text-text mb-3">Policies</h2>
            <ul className="space-y-2 text-sm text-muted">
              <li>
                <Link href="/privacy" className="hover:text-text transition-colors">
                  Privacy
                </Link>
              </li>
              <li>
                <Link href="/terms" className="hover:text-text transition-colors">
                  Terms
                </Link>
              </li>
              <li>
                <Link href="/security" className="hover:text-text transition-colors">
                  Security
                </Link>
              </li>
              <li>
                <Link href="/accessibility" className="hover:text-text transition-colors">
                  Accessibility
                </Link>
              </li>
            </ul>
          </div>
        </div>

        <div className="mt-10 pt-6 border-t border-border flex flex-col gap-2 text-xs text-muted">
          <p>
            {siteConfig.licence} licence. Created by {siteConfig.author}.
          </p>
          <p>{siteConfig.disclaimer}</p>
        </div>
      </div>
    </footer>
  );
}
