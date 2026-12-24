import React, { Suspense } from 'react';
import { NotebooksListView } from '@/features/notebooks/NotebooksListView';

export default function NotebooksPage() {
  return (
    <Suspense
      fallback={
        <div className="mx-auto max-w-[1080px] px-4 py-8 text-sm text-muted">
          Loading notebooks...
        </div>
      }
    >
      <NotebooksListView />
    </Suspense>
  );
}
