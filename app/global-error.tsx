'use client';

import React from 'react';

export default function GlobalError({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  return (
    <html lang="en" className="dark">
      <body className="bg-bg text-text min-h-screen flex items-center justify-center p-6 font-sans">
        <div className="max-w-[460px] text-center space-y-4">
          <h1 className="font-display text-2xl font-bold">Something went wrong</h1>
          <p className="text-sm text-muted">
            {error.message || 'A critical error prevented the application from loading.'}
          </p>
          {error.digest && (
            <p className="font-mono text-xs text-muted">Reference: {error.digest}</p>
          )}
          <button
            type="button"
            onClick={reset}
            className="inline-flex h-10 items-center justify-center rounded-[6px] bg-brand-fill px-5 text-sm font-semibold text-on-brand cursor-pointer"
          >
            Try again
          </button>
        </div>
      </body>
    </html>
  );
}
