import type { Metadata } from 'next';
import React from 'react';
import { ProjectsView } from '@/features/projects/ProjectsView';

export const metadata: Metadata = {
  title: 'Projects',
  description: 'Create or clone flake projects, then build, run and check them in your sandbox.',
};

export default function ProjectsPage() {
  return <ProjectsView />;
}
