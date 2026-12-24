import React from 'react';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import type { Metadata } from 'next';
import { ArrowLeft, ArrowRight } from 'lucide-react';
import { DOC_ARTICLES } from '@/content/public';
import { CopyButton } from '@/components/ui/Primitives';

export function generateStaticParams() {
  return DOC_ARTICLES.map((doc) => ({ slug: doc.slug }));
}

export async function generateMetadata({
  params,
}: {
  params: Promise<{ slug: string }>;
}): Promise<Metadata> {
  const { slug } = await params;
  const doc = DOC_ARTICLES.find((a) => a.slug === slug);
  if (!doc) return { title: 'Docs not found' };
  return {
    title: `${doc.title} — Docs`,
    description: doc.summary,
    alternates: { canonical: `/docs/${doc.slug}` },
  };
}

export default async function DocArticlePage({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;
  const idx = DOC_ARTICLES.findIndex((a) => a.slug === slug);
  if (idx === -1) notFound();

  const doc = DOC_ARTICLES[idx];
  const prev = idx > 0 ? DOC_ARTICLES[idx - 1] : null;
  const next = idx < DOC_ARTICLES.length - 1 ? DOC_ARTICLES[idx + 1] : null;

  return (
    <div className="mx-auto max-w-[1200px] px-4 sm:px-6 py-10">
      <div className="grid grid-cols-1 lg:grid-cols-[220px_minmax(0,680px)_180px] gap-10 items-start">
        {/* Left docs nav */}
        <nav
          aria-label="Documentation"
          className="lg:sticky lg:top-24 space-y-1 border-b border-border pb-4 lg:border-b-0 lg:pb-0"
        >
          <div className="px-2.5 pb-2 font-display text-sm font-bold text-text">
            Documentation
          </div>
          {DOC_ARTICLES.map((article) => {
            const active = article.slug === doc.slug;
            return (
              <Link
                key={article.slug}
                href={`/docs/${article.slug}`}
                className={`block rounded-[6px] px-2.5 py-1.5 text-sm transition-colors ${
                  active
                    ? 'bg-raised text-brand font-semibold'
                    : 'text-muted hover:text-text hover:bg-raised/60'
                }`}
              >
                {article.title}
              </Link>
            );
          })}
        </nav>

        {/* Main article */}
        <article className="min-w-0 space-y-8">
          <header className="space-y-2 border-b border-border pb-6">
            <h1 className="font-display text-3xl sm:text-4xl font-bold tracking-tight text-text">
              {doc.title}
            </h1>
            <p className="text-base text-muted">{doc.summary}</p>
          </header>

          {doc.sections.map((sec) => (
            <section key={sec.id} id={sec.id} className="space-y-3 scroll-mt-24">
              <h2 className="font-display text-xl font-bold text-text">{sec.heading}</h2>
              {sec.paragraphs.map((p, i) => (
                <p key={i} className="text-base text-text/90 leading-relaxed">
                  {p}
                </p>
              ))}
              {sec.list && (
                <ul className="list-disc ps-5 space-y-1.5 text-sm text-text/90">
                  {sec.list.map((item) => (
                    <li key={item}>{item}</li>
                  ))}
                </ul>
              )}
              {sec.code && (
                <div className="rounded-[10px] border border-border bg-surface overflow-hidden">
                  <div className="flex items-center justify-between border-b border-border bg-raised/60 px-3.5 py-1.5">
                    <span className="font-mono text-xs text-muted">
                      {sec.code.label || sec.code.language}
                    </span>
                    <CopyButton value={sec.code.content} label="Copy" />
                  </div>
                  <pre
                    dir="ltr"
                    className="p-4 font-mono text-[13px] leading-relaxed text-text overflow-x-auto no-ligatures"
                  >
                    {sec.code.content}
                  </pre>
                </div>
              )}
            </section>
          ))}

          {/* Previous / Next */}
          <nav
            aria-label="Article pagination"
            className="flex flex-wrap items-center justify-between gap-4 border-t border-border pt-6"
          >
            {prev ? (
              <Link
                href={`/docs/${prev.slug}`}
                className="inline-flex items-center gap-2 text-sm font-medium text-link hover:underline"
              >
                <ArrowLeft className="h-4 w-4" />
                {prev.title}
              </Link>
            ) : (
              <span />
            )}
            {next ? (
              <Link
                href={`/docs/${next.slug}`}
                className="inline-flex items-center gap-2 text-sm font-medium text-link hover:underline"
              >
                {next.title}
                <ArrowRight className="h-4 w-4" />
              </Link>
            ) : (
              <span />
            )}
          </nav>
        </article>

        {/* On-page table of contents */}
        <aside className="hidden lg:block sticky top-24 space-y-2 text-xs">
          <div className="font-semibold text-text">On this page</div>
          <ul className="space-y-1.5">
            {doc.sections.map((sec) => (
              <li key={sec.id}>
                <a
                  href={`#${sec.id}`}
                  className="text-muted hover:text-text transition-colors"
                >
                  {sec.heading}
                </a>
              </li>
            ))}
          </ul>
        </aside>
      </div>
    </div>
  );
}
