import React from 'react';
import type { Metadata } from 'next';
import { ProjectsView } from '@/features/projects/ProjectsView';

export const metadata: Metadata = {
  title: 'Projects',
  description: 'Create, inspect, and run Nix flake projects in your sandbox.',
};

export default function ProjectsPage() {
  return <ProjectsView />;
}
