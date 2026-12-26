import React from 'react';
import type { Metadata } from 'next';
import { CheckCircle2, AlertTriangle } from 'lucide-react';
import { FRIENDLY_COMPONENT_NAMES } from '@/content/public';
import { getServerEnv } from '@/lib/env';
import type { HealthResponse } from '@/lib/api/types';
import { StatusChip } from '@/components/ui/Primitives';

export const dynamic = 'force-dynamic';

export const metadata: Metadata = {
  title: 'Status',
  description: 'Live health state of Nix Studio components.',
  alternates: { canonical: '/status' },
};

async function fetchHealth(): Promise<
  | { configured: false }
  | { configured: true; health: HealthResponse }
> {
  const env = getServerEnv();
  if (!env.BACKEND_URL) {
    return { configured: false };
  }
  try {
    const res = await fetch(`${env.BACKEND_URL.replace(/\/$/, '')}/health`, {
      cache: 'no-store',
    });
    if (!res.ok) {
      throw new Error(`HTTP ${res.status}`);
    }
    const data = (await res.json()) as HealthResponse;
    return { configured: true, health: data };
  } catch {
    return {
      configured: true,
      health: {
        status: 'degraded',
        state: 'unreachable',
        components: {
          'nixstudio.runner': { status: 'degraded', detail: 'Backend unreachable' },
        },
      },
    };
  }
}

export default async function StatusPage() {
  const result = await fetchHealth();

  if (!result.configured) {
    return (
      <div className="mx-auto max-w-[820px] px-4 sm:px-6 py-12 space-y-8">
        <header className="space-y-3 border-b border-border pb-6">
          <div className="flex flex-wrap items-center gap-2.5">
            <h1 className="font-display text-3xl sm:text-4xl font-bold tracking-tight text-text">
              Status
            </h1>
            <StatusChip tone="warning">Back end not configured</StatusChip>
          </div>
          <p className="text-base text-muted">
            Current component state reported by this deployment.
          </p>
        </header>

        <div
          role="alert"
          className="rounded-[12px] border border-warning/40 bg-surface p-5 flex items-start gap-3"
        >
          <AlertTriangle className="h-5 w-5 text-warning shrink-0 mt-0.5" />
          <div className="space-y-1">
            <h2 className="font-display text-lg font-bold text-text">
              Back end not configured
            </h2>
            <p className="text-sm text-muted">
              Set <code className="font-mono text-xs text-text">BACKEND_URL</code> to display live
              component health from the Nix Studio server.
            </p>
          </div>
        </div>
      </div>
    );
  }

  const { health } = result;
  const entries = Object.entries(health.components ?? {});
  const degradedKeys = entries
    .filter(([, comp]) => comp.status !== 'ok')
    .map(([key]) => key);

  return (
    <div className="mx-auto max-w-[820px] px-4 sm:px-6 py-12 space-y-8">
      <header className="space-y-3 border-b border-border pb-6">
        <h1 className="font-display text-3xl sm:text-4xl font-bold tracking-tight text-text">
          Status
        </h1>
        <p className="text-base text-muted">
          Current component state reported by this deployment.
        </p>
      </header>

      {degradedKeys.length === 0 ? (
        <div className="rounded-[12px] border border-success/40 bg-surface p-5 flex items-start gap-3">
          <CheckCircle2 className="h-5 w-5 text-success shrink-0 mt-0.5" />
          <div className="space-y-1">
            <h2 className="font-display text-lg font-bold text-text">
              All components operational
            </h2>
            <p className="text-sm text-muted">
              Every service reported a healthy status.
            </p>
          </div>
        </div>
      ) : (
        <div className="rounded-[12px] border border-warning/40 bg-surface p-5 flex items-start gap-3">
          <AlertTriangle className="h-5 w-5 text-warning shrink-0 mt-0.5" />
          <div className="space-y-1">
            <h2 className="font-display text-lg font-bold text-text">
              Some components are degraded
            </h2>
            <p className="text-sm text-muted">
              Check the list below for which parts of the workbench are affected.
            </p>
          </div>
        </div>
      )}

      {/* Friendly component list — NEVER render comp.data, paths, or counts */}
      <section className="rounded-[12px] border border-border bg-surface divide-y divide-border">
        {entries.map(([key, comp]) => {
          const friendlyName = FRIENDLY_COMPONENT_NAMES[key] ?? key;
          const isOk = comp.status === 'ok';
          return (
            <div
              key={key}
              className="flex flex-wrap items-center justify-between gap-3 px-5 py-3.5"
            >
              <span className="text-sm font-medium text-text">{friendlyName}</span>
              <StatusChip tone={isOk ? 'success' : 'warning'}>
                {isOk ? 'Operational' : 'Degraded'}
              </StatusChip>
            </div>
          );
        })}
      </section>
    </div>
  );
}
