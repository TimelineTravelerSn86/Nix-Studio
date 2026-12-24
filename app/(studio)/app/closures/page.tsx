import React, { Suspense } from 'react';
import { ClosuresView } from '@/features/closures/ClosuresView';

export default function ClosuresPage() {
  return (
    <Suspense
      fallback={
        <div className="mx-auto max-w-[1200px] px-4 py-8 text-sm text-muted">
          Loading closure analyser...
        </div>
      }
    >
      <ClosuresView />
    </Suspense>
  );
}
