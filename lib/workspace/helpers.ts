import { isApiError } from '@/lib/api/errors';
import type { CellType, SandboxSize } from '@/lib/api/types';

export const WORKSPACE_ROOT = '/root';
export const DEFAULT_INSTALLABLE = './result';
export const INSTALLABLE_QUICK_PICKS: { value: string; label: string }[] = [
  { value: './result', label: 'last build' },
  { value: '/root/.nix-profile', label: 'everything I installed' },
];
export const SANDBOX_NAME_RE = /^[a-zA-Z0-9][a-zA-Z0-9_-]{0,31}$/;

export const SANDBOX_SIZES: {
  id: SandboxSize;
  label: string;
  spec: string;
}[] = [
  { id: 'small', label: 'Small', spec: '1 GB RAM, 1 CPU' },
  { id: 'standard', label: 'Standard', spec: 'Server default' },
  { id: 'large', label: 'Large', spec: '4 GB RAM, 4 CPU' },
];

export const WORKSPACE_SIGNIN_MESSAGE =
  'Sign in with GitHub or Google to use a Nix workspace.';

export function getWorkspaceErrorInfo(error: unknown): {
  isForbidden: boolean;
  message: string;
} {
  if (isApiError(error) && (error.status === 401 || error.status === 403)) {
    return {
      isForbidden: true,
      message: WORKSPACE_SIGNIN_MESSAGE,
    };
  }
  if (error instanceof Error && error.message.trim()) {
    return {
      isForbidden: false,
      message: error.message,
    };
  }
  return {
    isForbidden: false,
    message: 'Workspace request failed.',
  };
}

export function resolveWorkspaceWsUrl(
  configuredUrl: string | undefined,
  protocol: string,
  host: string,
): string {
  const trimmed = configuredUrl?.trim();
  if (trimmed) return trimmed;
  const scheme = protocol === 'https:' ? 'wss' : 'ws';
  return `${scheme}://${host}/api/workspace/terminal`;
}

export function normalizeWorkspacePath(rawPath: string): string {
  const parts: string[] = [];
  for (const segment of rawPath.split('/')) {
    if (!segment || segment === '.') continue;
    if (segment === '..') {
      parts.pop();
    } else {
      parts.push(segment);
    }
  }
  const normalized = `/${parts.join('/')}`;
  if (normalized === '/' || !normalized.startsWith(WORKSPACE_ROOT)) {
    return WORKSPACE_ROOT;
  }
  if (
    normalized.length > WORKSPACE_ROOT.length &&
    normalized[WORKSPACE_ROOT.length] !== '/'
  ) {
    return WORKSPACE_ROOT;
  }
  return normalized;
}

export function joinWorkspacePath(dirPath: string, entryName: string): string {
  const cleanDir = normalizeWorkspacePath(dirPath);
  const cleanEntry = entryName.replace(/\/+$/, '');
  if (!cleanEntry) return cleanDir;
  return normalizeWorkspacePath(`${cleanDir}/${cleanEntry}`);
}

export function parentWorkspacePath(dirPath: string): string {
  const clean = normalizeWorkspacePath(dirPath);
  if (clean === WORKSPACE_ROOT) return WORKSPACE_ROOT;
  const idx = clean.lastIndexOf('/');
  if (idx <= 0) return WORKSPACE_ROOT;
  return normalizeWorkspacePath(clean.slice(0, idx));
}

export function workspaceBreadcrumbs(
  dirPath: string,
): { label: string; path: string }[] {
  const clean = normalizeWorkspacePath(dirPath);
  const relative = clean.slice(WORKSPACE_ROOT.length).replace(/^\/+/, '');
  const crumbs = [{ label: 'root', path: WORKSPACE_ROOT }];
  if (!relative) return crumbs;

  let acc = WORKSPACE_ROOT;
  for (const seg of relative.split('/')) {
    acc = `${acc}/${seg}`;
    crumbs.push({ label: seg, path: acc });
  }
  return crumbs;
}

export interface WorkspaceDirEntry {
  raw: string;
  name: string;
  isDir: boolean;
  fullPath: string;
}

export function parseWorkspaceEntries(
  dirPath: string,
  names: string[],
): WorkspaceDirEntry[] {
  const cleanDir = normalizeWorkspacePath(dirPath);
  const entries = names
    .filter((n) => n !== '.' && n !== './' && n !== '..' && n !== '../')
    .map((raw) => {
      const isDir = raw.endsWith('/');
      const name = isDir ? raw.slice(0, -1) : raw;
      return {
        raw,
        name,
        isDir,
        fullPath: joinWorkspacePath(cleanDir, name),
      };
    });

  entries.sort((a, b) => {
    if (a.isDir !== b.isDir) return a.isDir ? -1 : 1;
    return a.name.localeCompare(b.name);
  });
  return entries;
}

export function languageFromFilePath(filePath: string): CellType {
  const lower = filePath.toLowerCase();
  if (lower.endsWith('.nix')) return 'nix';
  if (lower.endsWith('.md') || lower.endsWith('.mdx')) return 'markdown';
  return 'bash';
}

export function resolveInstallable(raw?: string): string {
  const trimmed = raw?.trim();
  return trimmed || DEFAULT_INSTALLABLE;
}

export function serializeBuildData(data: unknown): string {
  if (typeof data === 'string') return data;
  return JSON.stringify(data, null, 2);
}

export function isWorkspaceMember(kind: string | undefined): boolean {
  return kind === 'member';
}
