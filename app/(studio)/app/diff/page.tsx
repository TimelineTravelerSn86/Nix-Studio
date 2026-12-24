import React, { Suspense } from 'react';
import { DiffView } from '@/features/diff/DiffView';

export default function DiffPage() {
  return (
    <Suspense
      fallback={
        <div className="mx-auto max-w-[1120px] px-4 py-8 text-sm text-muted">
          Loading diff tool...
        </div>
      }
    >
      <DiffView />
    </Suspense>
  );
}
