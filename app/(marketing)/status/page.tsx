import React from 'react';
import type { Metadata } from 'next';
import { CheckCircle2, FlaskConical, AlertTriangle } from 'lucide-react';
import { BUNDLED_HEALTH, FRIENDLY_COMPONENT_NAMES } from '@/content/public';
import { getServerEnv } from '@/lib/env';
import type { HealthResponse } from '@/lib/api/types';
import { StatusChip } from '@/components/ui/Primitives';

export const revalidate = 30;

export const metadata: Metadata = {
  title: 'Status',
  description: 'Live health state of Nix Studio components.',
  alternates: { canonical: '/status' },
};

async function fetchHealth(): Promise<{ health: HealthResponse; isPreview: boolean }> {
  const env = getServerEnv();
  if (!env.BACKEND_URL) {
    return { health: BUNDLED_HEALTH, isPreview: true };
  }
  try {
    const res = await fetch(`${env.BACKEND_URL.replace(/\/$/, '')}/health`, {
      next: { revalidate: 30 },
    });
    if (!res.ok) {
      throw new Error(`HTTP ${res.status}`);
    }
    const data = (await res.json()) as HealthResponse;
    return { health: data, isPreview: false };
  } catch {
    return {
      health: {
        status: 'degraded',
        state: 'unreachable',
        components: {
          'nixstudio.runner': { status: 'degraded', detail: 'Backend unreachable' },
        },
      },
      isPreview: false,
    };
  }
}

export default async function StatusPage() {
  const { health, isPreview } = await fetchHealth();

  const entries = Object.entries(health.components ?? {});
  const degradedKeys = entries
    .filter(([, comp]) => comp.status !== 'ok')
    .map(([key]) => key);

  const onlyRunnerDegraded =
    degradedKeys.length === 1 && degradedKeys[0] === 'nixstudio.runner';

  return (
    <div className="mx-auto max-w-[820px] px-4 sm:px-6 py-12 space-y-8">
      <header className="space-y-3 border-b border-border pb-6">
        <div className="flex flex-wrap items-center gap-2.5">
          <h1 className="font-display text-3xl sm:text-4xl font-bold tracking-tight text-text">
            Status
          </h1>
          {isPreview && (
            <StatusChip tone="violet">Preview data</StatusChip>
          )}
        </div>
        <p className="text-base text-muted">
          Current component state reported by this deployment. Refreshes every 30 seconds.
        </p>
      </header>

      {/* Overall state banner */}
      {onlyRunnerDegraded ? (
        <div className="rounded-[12px] border border-violet/40 bg-surface p-5 flex items-start gap-3">
          <FlaskConical className="h-5 w-5 text-violet shrink-0 mt-0.5" />
          <div className="space-y-1">
            <h2 className="font-display text-lg font-bold text-text">
              Simulated mode: Nix is not installed on this server
            </h2>
            <p className="text-sm text-muted">
              This is not an outage. Prepared examples, closure analysis of pasted data,
              diffs and the simulated terminal are operating normally.
            </p>
          </div>
        </div>
      ) : degradedKeys.length === 0 ? (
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
          const isSimulatedRunner = key === 'nixstudio.runner' && !isOk;
          return (
            <div
              key={key}
              className="flex flex-wrap items-center justify-between gap-3 px-5 py-3.5"
            >
              <span className="text-sm font-medium text-text">{friendlyName}</span>
              <StatusChip
                tone={isOk ? 'success' : isSimulatedRunner ? 'violet' : 'warning'}
              >
                {isOk ? 'Operational' : isSimulatedRunner ? 'Simulated' : 'Degraded'}
              </StatusChip>
            </div>
          );
        })}
      </section>
    </div>
  );
}
