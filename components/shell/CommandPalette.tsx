'use client';

import React, { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import { useTheme } from 'next-themes';
import { Command } from 'cmdk';
import * as Dialog from '@radix-ui/react-dialog';
import {
  BookOpen,
  FilePlus2,
  GitCompare,
  Home,
  Library,
  Monitor,
  Moon,
  Network,
  Search,
  Settings,
  Sun,
  Terminal,
  FolderGit2,
} from 'lucide-react';
import { api } from '@/lib/api/client';
import type { SearchHitOut } from '@/lib/api/types';

export function CommandPalette({
  open,
  onOpenChange,
  onCreateNotebook,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onCreateNotebook: () => void;
}) {
  const router = useRouter();
  const { setTheme } = useTheme();
  const [query, setQuery] = useState('');
  const [hits, setHits] = useState<SearchHitOut[]>([]);
  const [searching, setSearching] = useState(false);

  useEffect(() => {
    const trimmed = query.trim();
    if (!open || !trimmed) return;
    let cancelled = false;
    const timer = setTimeout(async () => {
      setSearching(true);
      try {
        const res = await api.search({ q: trimmed, limit: 8 });
        if (!cancelled) setHits(res);
      } catch {
        if (!cancelled) setHits([]);
      } finally {
        if (!cancelled) setSearching(false);
      }
    }, 200);
    return () => {
      cancelled = true;
      clearTimeout(timer);
    };
  }, [open, query]);

  const handleOpenChange = (nextOpen: boolean) => {
    if (!nextOpen) {
      setQuery('');
      setHits([]);
    }
    onOpenChange(nextOpen);
  };

  const go = (href: string) => {
    handleOpenChange(false);
    router.push(href);
  };

  return (
    <Dialog.Root open={open} onOpenChange={handleOpenChange}>
      <Dialog.Portal>
        <Dialog.Overlay className="fixed inset-0 z-50 bg-black/50 backdrop-blur-[1px]" />
        <Dialog.Content
          aria-label="Command palette"
          className="fixed left-1/2 top-[18vh] z-50 w-[min(580px,calc(100vw-2rem))] -translate-x-1/2 rounded-[14px] border border-border-strong bg-raised shadow-2xl overflow-hidden"
        >
          <Dialog.Title className="sr-only">Command palette</Dialog.Title>
          <Command shouldFilter={true} className="flex flex-col">
            <div className="flex items-center gap-2.5 border-b border-border px-4">
              <Search className="h-4 w-4 text-muted shrink-0" />
              <Command.Input
                value={query}
                onValueChange={setQuery}
                placeholder="Search notebooks or jump to a tool..."
                className="h-12 w-full bg-transparent text-sm text-text placeholder:text-muted outline-none"
              />
              <kbd className="rounded border border-border bg-surface px-1.5 py-0.5 text-[11px] font-mono text-muted">
                Esc
              </kbd>
            </div>

            <Command.List className="max-h-[360px] overflow-y-auto p-2 text-sm">
              <Command.Empty className="px-3 py-8 text-center text-sm text-muted">
                {searching ? 'Searching notebooks...' : 'No matching commands or notebooks.'}
              </Command.Empty>

              {hits.length > 0 && (
                <Command.Group heading="Notebook results" className="mb-2">
                  <p className="px-2.5 py-1 text-xs font-medium text-muted">Notebook results</p>
                  {hits.map((hit, idx) => (
                    <Command.Item
                      key={`${hit.notebook_id}-${hit.cell_id ?? 'title'}-${idx}`}
                      value={`${hit.notebook_title} ${hit.snippet}`}
                      onSelect={() => {
                        const target = hit.cell_id
                          ? `/app/notebooks/${hit.notebook_id}#cell-${hit.cell_id}`
                          : `/app/notebooks/${hit.notebook_id}`;
                        go(target);
                      }}
                      className="flex items-center justify-between gap-3 rounded-[6px] px-2.5 py-2 cursor-pointer data-[selected=true]:bg-surface text-text"
                    >
                      <div className="min-w-0">
                        <div className="font-medium truncate">{hit.notebook_title}</div>
                        {hit.snippet && (
                          <div className="text-xs font-mono text-muted truncate">{hit.snippet}</div>
                        )}
                      </div>
                      <span className="text-xs text-muted shrink-0">
                        {hit.match === 'cell' ? hit.kind : 'title'}
                      </span>
                    </Command.Item>
                  ))}
                </Command.Group>
              )}

              <Command.Group className="mb-2">
                <p className="px-2.5 py-1 text-xs font-medium text-muted">Actions</p>
                <Command.Item
                  onSelect={() => {
                    onOpenChange(false);
                    onCreateNotebook();
                  }}
                  className="flex items-center gap-2.5 rounded-[6px] px-2.5 py-2 cursor-pointer data-[selected=true]:bg-surface text-text"
                >
                  <FilePlus2 className="h-4 w-4 text-brand" />
                  <span>New notebook</span>
                </Command.Item>
                <Command.Item
                  onSelect={() => go('/app/closures?sample=python')}
                  className="flex items-center gap-2.5 rounded-[6px] px-2.5 py-2 cursor-pointer data-[selected=true]:bg-surface text-text"
                >
                  <Network className="h-4 w-4 text-link" />
                  <span>Analyse a closure</span>
                </Command.Item>
                <Command.Item
                  onSelect={() => go('/app/terminal')}
                  className="flex items-center gap-2.5 rounded-[6px] px-2.5 py-2 cursor-pointer data-[selected=true]:bg-surface text-text"
                >
                  <Terminal className="h-4 w-4 text-muted" />
                  <span>Open terminal</span>
                </Command.Item>
              </Command.Group>

              <Command.Group className="mb-2">
                <p className="px-2.5 py-1 text-xs font-medium text-muted">Navigate</p>
                {[
                  { label: 'Home', href: '/app', icon: Home },
                  { label: 'Notebooks', href: '/app/notebooks', icon: BookOpen },
                  { label: 'Projects', href: '/app/projects', icon: FolderGit2 },
                  { label: 'Catalog', href: '/app/catalog', icon: Library },
                  { label: 'Closures', href: '/app/closures', icon: Network },
                  { label: 'Diff', href: '/app/diff', icon: GitCompare },
                  { label: 'Terminal', href: '/app/terminal', icon: Terminal },
                  { label: 'Settings', href: '/app/settings', icon: Settings },
                ].map((item) => {
                  const Icon = item.icon;
                  return (
                    <Command.Item
                      key={item.href}
                      onSelect={() => go(item.href)}
                      className="flex items-center gap-2.5 rounded-[6px] px-2.5 py-2 cursor-pointer data-[selected=true]:bg-surface text-text"
                    >
                      <Icon className="h-4 w-4 text-muted" />
                      <span>{item.label}</span>
                    </Command.Item>
                  );
                })}
              </Command.Group>

              <Command.Group>
                <p className="px-2.5 py-1 text-xs font-medium text-muted">Theme</p>
                <Command.Item
                  onSelect={() => {
                    setTheme('dark');
                    onOpenChange(false);
                  }}
                  className="flex items-center gap-2.5 rounded-[6px] px-2.5 py-2 cursor-pointer data-[selected=true]:bg-surface text-text"
                >
                  <Moon className="h-4 w-4 text-muted" />
                  <span>Switch to dark theme</span>
                </Command.Item>
                <Command.Item
                  onSelect={() => {
                    setTheme('light');
                    onOpenChange(false);
                  }}
                  className="flex items-center gap-2.5 rounded-[6px] px-2.5 py-2 cursor-pointer data-[selected=true]:bg-surface text-text"
                >
                  <Sun className="h-4 w-4 text-muted" />
                  <span>Switch to light theme</span>
                </Command.Item>
                <Command.Item
                  onSelect={() => {
                    setTheme('system');
                    onOpenChange(false);
                  }}
                  className="flex items-center gap-2.5 rounded-[6px] px-2.5 py-2 cursor-pointer data-[selected=true]:bg-surface text-text"
                >
                  <Monitor className="h-4 w-4 text-muted" />
                  <span>Use system theme</span>
                </Command.Item>
              </Command.Group>
            </Command.List>
          </Command>
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  );
}
