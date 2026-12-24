import React from 'react';
import { CatalogDetailView } from '@/features/catalog/CatalogDetailView';

export default async function CatalogEntryPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  return <CatalogDetailView entryId={id} />;
}
