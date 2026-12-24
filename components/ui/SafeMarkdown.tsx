'use client';

import React from 'react';
import ReactMarkdown from 'react-markdown';
import remarkGfm from 'remark-gfm';

const ALLOWED_PROTOCOLS = new Set(['http:', 'https:', 'mailto:']);

function sanitizeHref(href?: string): string | undefined {
  if (!href) return undefined;
  if (href.startsWith('#') || href.startsWith('/')) return href;
  try {
    const parsed = new URL(href);
    if (ALLOWED_PROTOCOLS.has(parsed.protocol)) return href;
    return undefined;
  } catch {
    return undefined;
  }
}

export function SafeMarkdown({ source, className = '' }: { source: string; className?: string }) {
  return (
    <div className={`nix-prose ${className}`}>
      <ReactMarkdown
        remarkPlugins={[remarkGfm]}
        skipHtml
        components={{
          h1: ({ children }) => <h2>{children}</h2>,
          h2: ({ children }) => <h3>{children}</h3>,
          h3: ({ children }) => <h4>{children}</h4>,
          a: ({ href, children, ...props }) => {
            const safe = sanitizeHref(href);
            if (!safe) return <span>{children}</span>;
            const isExternal = safe.startsWith('http:') || safe.startsWith('https:');
            return (
              <a
                href={safe}
                target={isExternal ? '_blank' : undefined}
                rel={isExternal ? 'noopener noreferrer nofollow' : undefined}
                {...props}
              >
                {children}
              </a>
            );
          },
          img: ({ alt }) => (
            <span className="text-xs text-muted italic">
              [Image omitted: {alt || 'untitled'}]
            </span>
          ),
        }}
      >
        {source}
      </ReactMarkdown>
    </div>
  );
}
