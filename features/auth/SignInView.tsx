'use client';

import React, { useEffect, useState } from 'react';
import { useRouter, useSearchParams } from 'next/navigation';
import Link from 'next/link';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { AlertCircle, Github, KeyRound, Play, ArrowLeft } from 'lucide-react';
import { api } from '@/lib/api/client';
import { Logo } from '@/components/brand/Logo';
import { MiniGraph } from '@/components/brand/MiniGraph';
import { Button, Input, StatusChip } from '@/components/ui/Primitives';
import { formatTtl, safeNextPath } from '@/lib/format/format';
import { isApiError } from '@/lib/api/errors';

const AUTH_ERRORS: Record<string, string> = {
  denied: 'Sign-in was cancelled.',
  invalid: 'That sign-in expired. Please try again.',
  provider: 'The provider did not respond. Please try again.',
};

export function SignInView({ backendConfigured }: { backendConfigured: boolean }) {
  const router = useRouter();
  const searchParams = useSearchParams();
  const queryClient = useQueryClient();

  const nextPath = safeNextPath(searchParams.get('next'), '/app');
  const authErrorCode = searchParams.get('auth_error');
  const wantsDemo = searchParams.get('demo') === '1';

  const [password, setPassword] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(
    authErrorCode ? AUTH_ERRORS[authErrorCode] ?? 'Sign-in failed. Please try again.' : null,
  );

  const providersQuery = useQuery({
    queryKey: ['auth', 'providers'],
    queryFn: api.getProviders,
    enabled: backendConfigured,
  });

  useEffect(() => {
    if (!backendConfigured) return;
    // If already signed in, jump straight to studio
    api
      .getMe()
      .then(() => router.replace(nextPath))
      .catch(() => {});
  }, [backendConfigured, nextPath, router]);

  const handleOAuth = (loginUrl: string) => {
    const sep = loginUrl.includes('?') ? '&' : '?';
    window.location.assign(`${loginUrl}${sep}redirect=${encodeURIComponent(nextPath)}`);
  };

  const handleDemo = async (e?: React.FormEvent) => {
    e?.preventDefault();
    setErrorMsg(null);
    setSubmitting(true);
    try {
      await api.startDemo(password || undefined);
      await queryClient.invalidateQueries({ queryKey: ['auth', 'me'] });
      router.push(nextPath);
    } catch (err) {
      if (isApiError(err)) {
        setErrorMsg(err.message);
      } else {
        setErrorMsg('Could not start a demo account. Please try again.');
      }
      setSubmitting(false);
    }
  };

  const data = providersQuery.data;

  return (
    <div className="min-h-screen flex flex-col lg:flex-row bg-bg">
      {/* Left calm panel with graph motif */}
      <div className="hero-backdrop hidden lg:flex lg:w-[44%] flex-col justify-between border-e border-border bg-surface/70 p-10">
        <Link href="/" className="self-start">
          <Logo variant="lockup" size={28} />
        </Link>

        <div className="space-y-6 max-w-sm">
          <MiniGraph className="scale-110 origin-left" />
          <h1 className="font-display text-3xl font-bold tracking-[-0.02em] text-text leading-tight">
            See what <span className="text-brand">Nix hides.</span>
          </h1>
          <p className="text-sm text-muted leading-relaxed">
            Same result every time, and see why. Signed-in Google and GitHub accounts run real Nix
            in isolated sandboxes; demo accounts are simulated and cannot use workspaces.
          </p>
        </div>

        <p className="text-xs text-muted">
          Built on Arche. Independent open-source project.
        </p>
      </div>

      {/* Right auth card */}
      <main id="main-content" className="flex-1 flex flex-col items-center justify-center px-4 py-12">
        <div className="w-full max-w-[420px] space-y-6">
          <div className="flex items-center justify-between">
            <Link
              href="/"
              className="inline-flex items-center gap-1.5 text-sm text-muted hover:text-text"
            >
              <ArrowLeft className="h-4 w-4" />
              Back to home
            </Link>
            {!backendConfigured && <StatusChip tone="warning">Back end not configured</StatusChip>}
          </div>

          <div className="panel-surface rounded-[12px] border border-border bg-surface p-6 sm:p-7 space-y-5 shadow-[0_18px_50px_-24px_rgba(0,0,0,0.45)]">
            <div>
              <div className="lg:hidden mb-4">
                <Logo variant="lockup" size={26} />
              </div>
              <h2 className="font-display text-2xl font-bold tracking-[-0.02em] text-text">
                Sign in to Nix Studio
              </h2>
              <p className="mt-1 text-sm text-muted">
                Choose a provider or start a temporary demo account.
              </p>
            </div>

            {errorMsg && (
              <div
                role="alert"
                className="flex items-start gap-2 rounded-[8px] border border-danger/30 bg-danger/[0.06] px-3 py-2.5 text-sm text-danger"
              >
                <AlertCircle className="h-4 w-4 mt-0.5 shrink-0" />
                <span>{errorMsg}</span>
              </div>
            )}

            {!backendConfigured ? (
              <div
                role="alert"
                className="flex items-start gap-2 rounded-[8px] border border-warning/30 bg-warning/[0.06] px-3 py-3 text-sm text-warning"
              >
                <AlertCircle className="h-4 w-4 mt-0.5 shrink-0" />
                <span>
                  Back end not configured. Set <code className="font-mono text-xs">BACKEND_URL</code>{' '}
                  to connect Nix Studio to its server.
                </span>
              </div>
            ) : providersQuery.isLoading ? (
              <div className="py-6 text-center text-sm text-muted">Checking sign-in options...</div>
            ) : providersQuery.isError ? (
              <div role="alert" className="text-sm text-danger space-y-1">
                {isApiError(providersQuery.error) ? (
                  <>
                    <p>
                      The sign-in endpoint returned HTTP {providersQuery.error.status}:{' '}
                      {providersQuery.error.message}
                    </p>
                    {providersQuery.error.status === 401 && (
                      <p className="text-xs text-muted">
                        Check that <code className="font-mono">BACKEND_URL</code> points to your
                        Nix Studio API server rather than another service running on port 8000.
                      </p>
                    )}
                  </>
                ) : (
                  <p>Could not reach the sign-in endpoint. Check that the server is running.</p>
                )}
              </div>
            ) : (
              <div className="space-y-4">
                {data && data.providers.length > 0 && (
                  <div className="space-y-2">
                    {data.providers.map((provider) => (
                      <Button
                        key={provider.id}
                        variant={wantsDemo ? 'secondary' : 'primary'}
                        size="lg"
                        className="w-full"
                        onClick={() => handleOAuth(provider.login_url)}
                      >
                        {provider.id === 'github' && <Github className="h-4 w-4" />}
                        <span>Continue with {provider.label}</span>
                      </Button>
                    ))}
                  </div>
                )}

                {data?.demo.enabled && (
                  <form
                    onSubmit={handleDemo}
                    className={`space-y-3 ${
                      data.providers.length > 0 ? 'pt-4 border-t border-border' : ''
                    }`}
                  >
                    {data.demo.needs_password && (
                      <div>
                        <label
                          htmlFor="demo-password"
                          className="block text-xs font-medium text-text mb-1.5"
                        >
                          Demo password
                        </label>
                        <div className="relative">
                          <KeyRound className="h-4 w-4 text-muted absolute start-3 top-1/2 -translate-y-1/2" />
                          <Input
                            id="demo-password"
                            type="password"
                            required
                            value={password}
                            onChange={(e) => setPassword(e.target.value)}
                            placeholder="Enter server demo password"
                            className="ps-9"
                          />
                        </div>
                      </div>
                    )}

                    <Button
                      type="submit"
                      variant={wantsDemo || data.providers.length === 0 ? 'primary' : 'secondary'}
                      size="lg"
                      disabled={submitting}
                      className="w-full"
                    >
                      <Play className="h-4 w-4" />
                      <span>{submitting ? 'Starting demo...' : 'Start a demo'}</span>
                    </Button>
                    <p className="text-xs text-muted leading-relaxed">
                      No email required. Demo notebook cells are simulated, demo accounts cannot use
                      workspaces, and all data is erased after {formatTtl(data.demo.ttl)}.
                    </p>
                  </form>
                )}
              </div>
            )}
          </div>
        </div>
      </main>
    </div>
  );
}
