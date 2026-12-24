import React from 'react';
import Link from 'next/link';
import { MiniGraph } from '@/components/brand/MiniGraph';
import { Button } from '@/components/ui/Primitives';

export default function NotFound() {
  return (
    <main className="min-h-screen flex flex-col items-center justify-center bg-bg text-text px-6 py-16 text-center">
      <MiniGraph broken className="mb-6" />
      <p className="font-mono text-xs text-muted mb-2">404</p>
      <h1 className="font-display text-3xl sm:text-4xl font-bold tracking-tight text-text">
        This path is not in the store.
      </h1>
      <p className="mt-3 text-sm text-muted max-w-[44ch]">
        The page you asked for could not be found. It may have moved or been removed.
      </p>
      <div className="mt-7 flex flex-wrap items-center justify-center gap-3">
        <Button asChild variant="primary" size="md">
          <Link href="/">
            Go home
          </Link>
        </Button>
        <Button asChild variant="secondary" size="md">
          <Link href="/app">
            Open the studio
          </Link>
        </Button>
      </div>
    </main>
  );
}
