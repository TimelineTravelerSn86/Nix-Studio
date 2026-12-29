import React from 'react';
import type { Metadata } from 'next';
import { SharedNotebookView } from '@/features/notebooks/SharedNotebookView';

export const dynamic = 'force-dynamic';

export const metadata: Metadata = {
  title: 'Shared notebook',
  description: 'Read-only shared Nix Studio notebook.',
};

export default async function SharedNotebookPage({
  params,
}: {
  params: Promise<{ token: string }>;
}) {
  const { token } = await params;
  return <SharedNotebookView token={token} />;
}
