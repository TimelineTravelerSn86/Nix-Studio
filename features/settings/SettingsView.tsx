'use client';

import React, { useState } from 'react';
import { useRouter } from 'next/navigation';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import * as Tabs from '@radix-ui/react-tabs';
import * as Dialog from '@radix-ui/react-dialog';
import {
  AlertTriangle,
  KeyRound,
  Monitor,
  Plus,
  ShieldCheck,
  Trash2,
  User,
} from 'lucide-react';
import { api } from '@/lib/api/client';
import {
  formatRelativeTime,
  formatTimeRemaining,
  formatUnixSeconds,
} from '@/lib/format/format';
import type { ErasedOut, NewTokenOut } from '@/lib/api/types';
import {
  Button,
  CopyButton,
  ErrorState,
  Input,
  Skeleton,
  StatusChip,
} from '@/components/ui/Primitives';
import { useFeedback } from '@/components/providers/Providers';

const SCOPE_OPTIONS = [
  {
    id: 'read',
    label: 'read',
    description: 'Read notebooks, catalog entries, closures, diffs and search results.',
  },
  {
    id: 'write',
    label: 'write',
    description: 'Create, edit, import and delete notebooks and cells.',
  },
  {
    id: 'run',
    label: 'run',
    description: 'Execute Nix and Bash cells and use terminal sessions.',
  },
];

