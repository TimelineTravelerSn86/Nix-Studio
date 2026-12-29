'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import * as Tabs from '@radix-ui/react-tabs';
import {
  AlertTriangle,
  Download,
  ExternalLink,
  FolderGit2,
  Pencil,
  Play,
  RefreshCw,
  Search,
  Terminal,
  Trash2,
} from 'lucide-react';
import { api } from '@/lib/api/client';
import { isApiError } from '@/lib/api/errors';
import {
  PROJECT_ACTIONS,
  buildProjectDownloadUrl,
  formatInputModified,
} from '@/lib/projects/helpers';
import type {
  MatchOut,
  ProblemOut,
  ProjectAction,
  ProjectDetailsOut,
  StartedOut,
} from '@/lib/api/types';
import {
  Button,
  ErrorState,
  Input,
  Skeleton,
  StatusChip,
} from '@/components/ui/Primitives';
import { useFeedback } from '@/components/providers/Providers';

interface ProjectDetailPanelProps {
  sandbox: string;
  projectName: string;
  onRenameClick: () => void;
  onDeleteClick: () => void;
}

export function ProjectDetailPanel({
  sandbox,
  projectName,
  onRenameClick,
  onDeleteClick,
}: ProjectDetailPanelProps) {
  const { toast } = useFeedback();

  const [activeTab, setActiveTab] = useState<'actions' | 'inspect' | 'problems' | 'search'>(
    'actions',
  );

  // Run state
  const [outputName, setOutputName] = useState('default');
  const [runningAction, setRunningAction] = useState<ProjectAction | null>(null);
  const [lastStarted, setLastStarted] = useState<StartedOut | null>(null);

  // Inspect state
  const [details, setDetails] = useState<ProjectDetailsOut | null>(null);
  const [inspectLoading, setInspectLoading] = useState(false);
  const [inspectError, setInspectError] = useState<string | null>(null);

  // Problems state
  const [problems, setProblems] = useState<ProblemOut[] | null>(null);
  const [problemsLoading, setProblemsLoading] = useState(false);
  const [problemsError, setProblemsError] = useState<string | null>(null);

  // Search state
  const [searchKind, setSearchKind] = useState<'packages' | 'options'>('packages');
  const [searchTerm, setSearchTerm] = useState('');
  const [searchResults, setSearchResults] = useState<MatchOut[] | null>(null);
  const [searchLoading, setSearchLoading] = useState(false);
  const [searchError, setSearchError] = useState<string | null>(null);

  const handleRunAction = async (action: ProjectAction) => {
    setRunningAction(action);
    try {
      const started = await api.runProject(projectName, {
        sandbox,
        action,
        output: outputName.trim() || 'default',
      });
      setLastStarted(started);
      toast({ tone: 'success', message: `Started "${action}" in terminal.` });
    } catch (err) {
      toast({
        tone: 'danger',
        message: isApiError(err) ? err.message : `Could not start ${action}.`,
      });
    } finally {
      setRunningAction(null);
    }
  };

  const handleInspect = async () => {
    setInspectLoading(true);
    setInspectError(null);
    try {
      const res = await api.inspectProject(projectName, sandbox);
      setDetails(res);
    } catch (err) {
      setInspectError(isApiError(err) ? err.message : 'Could not inspect project.');
    } finally {
      setInspectLoading(false);
    }
  };

  const handleProblems = async () => {
    setProblemsLoading(true);
    setProblemsError(null);
    try {
      const res = await api.getProjectProblems(projectName, sandbox);
      setProblems(res);
    } catch (err) {
      setProblemsError(isApiError(err) ? err.message : 'Could not check problems.');
    } finally {
      setProblemsLoading(false);
    }
  };

  const handleSearch = async (e: React.FormEvent) => {
    e.preventDefault();
    const term = searchTerm.trim();
    if (term.length < 2) {
      setSearchError('Enter at least 2 characters to search.');
      return;
    }
    if (term.length > 80) {
      setSearchError('Use 80 characters or fewer.');
      return;
    }
    setSearchLoading(true);
    setSearchError(null);
    try {
      const res = await api.searchProject(projectName, {
        sandbox,
        kind: searchKind,
        term,
      });
      setSearchResults(res);
    } catch (err) {
      setSearchError(isApiError(err) ? err.message : 'Search failed.');
    } finally {
      setSearchLoading(false);
    }
  };

  const handleTabChange = (value: string) => {
    const next = value as 'actions' | 'inspect' | 'problems' | 'search';
    setActiveTab(next);
    if (next === 'inspect' && !details && !inspectLoading) {
      void handleInspect();
    } else if (next === 'problems' && !problems && !problemsLoading) {
      void handleProblems();
    }
  };

  return (
    <div className="space-y-6 min-w-0">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="min-w-0">
          <div className="flex flex-wrap items-center gap-2">
            <FolderGit2 className="h-4 w-4 text-brand shrink-0" />
            <h2 className="font-display text-xl font-bold text-text truncate">
              {projectName}
            </h2>
            <StatusChip tone="muted">{sandbox}</StatusChip>
          </div>
          <p className="mt-1 text-xs text-muted">
            Run Nix flake commands, inspect outputs and locked inputs, check problems, or download files.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-1.5">
          <Button asChild variant="secondary" size="sm">
            <a href={buildProjectDownloadUrl(projectName, 'source', sandbox)}>
              <Download className="h-3.5 w-3.5" />
              Source
            </a>
          </Button>
          <Button asChild variant="secondary" size="sm">
            <a href={buildProjectDownloadUrl(projectName, 'result', sandbox)}>
              <Download className="h-3.5 w-3.5" />
              Result
            </a>
          </Button>
          <Button variant="quiet" size="icon" aria-label="Rename project" onClick={onRenameClick}>
            <Pencil className="h-3.5 w-3.5" />
          </Button>
          <Button
            variant="quiet"
            size="icon"
            aria-label="Delete project"
            className="hover:text-danger"
            onClick={onDeleteClick}
          >
            <Trash2 className="h-3.5 w-3.5" />
          </Button>
        </div>
      </div>

      {lastStarted && (
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-[10px] border border-success/30 bg-success/[0.06] px-3.5 py-2.5 text-xs">
          <div className="min-w-0 space-y-0.5">
            <div className="font-medium text-success">Command started in terminal</div>
            <code className="block font-mono text-text truncate">{lastStarted.command}</code>
          </div>
          <Button asChild variant="secondary" size="sm">
            <Link href={`/app/terminal?session=${encodeURIComponent(lastStarted.session)}`}>
              <Terminal className="h-3.5 w-3.5" />
              Open terminal
              <ExternalLink className="h-3 w-3" />
            </Link>
          </Button>
        </div>
      )}

      <Tabs.Root value={activeTab} onValueChange={handleTabChange} className="space-y-5">
        <Tabs.List className="flex flex-wrap gap-1 border-b border-border text-xs">
          {[
            ['actions', 'Actions'],
            ['inspect', 'Inspect'],
            ['problems', 'Problems'],
            ['search', 'Search nixpkgs'],
          ].map(([value, label]) => (
            <Tabs.Trigger
              key={value}
              value={value}
              className={`relative px-3 pb-2.5 pt-1 font-medium cursor-pointer transition-colors whitespace-nowrap ${
                activeTab === value
                  ? 'text-text after:absolute after:inset-x-1 after:bottom-0 after:h-[2px] after:bg-brand'
                  : 'text-muted hover:text-text'
              }`}
            >
              {label}
            </Tabs.Trigger>
          ))}
        </Tabs.List>

        <Tabs.Content value="actions" className="space-y-4">
          <div className="flex flex-wrap items-end gap-3">
            <div className="w-full max-w-[260px] space-y-1">
              <label htmlFor="project-output-input" className="text-xs font-medium text-muted">
                Output name
              </label>
              <Input
                id="project-output-input"
                value={outputName}
                onChange={(e) => setOutputName(e.target.value)}
                placeholder="default"
                maxLength={80}
                className="font-mono text-xs"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
            {PROJECT_ACTIONS.map((action) => (
              <div
                key={action.id}
                className="flex flex-col justify-between gap-3 rounded-[12px] p-4 panel-surface border border-border hover:border-border-strong transition-colors"
              >
                <div>
                  <div className="font-medium text-sm text-text">{action.label}</div>
                  <p className="mt-0.5 text-xs text-muted leading-relaxed">{action.description}</p>
                </div>
                <Button
                  variant="secondary"
                  size="sm"
                  disabled={runningAction !== null}
                  onClick={() => void handleRunAction(action.id)}
                  className="self-start"
                >
                  <Play className="h-3 w-3" strokeWidth={1.5} />
                  {runningAction === action.id ? 'Starting...' : action.label}
                </Button>
              </div>
            ))}
          </div>
        </Tabs.Content>

        <Tabs.Content value="inspect" className="space-y-4">
          <div className="flex items-center justify-between gap-2">
            <p className="text-xs text-muted">Flake outputs and locked inputs.</p>
            <Button
              variant="secondary"
              size="sm"
              disabled={inspectLoading}
              onClick={() => void handleInspect()}
            >
              <RefreshCw className={`h-3.5 w-3.5 ${inspectLoading ? 'animate-spin' : ''}`} />
              Refresh
            </Button>
          </div>

          {inspectLoading ? (
            <div className="space-y-2">
              <Skeleton className="h-16 w-full" />
              <Skeleton className="h-24 w-full" />
            </div>
          ) : inspectError ? (
            <ErrorState message={inspectError} onRetry={() => void handleInspect()} />
          ) : details ? (
            <div className="space-y-4">
              <div className="panel-surface rounded-[12px] border border-border p-4 space-y-1.5 text-xs">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="font-mono font-semibold text-text">{details.path}</span>
                  <StatusChip tone="teal">{details.system}</StatusChip>
                  <StatusChip tone={details.formatter ? 'success' : 'muted'}>
                    {details.formatter ? 'Formatter available' : 'No formatter'}
                  </StatusChip>
                </div>
                {details.description && <p className="text-muted">{details.description}</p>}
              </div>

              <div className="space-y-2">
                <h3 className="text-xs font-medium text-muted">Outputs</h3>
                {details.outputs.length === 0 ? (
                  <p className="text-xs text-muted">No outputs reported.</p>
                ) : (
                  <div className="panel-surface rounded-[12px] border border-border divide-y divide-border overflow-hidden">
                    {details.outputs.map((out, i) => (
                      <div
                        key={`${out.kind}-${out.name}-${i}`}
                        className="flex flex-wrap items-center justify-between gap-2 px-3 py-2 text-xs"
                      >
                        <div className="flex items-center gap-2">
                          <StatusChip tone="violet">{out.kind}</StatusChip>
                          <span className="font-mono font-semibold text-text">{out.name}</span>
                        </div>
                        <span className="text-muted">{out.title}</span>
                      </div>
                    ))}
                  </div>
                )}
              </div>

              <div className="space-y-2">
                <h3 className="text-xs font-medium text-muted">Locked inputs</h3>
                {details.inputs.length === 0 ? (
                  <p className="text-xs text-muted">No locked inputs.</p>
                ) : (
                  <div className="panel-surface rounded-[12px] border border-border overflow-x-auto">
                    <table className="w-full text-xs">
                      <thead className="border-b border-border bg-raised/50 text-muted">
                        <tr>
                          <th className="py-2 px-3 text-start font-medium">Name</th>
                          <th className="py-2 px-3 text-start font-medium">Source</th>
                          <th className="py-2 px-3 text-start font-medium">Revision</th>
                          <th className="py-2 px-3 text-start font-medium">Modified</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-border font-mono">
                        {details.inputs.map((inp) => (
                          <tr key={inp.name}>
                            <td className="py-2 px-3 font-semibold text-text">{inp.name}</td>
                            <td className="py-2 px-3 text-muted break-all">{inp.source}</td>
                            <td className="py-2 px-3 text-link whitespace-nowrap">
                              {inp.revision.slice(0, 12)}
                            </td>
                            <td className="py-2 px-3 text-muted whitespace-nowrap tabular-nums">
                              {formatInputModified(inp.modified)}
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}
              </div>
            </div>
          ) : null}
        </Tabs.Content>

        <Tabs.Content value="problems" className="space-y-4">
          <div className="flex items-center justify-between gap-2">
            <p className="text-xs text-muted">Syntax errors and undefined names.</p>
            <Button
              variant="secondary"
              size="sm"
              disabled={problemsLoading}
              onClick={() => void handleProblems()}
            >
              <RefreshCw className={`h-3.5 w-3.5 ${problemsLoading ? 'animate-spin' : ''}`} />
              Check again
            </Button>
          </div>

          {problemsLoading ? (
            <Skeleton className="h-24 w-full" />
          ) : problemsError ? (
            <ErrorState message={problemsError} onRetry={() => void handleProblems()} />
          ) : problems && problems.length === 0 ? (
            <div className="rounded-[10px] border border-success/30 bg-success/[0.06] px-3.5 py-3 text-xs text-success">
              No problems found.
            </div>
          ) : problems ? (
            <ul className="space-y-2">
              {problems.map((p, i) => (
                <li
                  key={i}
                  className="flex items-start gap-2.5 rounded-[10px] border border-danger/30 bg-danger/[0.06] px-3.5 py-2.5 text-xs"
                >
                  <AlertTriangle className="h-4 w-4 text-danger shrink-0 mt-0.5" />
                  <div className="min-w-0 space-y-0.5">
                    <div className="font-mono font-semibold text-text">
                      {p.file}:{p.line}:{p.column}
                    </div>
                    <p className="text-muted break-words">{p.message}</p>
                  </div>
                </li>
              ))}
            </ul>
          ) : null}
        </Tabs.Content>

        <Tabs.Content value="search" className="space-y-4">
          <form onSubmit={handleSearch} className="flex flex-wrap items-center gap-2">
            <select
              aria-label="Search kind"
              value={searchKind}
              onChange={(e) => setSearchKind(e.target.value as 'packages' | 'options')}
              className="h-9 rounded-[6px] border border-border bg-bg px-2.5 text-xs text-text"
            >
              <option value="packages">Packages</option>
              <option value="options">NixOS options</option>
            </select>
            <Input
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              placeholder="Search term (min 2 chars)..."
              minLength={2}
              maxLength={80}
              className="flex-1 min-w-[200px] text-xs"
            />
            <Button variant="primary" size="sm" type="submit" disabled={searchLoading}>
              <Search className="h-3.5 w-3.5" />
              {searchLoading ? 'Searching...' : 'Search'}
            </Button>
          </form>

          {searchError && <ErrorState message={searchError} />}

          {searchResults && (
            searchResults.length === 0 ? (
              <p className="text-xs text-muted">No matching {searchKind} found.</p>
            ) : (
              <div className="panel-surface rounded-[12px] border border-border divide-y divide-border max-h-[360px] overflow-y-auto">
                {searchResults.map((match) => (
                  <div key={match.name} className="px-3 py-2.5 text-xs space-y-0.5">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="font-mono font-semibold text-text">{match.name}</span>
                      {match.version && (
                        <span className="font-mono text-[11px] text-teal">{match.version}</span>
                      )}
                    </div>
                    {match.description && <p className="text-muted">{match.description}</p>}
                  </div>
                ))}
              </div>
            )
          )}
        </Tabs.Content>
      </Tabs.Root>
    </div>
  );
}
