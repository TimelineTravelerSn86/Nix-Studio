'use client';

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import * as Popover from '@radix-ui/react-popover';
import * as Dialog from '@radix-ui/react-dialog';
import {
  BookOpen,
  Clock,
  Cpu,
  FlaskConical,
  FolderGit2,
  GitCompare,
  Home,
  Keyboard,
  Library,
  LogOut,
  Menu,
  Network,
  PanelLeftClose,
  PanelLeftOpen,
  Search,
  Settings,
  Terminal,
  X,
} from 'lucide-react';
import { api } from '@/lib/api/client';
import { Logo } from '@/components/brand/Logo';
import { ThemeSwitch } from '@/components/ui/ThemeSwitch';
import { Button, StatusChip } from '@/components/ui/Primitives';
import { CommandPalette } from './CommandPalette';
import { formatTimeRemaining } from '@/lib/format/format';
import { isApiError } from '@/lib/api/errors';
import { isWorkspaceMember } from '@/lib/workspace/helpers';
import { useFeedback } from '@/components/providers/Providers';

const NAV_ITEMS = [
  { href: '/app', label: 'Home', icon: Home, exact: true },
  { href: '/app/notebooks', label: 'Notebooks', icon: BookOpen },
  { href: '/app/catalog', label: 'Catalog', icon: Library },
  { href: '/app/closures', label: 'Closures', icon: Network },
  { href: '/app/diff', label: 'Diff', icon: GitCompare },
  { href: '/app/projects', label: 'Projects', icon: FolderGit2 },
  { href: '/app/terminal', label: 'Terminal', icon: Terminal },
  { href: '/app/settings', label: 'Settings', icon: Settings },
];

