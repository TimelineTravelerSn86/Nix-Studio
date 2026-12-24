'use client';

import React from 'react';
import Link from 'next/link';
import { AlertTriangle, RefreshCw } from 'lucide-react';
import { Button } from '@/components/ui/Primitives';

export default function ErrorPage({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  return (
    <main className="min-h-[70vh] flex flex-col items-center justify-center px-6 py-16 text-center">
      <AlertTriangle className="h-9 w-9 text-danger mb-4" />
      <h1 className="font-display text-2xl sm:text-3xl font-bold text-text">
        Something went wrong
      </h1>
      <p className="mt-2 max-w-[48ch] text-sm text-muted">
        {error.message || 'An unexpected error interrupted this page.'}
      </p>
      {error.digest && (
        <p className="mt-2 font-mono text-xs text-muted">
          Reference: {error.digest}
        </p>
      )}
      <div className="mt-6 flex flex-wrap items-center justify-center gap-3">
        <Button variant="primary" size="md" onClick={reset}>
          <RefreshCw className="h-4 w-4" />
          Try again
        </Button>
        <Button asChild variant="secondary" size="md">
          <Link href="/">
            Go home
          </Link>
        </Button>
      </div>
    </main>
  );
}
