import type { Metadata } from 'next';
import React, { Suspense } from 'react';
import { TerminalView } from '@/features/terminal/TerminalView';

export const metadata: Metadata = {
  title: 'Terminal',
  description: 'Run real Nix commands in isolated sandboxes, inspect live stats, and edit workspace files.',
};

export default function TerminalPage() {
  // the view reads ?session= from the URL, which needs a Suspense boundary
  return (
    <Suspense
      fallback={
        <div className="mx-auto max-w-[1200px] px-4 py-8 text-sm text-muted">Loading terminal...</div>
      }
    >
      <TerminalView />
    </Suspense>
  );
}
