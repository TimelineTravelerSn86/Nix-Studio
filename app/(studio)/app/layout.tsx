import React from 'react';
import type { Metadata } from 'next';
import { StudioShell } from '@/components/shell/StudioShell';
import { getServerEnv } from '@/lib/env';

export const dynamic = 'force-dynamic';

export const metadata: Metadata = {
  title: 'Studio',
  robots: { index: false, follow: false },
};

export default function StudioLayout({ children }: { children: React.ReactNode }) {
  const { backendConfigured } = getServerEnv();
  return <StudioShell backendConfigured={backendConfigured}>{children}</StudioShell>;
}
