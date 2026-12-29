import type { Metadata } from 'next';
import React, { Suspense } from 'react';
import { ProjectView } from '@/features/projects/ProjectView';

export const metadata: Metadata = {
  title: 'Project',
  description: 'Outputs, locked inputs and files of a flake project.',
};

export default function ProjectPage() {
  // the view reads ?sandbox= from the URL, which needs a Suspense boundary
  return (
    <Suspense fallback={<div className="px-4 py-8 text-sm text-muted">Loading project...</div>}>
      <ProjectView />
    </Suspense>
  );
}
