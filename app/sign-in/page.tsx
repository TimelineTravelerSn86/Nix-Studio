import React, { Suspense } from 'react';
import type { Metadata } from 'next';
import { SignInView } from '@/features/auth/SignInView';
import { getServerEnv } from '@/lib/env';

export const dynamic = 'force-dynamic';

export const metadata: Metadata = {
  title: 'Sign in',
  description: 'Sign in or start a temporary demo account on Nix Studio.',
  robots: { index: false, follow: false },
};

export default function SignInPage() {
  const { backendConfigured } = getServerEnv();
  return (
    <Suspense
      fallback={
        <div className="min-h-screen flex items-center justify-center bg-bg text-sm text-muted">
          Loading sign-in...
        </div>
      }
    >
      <SignInView backendConfigured={backendConfigured} />
    </Suspense>
  );
}