export function StudioShell({
  children,
  backendConfigured,
}: {
  children: React.ReactNode;
  backendConfigured: boolean;
}) {
  const pathname = usePathname();
  const router = useRouter();
  const queryClient = useQueryClient();
  const { toast } = useFeedback();

  const [collapsed, setCollapsed] = useState(false);
  const [mobileOpen, setMobileOpen] = useState(false);
  const [paletteOpen, setPaletteOpen] = useState(false);
  const [shortcutsOpen, setShortcutsOpen] = useState(false);

  const meQuery = useQuery({
    queryKey: ['auth', 'me'],
    queryFn: api.getMe,
    retry: false,
    enabled: backendConfigured,
  });

  const runnerQuery = useQuery({
    queryKey: ['runner', 'status'],
    queryFn: api.getRunnerStatus,
    refetchInterval: 30_000,
    enabled: backendConfigured,
  });

  useEffect(() => {
    if (!backendConfigured) return;
    if (meQuery.error && isApiError(meQuery.error) && meQuery.error.status === 401) {
      router.replace(`/sign-in?next=${encodeURIComponent(pathname || '/app')}`);
    }
  }, [backendConfigured, meQuery.error, pathname, router]);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        setPaletteOpen((prev) => !prev);
      } else if (
        e.key === '?' &&
        !(e.target instanceof HTMLInputElement) &&
        !(e.target instanceof HTMLTextAreaElement) &&
        !(e.target as HTMLElement)?.closest('.cm-editor')
      ) {
        e.preventDefault();
        setShortcutsOpen((prev) => !prev);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, []);

  const handleCreateNotebook = async () => {
    try {
      const nb = await api.createNotebook({
        title: 'Untitled',
        cells: [{ kind: 'nix', source: 'let x = 2; in x * 21' }],
      });
      await queryClient.invalidateQueries({ queryKey: ['notebooks'] });
      router.push(`/app/notebooks/${nb.id}`);
    } catch (err) {
      toast({
        tone: 'danger',
        message: err instanceof Error ? err.message : 'Could not create notebook.',
      });
    }
  };

  const handleLogout = async () => {
    try {
      await api.logout();
      queryClient.clear();
      router.push('/');
    } catch {
      router.push('/');
    }
  };

  const me = meQuery.data;
  const user = me?.user;
  const runner = runnerQuery.data;
  const isBuiltin = me?.mode === 'open' || user?.kind === 'builtin';
  const isMember = isWorkspaceMember(user?.kind);
  const runsRealNix = Boolean(runner?.nix_available || isMember);

  const currentSection =
    NAV_ITEMS.find((item) =>
      item.exact ? pathname === item.href : pathname.startsWith(item.href),
    )?.label ?? 'Studio';

  if (!backendConfigured) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-bg px-4">
        <div
          role="alert"
          className="max-w-md rounded-[12px] border border-warning/50 bg-surface p-6 text-center space-y-3"
        >
          <StatusChip tone="warning">Back end not configured</StatusChip>
          <h1 className="font-display text-xl font-bold text-text">
            Back end not configured
          </h1>
          <p className="text-sm text-muted leading-relaxed">
            Set <code className="font-mono text-xs text-text">BACKEND_URL</code> to connect Nix
            Studio to its server.
          </p>
          <div className="pt-1">
            <Button asChild variant="secondary" size="sm">
              <Link href="/">Back to home</Link>
            </Button>
          </div>
        </div>
      </div>
    );
  }

  if (meQuery.isLoading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-bg text-muted text-sm">
        Loading workspace...
      </div>
    );
  }

  if (meQuery.error && isApiError(meQuery.error) && meQuery.error.status === 401) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-bg text-muted text-sm">
        Redirecting to sign-in...
      </div>
    );
  }

  const sidebarContent = (isMobile = false) => (
    <div className="flex h-full flex-col">
      <div
        className={`flex h-12 items-center border-b border-border px-3 ${
          collapsed && !isMobile ? 'justify-center' : 'justify-between'
        }`}
      >
        <Link href="/app" onClick={() => setMobileOpen(false)} className="rounded-[6px]">
          <Logo variant={collapsed && !isMobile ? 'mark' : 'lockup'} size={24} />
        </Link>
        {isMobile ? (
          <button
            type="button"
            aria-label="Close sidebar"
            onClick={() => setMobileOpen(false)}
            className="h-8 w-8 inline-flex items-center justify-center rounded-[6px] text-muted hover:text-text hover:bg-raised"
          >
            <X className="h-4 w-4" />
          </button>
        ) : (
          <button
            type="button"
            aria-label={collapsed ? 'Expand sidebar' : 'Collapse sidebar'}
            title={collapsed ? 'Expand sidebar' : 'Collapse sidebar'}
            onClick={() => setCollapsed((c) => !c)}
            className="h-7 w-7 inline-flex items-center justify-center rounded-[6px] text-muted hover:text-text hover:bg-raised cursor-pointer"
          >
            {collapsed ? (
              <PanelLeftOpen className="h-4 w-4" />
            ) : (
              <PanelLeftClose className="h-4 w-4" />
            )}
          </button>
        )}
      </div>

      <nav aria-label="Studio navigation" className="flex-1 overflow-y-auto px-2 py-3 space-y-0.5">
        {NAV_ITEMS.map((item) => {
          const Icon = item.icon;
          const active = item.exact
            ? pathname === item.href
            : pathname.startsWith(item.href);
          const isSettingsDivider = item.href === '/app/settings';
          return (
            <React.Fragment key={item.href}>
              {isSettingsDivider && (
                <div className="my-2 mx-2 border-t border-border/80" role="separator" />
              )}
              <Link
                href={item.href}
                onClick={() => setMobileOpen(false)}
                title={collapsed && !isMobile ? item.label : undefined}
                className={`group flex items-center justify-between gap-2 rounded-[7px] px-2.5 py-[7px] text-[13.5px] font-medium transition-colors whitespace-nowrap ${
                  active
                    ? 'bg-raised text-text shadow-[inset_0_1px_0_var(--panel-highlight)]'
                    : 'text-muted hover:text-text hover:bg-raised/55'
                } ${collapsed && !isMobile ? 'justify-center px-0' : ''}`}
              >
                <span className="flex items-center gap-2.5 min-w-0">
                  <Icon
                    className={`h-4 w-4 shrink-0 transition-colors ${
                      active ? 'text-brand' : 'text-muted group-hover:text-text'
                    }`}
                    strokeWidth={1.5}
                  />
                  {(!collapsed || isMobile) && <span className="truncate">{item.label}</span>}
                </span>
                {active && (!collapsed || isMobile) && (
                  <span
                    className="h-1.5 w-1.5 rounded-full bg-brand shrink-0"
                    aria-hidden="true"
                  />
                )}
              </Link>
            </React.Fragment>
          );
        })}
      </nav>

      <div className="border-t border-border p-2 space-y-1">
        {user && (
          <Link
            href="/app/settings"
            onClick={() => setMobileOpen(false)}
            title={collapsed && !isMobile ? `${user.name} (${user.kind === 'demo' ? 'Demo' : user.provider})` : undefined}
            className={`flex items-center gap-2.5 rounded-[8px] px-2 py-2 hover:bg-raised/70 transition-colors ${
              collapsed && !isMobile ? 'justify-center px-0' : ''
            }`}
          >
            <div className="relative flex h-7 w-7 shrink-0 items-center justify-center rounded-[7px] border border-border bg-raised font-display text-xs font-bold text-brand">
              {user.name.slice(0, 1).toUpperCase()}
              <span
                aria-hidden="true"
                className={`absolute -bottom-0.5 -end-0.5 h-2 w-2 rounded-full border border-surface ${
                  runsRealNix ? 'bg-success' : 'bg-violet'
                }`}
              />
            </div>
            {(!collapsed || isMobile) && (
              <div className="min-w-0 text-xs leading-tight">
                <div className="font-medium text-text truncate">{user.name}</div>
                <div className="mt-0.5 text-[11px] text-muted capitalize truncate">
                  {user.kind === 'demo' ? 'Demo account' : user.provider}
                </div>
              </div>
            )}
          </Link>
        )}
        <button
          type="button"
          onClick={() => setShortcutsOpen(true)}
          title="Keyboard shortcuts"
          className={`flex w-full items-center gap-2.5 rounded-[7px] px-2.5 py-1.5 text-xs text-muted hover:text-text hover:bg-raised/70 transition-colors cursor-pointer ${
            collapsed && !isMobile ? 'justify-center px-0' : ''
          }`}
        >
          <Keyboard className="h-4 w-4 shrink-0" strokeWidth={1.5} />
          {(!collapsed || isMobile) && (
            <span className="flex flex-1 items-center justify-between">
              <span>Shortcuts</span>
              <kbd className="rounded border border-border bg-bg px-1 py-px text-[10px] font-mono">
                ?
              </kbd>
            </span>
          )}
        </button>
        {!isBuiltin && (
          <button
            type="button"
            onClick={handleLogout}
            title="Sign out"
            className={`flex w-full items-center gap-2.5 rounded-[7px] px-2.5 py-1.5 text-xs text-muted hover:text-danger hover:bg-raised/70 transition-colors cursor-pointer ${
              collapsed && !isMobile ? 'justify-center px-0' : ''
            }`}
          >
            <LogOut className="h-4 w-4 shrink-0" strokeWidth={1.5} />
            {(!collapsed || isMobile) && <span>Sign out</span>}
          </button>
        )}
      </div>
    </div>
  );

  return (
    <div className="min-h-screen flex bg-bg text-text">
      {/* Desktop sidebar */}
      <aside
        className={`hidden min-[900px]:flex flex-col shrink-0 border-e border-border bg-surface/80 backdrop-blur-md sticky top-0 h-screen transition-[width] duration-150 ${
          collapsed ? 'w-[58px]' : 'w-[228px]'
        }`}
      >
        {sidebarContent(false)}
      </aside>

      {/* Mobile drawer */}
      {mobileOpen && (
        <div className="fixed inset-0 z-50 min-[900px]:hidden flex">
          <div
            className="fixed inset-0 bg-black/55 backdrop-blur-[2px]"
            onClick={() => setMobileOpen(false)}
            aria-hidden="true"
          />
          <aside className="relative z-10 w-[256px] max-w-[82vw] h-full bg-surface border-e border-border">
            {sidebarContent(true)}
          </aside>
        </div>
      )}

      <div className="flex-1 min-w-0 flex flex-col">
        {/* Top studio bar */}
        <header className="sticky top-0 z-30 flex h-12 items-center justify-between gap-3 border-b border-border bg-bg/85 backdrop-blur-md px-4">
          <div className="flex items-center gap-2.5 min-w-0">
            <button
              type="button"
              aria-label="Open navigation menu"
              onClick={() => setMobileOpen(true)}
              className="min-[900px]:hidden inline-flex h-8 w-8 items-center justify-center rounded-[6px] border border-border bg-surface text-text hover:border-border-strong transition-colors"
            >
              <Menu className="h-4 w-4" strokeWidth={1.5} />
            </button>
            <div className="flex items-center gap-2 text-[13px] min-w-0">
              <Link
                href="/app"
                className="hidden sm:inline text-muted hover:text-text transition-colors whitespace-nowrap"
              >
                Nix Studio
              </Link>
              <span className="hidden sm:inline text-border-strong" aria-hidden="true">
                /
              </span>
              <span className="font-medium text-text truncate">{currentSection}</span>
            </div>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={() => setPaletteOpen(true)}
              aria-label="Search and commands"
              className="inline-flex h-7 items-center gap-2 rounded-[7px] border border-border bg-surface/90 px-2.5 text-xs text-muted hover:text-text hover:border-border-strong hover:bg-raised transition-colors cursor-pointer"
            >
              <Search className="h-3.5 w-3.5" strokeWidth={1.5} />
              <span className="hidden sm:inline">Search</span>
              <kbd className="hidden sm:inline rounded border border-border bg-bg px-1 py-px text-[10px] font-mono">
                Ctrl K
              </kbd>
            </button>

            {(runner || isMember) && (
              <Popover.Root>
                <Popover.Trigger asChild>
                  <button
                    type="button"
                    className="cursor-pointer rounded-[6px] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-link"
                  >
                    <StatusChip
                      tone={runsRealNix ? 'success' : 'violet'}
                      icon={
                        runsRealNix ? (
                          <Cpu className="h-3 w-3" strokeWidth={1.5} />
                        ) : (
                          <FlaskConical className="h-3 w-3" strokeWidth={1.5} />
                        )
                      }
                    >
                      {runsRealNix ? 'Nix' : 'Simulated'}
                    </StatusChip>
                  </button>
                </Popover.Trigger>
                <Popover.Portal>
                  <Popover.Content
                    align="end"
                    sideOffset={8}
                    className="z-50 w-72 rounded-[12px] border border-border bg-surface p-4 text-xs shadow-2xl space-y-2.5 panel-surface outline-none focus:outline-none focus-visible:outline-none"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-display text-sm font-bold text-text">
                        Code runner
                      </span>
                      <span className="inline-flex items-center gap-1.5 text-[11px] font-mono text-muted">
                        <span
                          className={`h-1.5 w-1.5 rounded-full ${
                            runsRealNix ? 'bg-success nix-status-dot' : 'bg-violet'
                          }`}
                          aria-hidden="true"
                        />
                        {runsRealNix ? 'live nix' : 'simulated'}
                      </span>
                    </div>
                    <p className="text-muted leading-relaxed">
                      {isMember
                        ? 'Your signed-in account runs real Nix inside your workspace sandboxes.'
                        : runner?.nix_available
                          ? 'Real Nix evaluation is available on this server.'
                          : 'Demo account notebook cells are simulated. Demo accounts cannot use workspaces.'}
                    </p>
                    {runner && (
                      <dl className="grid grid-cols-2 gap-y-1.5 pt-2.5 border-t border-border tabular-nums">
                        <dt className="text-muted">Mode</dt>
                        <dd className="text-text font-mono text-end">{runner.mode}</dd>
                        <dt className="text-muted">Bash cells</dt>
                        <dd className="text-text text-end">
                          {runner.bash_enabled ? 'Enabled' : 'Disabled'}
                        </dd>
                        <dt className="text-muted">Sandbox</dt>
                        <dd className="text-text font-mono text-end">{runner.sandbox}</dd>
                        <dt className="text-muted">Queue</dt>
                        <dd className="text-text font-mono text-end">
                          {runner.active} active / {runner.waiting} waiting
                        </dd>
                      </dl>
                    )}
                  </Popover.Content>
                </Popover.Portal>
              </Popover.Root>
            )}

            <ThemeSwitch compact />
          </div>
        </header>

        {/* Demo expiry banner */}
        {user?.kind === 'demo' && user.expires_at && (
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-border bg-brand/[0.06] px-4 py-1.5 text-xs text-muted">
            <span className="inline-flex items-center gap-1.5">
              <Clock className="h-3.5 w-3.5 text-brand" strokeWidth={1.5} />
              <span>
                Demo account: expires in{' '}
                <strong className="text-text tabular-nums">
                  {formatTimeRemaining(user.expires_at)}
                </strong>
                . Notebooks and terminals are erased when it ends.
              </span>
            </span>
            <Link href="/app/settings" className="text-link hover:underline font-medium">
              Account details
            </Link>
          </div>
        )}

        <main id="main-content" className="studio-backdrop flex-1 min-w-0">
          {children}
        </main>
      </div>

      <CommandPalette
        open={paletteOpen}
        onOpenChange={setPaletteOpen}
        onCreateNotebook={handleCreateNotebook}
      />

      {/* Keyboard shortcuts dialog */}
      <Dialog.Root open={shortcutsOpen} onOpenChange={setShortcutsOpen}>
        <Dialog.Portal>
          <Dialog.Overlay className="fixed inset-0 z-50 bg-black/55 backdrop-blur-[2px]" />
          <Dialog.Content className="fixed left-1/2 top-1/2 z-50 w-[min(460px,calc(100vw-2rem))] -translate-x-1/2 -translate-y-1/2 rounded-[12px] border border-border bg-surface p-5 shadow-2xl panel-surface outline-none focus:outline-none focus-visible:outline-none">
            <div className="flex items-center justify-between mb-4">
              <Dialog.Title className="font-display text-lg font-bold text-text">
                Keyboard shortcuts
              </Dialog.Title>
              <Dialog.Close asChild>
                <Button variant="quiet" size="icon" aria-label="Close shortcuts">
                  <X className="h-4 w-4" strokeWidth={1.5} />
                </Button>
              </Dialog.Close>
            </div>
            <div className="space-y-4 text-sm">
              <div>
                <h3 className="text-xs font-medium text-muted mb-2">Global</h3>
                <dl className="space-y-1.5">
                  <div className="flex justify-between">
                    <dt className="text-text">Command palette</dt>
                    <dd className="font-mono text-xs text-muted">Ctrl / ⌘ + K</dd>
                  </div>
                  <div className="flex justify-between">
                    <dt className="text-text">Shortcut sheet</dt>
                    <dd className="font-mono text-xs text-muted">?</dd>
                  </div>
                </dl>
              </div>
              <div>
                <h3 className="text-xs font-medium text-muted mb-2">Notebook editor</h3>
                <dl className="space-y-1.5">
                  <div className="flex justify-between">
                    <dt className="text-text">Run cell</dt>
                    <dd className="font-mono text-xs text-muted">Ctrl / ⌘ + Enter</dd>
                  </div>
                  <div className="flex justify-between">
                    <dt className="text-text">Run cell and select next</dt>
                    <dd className="font-mono text-xs text-muted">Shift + Enter</dd>
                  </div>
                  <div className="flex justify-between">
                    <dt className="text-text">Save now</dt>
                    <dd className="font-mono text-xs text-muted">Ctrl / ⌘ + S</dd>
                  </div>
                  <div className="flex justify-between">
                    <dt className="text-text">Leave editor (command mode)</dt>
                    <dd className="font-mono text-xs text-muted">Esc</dd>
                  </div>
                  <div className="flex justify-between">
                    <dt className="text-text">Select previous / next cell</dt>
                    <dd className="font-mono text-xs text-muted">J / K or arrows</dd>
                  </div>
                  <div className="flex justify-between">
                    <dt className="text-text">Add cell above / below</dt>
                    <dd className="font-mono text-xs text-muted">A / B</dd>
                  </div>
                  <div className="flex justify-between">
                    <dt className="text-text">Change cell to Markdown / Nix</dt>
                    <dd className="font-mono text-xs text-muted">M / Y</dd>
                  </div>
                  <div className="flex justify-between">
                    <dt className="text-text">Delete selected cell</dt>
                    <dd className="font-mono text-xs text-muted">D D</dd>
                  </div>
                </dl>
              </div>
            </div>
          </Dialog.Content>
        </Dialog.Portal>
      </Dialog.Root>
    </div>
  );
}
