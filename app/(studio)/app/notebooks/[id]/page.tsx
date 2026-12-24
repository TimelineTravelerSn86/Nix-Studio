import React from 'react';
import { NotebookEditorView } from '@/features/notebooks/NotebookEditorView';

export default async function NotebookDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  return <NotebookEditorView notebookId={id} />;
}
