import React from 'react';
import { PublicHeader } from '@/components/shell/PublicHeader';
import { PublicFooter } from '@/components/shell/PublicFooter';

export default function MarketingLayout({ children }: { children: React.ReactNode }) {
  return (
    <div className="min-h-screen flex flex-col bg-bg text-text">
      <PublicHeader />
      <main id="main-content" className="flex-1">
        {children}
      </main>
      <PublicFooter />
    </div>
  );
}
