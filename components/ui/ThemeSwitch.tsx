'use client';

import React, { useSyncExternalStore } from 'react';
import { useTheme } from 'next-themes';
import { Monitor, Moon, Sun } from 'lucide-react';
import * as DropdownMenu from '@radix-ui/react-dropdown-menu';

const emptySubscribe = () => () => {};

export function ThemeSwitch({ compact = false }: { compact?: boolean }) {
  const { theme, setTheme } = useTheme();
  const mounted = useSyncExternalStore(
    emptySubscribe,
    () => true,
    () => false,
  );

  const current = mounted ? theme ?? 'dark' : 'dark';
  const Icon = current === 'light' ? Sun : current === 'system' ? Monitor : Moon;
  const label =
    current === 'light' ? 'Light theme' : current === 'system' ? 'System theme' : 'Dark theme';

  return (
    <DropdownMenu.Root>
      <DropdownMenu.Trigger asChild>
        <button
          type="button"
          aria-label={`Change theme (${label})`}
          title={label}
          className={`inline-flex items-center justify-center gap-1.5 rounded-[6px] border border-border bg-surface text-muted hover:text-text hover:bg-raised transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
            compact ? 'h-8 w-8' : 'h-8 px-2.5 text-xs font-medium'
          }`}
        >
          <Icon className="h-4 w-4 shrink-0" strokeWidth={1.75} />
          {!compact && <span className="capitalize">{current}</span>}
        </button>
      </DropdownMenu.Trigger>
      <DropdownMenu.Portal>
        <DropdownMenu.Content
          align="end"
          sideOffset={6}
          className="z-50 min-w-[140px] rounded-[10px] border border-border bg-raised p-1 shadow-lg text-sm"
        >
          {[
            { id: 'dark', label: 'Dark', icon: Moon },
            { id: 'light', label: 'Light', icon: Sun },
            { id: 'system', label: 'System', icon: Monitor },
          ].map((opt) => {
            const OptIcon = opt.icon;
            const active = current === opt.id;
            return (
              <DropdownMenu.Item
                key={opt.id}
                onSelect={() => setTheme(opt.id)}
                className={`flex items-center gap-2 rounded-[6px] px-2.5 py-1.5 cursor-pointer outline-none select-none ${
                  active
                    ? 'bg-surface text-brand font-medium'
                    : 'text-text hover:bg-surface'
                }`}
              >
                <OptIcon className="h-4 w-4 shrink-0" strokeWidth={1.75} />
                <span>{opt.label}</span>
              </DropdownMenu.Item>
            );
          })}
        </DropdownMenu.Content>
      </DropdownMenu.Portal>
    </DropdownMenu.Root>
  );
}
