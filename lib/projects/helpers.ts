import type { ProjectAction } from '@/lib/api/types';

export interface ProjectActionMeta {
  id: ProjectAction;
  label: string;
  description: string;
}

export const PROJECT_ACTIONS: ProjectActionMeta[] = [
  { id: 'build', label: 'Build', description: 'Build the project output with nix build.' },
  { id: 'run', label: 'Run', description: 'Build and run the project with nix run.' },
  { id: 'develop', label: 'Develop', description: 'Open the development shell with nix develop.' },
  { id: 'check', label: 'Check', description: 'Run flake checks with nix flake check.' },
  { id: 'show', label: 'Show', description: 'Display flake outputs with nix flake show.' },
  { id: 'evaluate', label: 'Evaluate', description: 'Evaluate the output expression.' },
  { id: 'update', label: 'Update', description: 'Update flake inputs in flake.lock.' },
  { id: 'format', label: 'Format', description: 'Format files using the flake formatter.' },
  { id: 'lint', label: 'Lint', description: 'Check the project for common issues.' },
];

export function validateProjectName(raw: string): string | null {
  const name = raw.trim();
  if (!name) return 'Enter a project name.';
  if (name.length > 40) return 'Use 40 characters or fewer.';
  if (name.includes('/') || name.includes('\\') || name === '.' || name === '..') {
    return 'Avoid slashes or dot segments in the project name.';
  }
  return null;
}

export function validateGitUrl(raw: string): string | null {
  const url = raw.trim();
  if (!url) return 'Enter a Git repository URL.';
  if (url.length > 300) return 'Use 300 characters or fewer.';
  if (
    !url.startsWith('https://') &&
    !url.startsWith('http://') &&
    !url.startsWith('git@')
  ) {
    return 'Use an https://, http://, or git@ repository URL.';
  }
  return null;
}

export function buildSharePath(token: string): string {
  return `/shared/${encodeURIComponent(token)}`;
}

export function buildProjectDownloadUrl(
  name: string,
  what: 'source' | 'result',
  sandbox = 'main',
): string {
  const sp = new URLSearchParams({ what, sandbox });
  return `/api/projects/${encodeURIComponent(name)}/download?${sp.toString()}`;
}

export function formatInputModified(epochSeconds: number): string {
  if (!Number.isFinite(epochSeconds) || epochSeconds <= 0) return '—';
  const date = new Date(epochSeconds * 1000);
  if (Number.isNaN(date.getTime())) return '—';
  return date.toISOString().slice(0, 10);
}