export function SettingsView() {
  const router = useRouter();
  const queryClient = useQueryClient();
  const { toast } = useFeedback();

  const meQuery = useQuery({ queryKey: ['auth', 'me'], queryFn: api.getMe });
  const isBuiltin = meQuery.data?.mode === 'open' || meQuery.data?.user.kind === 'builtin';
  const isMember = meQuery.data?.user.kind === 'member';

  const sessionsQuery = useQuery({
    queryKey: ['auth', 'sessions'],
    queryFn: api.listSessions,
    enabled: Boolean(meQuery.data) && !isBuiltin,
  });

  const tokensQuery = useQuery({
    queryKey: ['auth', 'tokens'],
    queryFn: api.listTokens,
    enabled: Boolean(meQuery.data) && isMember,
  });

  // Delete account state
  const [deleteDialogOpen, setDeleteDialogOpen] = useState(false);
  const [confirmName, setConfirmName] = useState('');
  const [deleting, setDeleting] = useState(false);
  const [erasedResult, setErasedResult] = useState<ErasedOut | null>(null);

  // Create API token state
  const [tokenName, setTokenName] = useState('');
  const [tokenScopes, setTokenScopes] = useState<string[]>(['read']);
  const [tokenTtlDays, setTokenTtlDays] = useState(90);
  const [creatingToken, setCreatingToken] = useState(false);
  const [tokenError, setTokenError] = useState<string | null>(null);
  const [createdToken, setCreatedToken] = useState<NewTokenOut | null>(null);
  const [revokeTokenId, setRevokeTokenId] = useState<{ id: string; name: string } | null>(null);

  const user = meQuery.data?.user;

  const handleRevokeSession = async (sessionId: string) => {
    try {
      await api.revokeSession(sessionId);
      await queryClient.invalidateQueries({ queryKey: ['auth', 'sessions'] });
      toast({ tone: 'success', message: 'Session revoked.' });
    } catch (err) {
      toast({
        tone: 'danger',
        message: err instanceof Error ? err.message : 'Could not revoke session.',
      });
    }
  };

  const handleToggleScope = (scopeId: string) => {
    setTokenScopes((prev) =>
      prev.includes(scopeId) ? prev.filter((s) => s !== scopeId) : [...prev, scopeId],
    );
  };

  const handleCreateToken = async (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = tokenName.trim();
    if (!trimmed) {
      setTokenError('Enter a name for the token.');
      return;
    }
    if (tokenScopes.length === 0) {
      setTokenError('Choose at least one scope.');
      return;
    }
    const ttl = Math.max(1, Math.min(365, Math.round(Number(tokenTtlDays) || 90)));
    setTokenError(null);
    setCreatingToken(true);
    try {
      const res = await api.createToken({
        name: trimmed,
        scopes: tokenScopes,
        ttl_days: ttl,
      });
      setCreatedToken(res);
      setTokenName('');
      setTokenScopes(['read']);
      setTokenTtlDays(90);
      await queryClient.invalidateQueries({ queryKey: ['auth', 'tokens'] });
      toast({ tone: 'success', message: 'API token created. Save it now.' });
    } catch (err) {
      setTokenError(err instanceof Error ? err.message : 'Could not create API token.');
    } finally {
      setCreatingToken(false);
    }
  };

  const handleRevokeToken = async () => {
    if (!revokeTokenId) return;
    try {
      await api.revokeToken(revokeTokenId.id);
      await queryClient.invalidateQueries({ queryKey: ['auth', 'tokens'] });
      toast({ tone: 'success', message: `Revoked token "${revokeTokenId.name}".` });
    } catch (err) {
      toast({
        tone: 'danger',
        message: err instanceof Error ? err.message : 'Could not revoke token.',
      });
    } finally {
      setRevokeTokenId(null);
    }
  };

  const handleDeleteAccount = async () => {
    if (!user || confirmName.trim() !== user.name) return;
    setDeleting(true);
    try {
      const erased = await api.deleteMe();
      setErasedResult(erased);
      queryClient.clear();
    } catch (err) {
      toast({
        tone: 'danger',
        message: err instanceof Error ? err.message : 'Could not delete account.',
      });
    } finally {
      setDeleting(false);
    }
  };

  if (meQuery.isLoading) {
    return (
      <div className="mx-auto max-w-[820px] px-4 py-8 space-y-4">
        <Skeleton className="h-8 w-40" />
        <Skeleton className="h-44 w-full" />
      </div>
    );
  }

  if (meQuery.error || !user) {
    return (
      <div className="mx-auto max-w-[820px] px-4 py-8">
        <ErrorState
          message={meQuery.error instanceof Error ? meQuery.error.message : 'Could not load account details.'}
          onRetry={() => meQuery.refetch()}
        />
      </div>
    );
  }

  if (erasedResult) {
    return (
      <div className="mx-auto max-w-[640px] px-4 py-12 space-y-4">
        <div className="panel-surface rounded-[14px] border border-border p-6 space-y-4">
          <div className="flex items-center gap-2.5 text-success">
            <ShieldCheck className="h-5 w-5" />
            <h1 className="font-display text-xl font-bold text-text">Account deleted</h1>
          </div>
          <p className="text-sm text-muted">
            Your account and associated data have been erased from this server:
          </p>
          <dl className="grid grid-cols-2 gap-2 rounded-[8px] border border-border bg-bg p-3 text-sm tabular-nums">
            {Object.entries(erasedResult.erased).map(([key, count]) => (
              <React.Fragment key={key}>
                <dt className="text-muted capitalize">{key.replace(/_/g, ' ')}</dt>
                <dd className="text-end font-mono text-text">{count}</dd>
              </React.Fragment>
            ))}
          </dl>
          <Button variant="primary" onClick={() => router.push('/')}>
            Return home
          </Button>
        </div>
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-[820px] px-4 py-8 space-y-6">
      <header className="space-y-1.5">
        <div className="text-[11px] font-mono uppercase tracking-[0.14em] text-muted">
          Account
        </div>
        <h1 className="font-display text-3xl sm:text-4xl font-bold tracking-[-0.03em] text-text leading-[1.1]">
          Settings
        </h1>
        <p className="text-sm text-muted">
          Manage your account, active sessions and personal API tokens.
        </p>
      </header>

      <Tabs.Root defaultValue="account" className="space-y-5">
        <Tabs.List
          aria-label="Settings sections"
          className="flex items-center gap-1 border-b border-border overflow-x-auto"
        >
          <Tabs.Trigger
            value="account"
            className="inline-flex items-center gap-2 border-b-2 border-transparent px-3.5 py-2 text-sm font-medium text-muted data-[state=active]:border-brand data-[state=active]:text-text hover:text-text whitespace-nowrap cursor-pointer"
          >
            <User className="h-4 w-4" />
            Account
          </Tabs.Trigger>
          {!isBuiltin && (
            <Tabs.Trigger
              value="sessions"
              className="inline-flex items-center gap-2 border-b-2 border-transparent px-3.5 py-2 text-sm font-medium text-muted data-[state=active]:border-brand data-[state=active]:text-text hover:text-text whitespace-nowrap cursor-pointer"
            >
              <Monitor className="h-4 w-4" />
              Sessions
            </Tabs.Trigger>
          )}
          <Tabs.Trigger
            value="tokens"
            className="inline-flex items-center gap-2 border-b-2 border-transparent px-3.5 py-2 text-sm font-medium text-muted data-[state=active]:border-brand data-[state=active]:text-text hover:text-text whitespace-nowrap cursor-pointer"
          >
            <KeyRound className="h-4 w-4" />
            API tokens
          </Tabs.Trigger>
        </Tabs.List>

        {/* Account tab */}
        <Tabs.Content value="account" className="space-y-6">
          <section className="panel-surface rounded-[14px] border border-border p-5 space-y-4">
            <div className="flex flex-wrap items-center gap-4">
              {user.avatar_url ? (
                /* eslint-disable-next-line @next/next/no-img-element */
                <img
                  src={user.avatar_url}
                  alt={user.name}
                  referrerPolicy="no-referrer"
                  className="h-14 w-14 rounded-[12px] border border-border object-cover"
                />
              ) : (
                <div className="flex h-14 w-14 items-center justify-center rounded-[12px] border border-border bg-raised font-display text-xl font-bold text-brand">
                  {user.name.slice(0, 1).toUpperCase()}
                </div>
              )}
              <div className="min-w-0">
                <div className="flex flex-wrap items-center gap-2">
                  <h2 className="font-display text-lg font-bold text-text">
                    {user.name}
                  </h2>
                  <StatusChip tone={user.kind === 'demo' ? 'brand' : 'muted'}>
                    {user.kind === 'demo'
                      ? 'Demo account'
                      : user.kind === 'builtin'
                        ? 'Open mode'
                        : 'Member'}
                  </StatusChip>
                </div>
                {user.email && <p className="text-sm text-muted">{user.email}</p>}
              </div>
            </div>

            <dl className="grid grid-cols-1 sm:grid-cols-2 gap-3 border-t border-border pt-4 text-sm">
              <div>
                <dt className="text-xs text-muted">Provider</dt>
                <dd className="text-text capitalize mt-0.5">{user.provider}</dd>
              </div>
              <div>
                <dt className="text-xs text-muted">Joined</dt>
                <dd className="text-text mt-0.5 tabular-nums">
                  {formatUnixSeconds(user.created_at)}
                </dd>
              </div>
              {user.expires_at && (
                <div className="sm:col-span-2">
                  <dt className="text-xs text-muted">Demo expires</dt>
                  <dd className="text-text mt-0.5 tabular-nums">
                    {formatUnixSeconds(user.expires_at)} ({formatTimeRemaining(user.expires_at)} left).
                    Notebooks and terminals are erased when it expires.
                  </dd>
                </div>
              )}
            </dl>
          </section>

          {!isBuiltin && (
            <section className="panel-surface rounded-[14px] border border-danger/30 p-5 space-y-3">
              <h2 className="font-display text-base font-bold text-text">
                Delete account
              </h2>
              <p className="text-sm text-muted">
                Deleting your account permanently removes your notebooks, cells, sessions,
                API tokens and any open terminals.
              </p>
              <Button
                variant="danger"
                size="sm"
                onClick={() => {
                  setConfirmName('');
                  setDeleteDialogOpen(true);
                }}
              >
                <Trash2 className="h-3.5 w-3.5" />
                Delete account
              </Button>
            </section>
          )}
        </Tabs.Content>

        {/* Sessions tab */}
        {!isBuiltin && (
          <Tabs.Content value="sessions" className="space-y-4">
            {sessionsQuery.isLoading ? (
              <Skeleton className="h-32 w-full" />
            ) : sessionsQuery.error ? (
              <ErrorState
                message={
                  sessionsQuery.error instanceof Error
                    ? sessionsQuery.error.message
                    : 'Could not load active sessions.'
                }
                onRetry={() => sessionsQuery.refetch()}
              />
            ) : (
              <div className="panel-surface rounded-[14px] border border-border divide-y divide-border overflow-hidden">
                {(sessionsQuery.data ?? []).map((session) => (
                  <div
                    key={session.id}
                    className="flex flex-wrap items-center justify-between gap-3 p-4"
                  >
                    <div className="min-w-0 space-y-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="text-sm font-medium text-text break-words">
                          {session.agent || 'Browser session'}
                        </span>
                        {session.current && (
                          <StatusChip tone="success">This device</StatusChip>
                        )}
                      </div>
                      <p className="text-xs text-muted tabular-nums">
                        Last seen {formatRelativeTime(session.last_seen_at)} · expires{' '}
                        {formatUnixSeconds(session.expires_at)}
                      </p>
                    </div>
                    <Button
                      variant="danger"
                      size="sm"
                      onClick={() => handleRevokeSession(session.id)}
                    >
                      Revoke
                    </Button>
                  </div>
                ))}
                {(sessionsQuery.data ?? []).length === 0 && (
                  <p className="p-5 text-sm text-muted">No active sessions found.</p>
                )}
              </div>
            )}
          </Tabs.Content>
        )}

        {/* API tokens tab */}
        <Tabs.Content value="tokens" className="space-y-5">
          {!isMember ? (
            <div className="panel-surface rounded-[14px] border border-border p-5 space-y-2">
              <h2 className="font-display text-base font-bold text-text">
                API tokens need a signed-in member account
              </h2>
              <p className="text-sm text-muted">
                Demo accounts and open-mode sessions cannot create personal API tokens.
                Sign in with an identity provider to generate scoped tokens for scripts and CI.
              </p>
            </div>
          ) : (
            <>
              {createdToken && (
                <div
                  role="status"
                  className="rounded-[14px] border border-brand/35 bg-brand/[0.06] p-5 space-y-3"
                >
                  <div className="flex items-start gap-2.5">
                    <AlertTriangle className="h-5 w-5 text-brand shrink-0 mt-0.5" />
                    <div className="space-y-1">
                      <h2 className="font-display text-base font-bold text-text">
                        Save your new token now
                      </h2>
                      <p className="text-sm text-muted">
                        This is the only time the full secret will be shown. It is not
                        stored in your browser or logs.
                      </p>
                    </div>
                  </div>
                  <div className="flex flex-wrap items-center gap-2 rounded-[8px] border border-border bg-bg p-3">
                    <code className="flex-1 min-w-0 break-all font-mono text-xs text-text">
                      {createdToken.token}
                    </code>
                    <CopyButton value={createdToken.token} label="Copy" />
                  </div>
                  <Button
                    variant="secondary"
                    size="sm"
                    onClick={() => setCreatedToken(null)}
                  >
                    I have saved it
                  </Button>
                </div>
              )}

              <form
                onSubmit={handleCreateToken}
                className="panel-surface rounded-[14px] border border-border p-5 space-y-4"
              >
                <h2 className="font-display text-base font-bold text-text">
                  Create API token
                </h2>
                <div className="grid grid-cols-1 sm:grid-cols-[1fr_140px] gap-3">
                  <div>
                    <label
                      htmlFor="token-name"
                      className="block text-xs font-medium text-text mb-1"
                    >
                      Name
                    </label>
                    <Input
                      id="token-name"
                      value={tokenName}
                      onChange={(e) => setTokenName(e.target.value)}
                      placeholder="CI export script"
                      maxLength={80}
                    />
                  </div>
                  <div>
                    <label
                      htmlFor="token-ttl"
                      className="block text-xs font-medium text-text mb-1"
                    >
                      Lifetime (days)
                    </label>
                    <Input
                      id="token-ttl"
                      type="number"
                      min={1}
                      max={365}
                      value={tokenTtlDays}
                      onChange={(e) => setTokenTtlDays(Number(e.target.value))}
                    />
                  </div>
                </div>

                <fieldset className="space-y-2">
                  <legend className="text-xs font-medium text-text">Scopes</legend>
                  <div className="space-y-2">
                    {SCOPE_OPTIONS.map((scope) => {
                      const checked = tokenScopes.includes(scope.id);
                      return (
                        <label
                          key={scope.id}
                          className="flex items-start gap-2.5 rounded-[8px] border border-border bg-bg/60 px-3 py-2 cursor-pointer hover:border-border-strong"
                        >
                          <input
                            type="checkbox"
                            checked={checked}
                            onChange={() => handleToggleScope(scope.id)}
                            className="mt-1 h-4 w-4 accent-[var(--brand-fill)]"
                          />
                          <div className="text-xs">
                            <div className="font-mono font-semibold text-text">
                              {scope.label}
                            </div>
                            <div className="text-muted">{scope.description}</div>
                          </div>
                        </label>
                      );
                    })}
                  </div>
                </fieldset>

                {tokenError && <p className="text-xs text-danger">{tokenError}</p>}

                <Button variant="primary" size="sm" type="submit" disabled={creatingToken}>
                  <Plus className="h-3.5 w-3.5" />
                  {creatingToken ? 'Creating...' : 'Create token'}
                </Button>
              </form>

              <section className="panel-surface rounded-[14px] border border-border divide-y divide-border overflow-hidden">
                {tokensQuery.isLoading ? (
                  <div className="p-4">
                    <Skeleton className="h-16 w-full" />
                  </div>
                ) : tokensQuery.error ? (
                  <div className="p-4">
                    <ErrorState
                      message={
                        tokensQuery.error instanceof Error
                          ? tokensQuery.error.message
                          : 'Could not load API tokens.'
                      }
                      onRetry={() => tokensQuery.refetch()}
                    />
                  </div>
                ) : (tokensQuery.data ?? []).length === 0 ? (
                  <p className="p-5 text-sm text-muted">No API tokens created yet.</p>
                ) : (
                  (tokensQuery.data ?? []).map((tok) => (
                    <div
                      key={tok.id}
                      className="flex flex-wrap items-center justify-between gap-3 p-4"
                    >
                      <div className="min-w-0 space-y-1">
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="text-sm font-medium text-text">{tok.name}</span>
                          <code className="font-mono text-xs text-muted">…{tok.hint}</code>
                        </div>
                        <div className="flex flex-wrap items-center gap-1.5">
                          {tok.scopes.map((s) => (
                            <StatusChip key={s} tone="link">
                              {s}
                            </StatusChip>
                          ))}
                        </div>
                        <p className="text-xs text-muted tabular-nums">
                          Last used{' '}
                          {tok.last_used_at ? formatRelativeTime(tok.last_used_at) : 'never'} ·
                          expires {formatUnixSeconds(tok.expires_at)}
                        </p>
                      </div>
                      <Button
                        variant="danger"
                        size="sm"
                        onClick={() => setRevokeTokenId({ id: tok.id, name: tok.name })}
                      >
                        Revoke
                      </Button>
                    </div>
                  ))
                )}
              </section>
            </>
          )}
        </Tabs.Content>
      </Tabs.Root>

      {/* Delete account confirmation dialog */}
      <Dialog.Root open={deleteDialogOpen} onOpenChange={setDeleteDialogOpen}>
        <Dialog.Portal>
          <Dialog.Overlay className="fixed inset-0 z-50 bg-black/55 backdrop-blur-[2px]" />
          <Dialog.Content className="panel-surface fixed left-1/2 top-1/2 z-50 w-[min(440px,calc(100vw-2rem))] -translate-x-1/2 -translate-y-1/2 rounded-[14px] border border-danger/35 bg-surface p-5 shadow-2xl outline-none focus:outline-none focus-visible:outline-none">
            <Dialog.Title className="font-display text-lg font-bold text-text">
              Delete account
            </Dialog.Title>
            <Dialog.Description className="mt-1.5 text-sm text-muted">
              This action cannot be undone. Type{' '}
              <strong className="text-text">{user.name}</strong> to confirm.
            </Dialog.Description>
            <div className="mt-4 space-y-3">
              <Input
                value={confirmName}
                onChange={(e) => setConfirmName(e.target.value)}
                placeholder={user.name}
                aria-label="Confirm your display name"
              />
              <div className="flex justify-end gap-2">
                <Dialog.Close asChild>
                  <Button variant="secondary" size="sm">
                    Cancel
                  </Button>
                </Dialog.Close>
                <Button
                  variant="danger"
                  size="sm"
                  disabled={confirmName.trim() !== user.name || deleting}
                  onClick={handleDeleteAccount}
                >
                  {deleting ? 'Deleting...' : 'Delete permanently'}
                </Button>
              </div>
            </div>
          </Dialog.Content>
        </Dialog.Portal>
      </Dialog.Root>

      {/* Revoke token confirmation dialog */}
      <Dialog.Root
        open={Boolean(revokeTokenId)}
        onOpenChange={(open) => !open && setRevokeTokenId(null)}
      >
        <Dialog.Portal>
          <Dialog.Overlay className="fixed inset-0 z-50 bg-black/55 backdrop-blur-[2px]" />
          <Dialog.Content className="panel-surface fixed left-1/2 top-1/2 z-50 w-[min(400px,calc(100vw-2rem))] -translate-x-1/2 -translate-y-1/2 rounded-[14px] border border-danger/35 bg-surface p-5 shadow-2xl outline-none focus:outline-none focus-visible:outline-none">
            <Dialog.Title className="font-display text-lg font-bold text-text">
              Revoke API token
            </Dialog.Title>
            <Dialog.Description className="mt-1.5 text-sm text-muted">
              Scripts using <strong className="text-text">{revokeTokenId?.name}</strong>{' '}
              will stop working immediately.
            </Dialog.Description>
            <div className="mt-4 flex justify-end gap-2">
              <Dialog.Close asChild>
                <Button variant="secondary" size="sm">
                  Cancel
                </Button>
              </Dialog.Close>
              <Button variant="danger" size="sm" onClick={handleRevokeToken}>
                Revoke token
              </Button>
            </div>
          </Dialog.Content>
        </Dialog.Portal>
      </Dialog.Root>
    </div>
  );
}
