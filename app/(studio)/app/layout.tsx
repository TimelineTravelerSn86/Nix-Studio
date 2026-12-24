import React from 'react';
import type { Metadata } from 'next';
import { StudioShell } from '@/components/shell/StudioShell';
import { siteConfig } from '@/content/site';

export const metadata: Metadata = {
  title: 'Studio',
  robots: { index: false, follow: false },
};

export default function StudioLayout({ children }: { children: React.ReactNode }) {
  return <StudioShell isMockMode={siteConfig.isMockMode}>{children}</StudioShell>;
}
