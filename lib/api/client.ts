import { parseApiErrorBody, ApiError } from './errors';
import { consumeSseStream } from './sse';
import type {
  ProjectAction,
  ProjectDetailsOut,
  ProjectStartedOut,
  ProjectTemplateOut,
  AuthUserOut,
  CatalogPageOut,
  CatalogStatusOut,
  CellOut,
  CellRunOut,
  CellType,
  ChangeOut,
  ClearedOut,
  ClosureDiffResult,
  ClosureOut,
  ClosureStatusOut,
  CommandOut,
  DerivationDiffResult,
  DiffStatusOut,
  EntryOut,
  ErasedOut,
  EvalMode,
  ExecutionOut,
  FormatOut,
  HistoryEntryOut,
  ImportOut,
  InjectionOut,
  LoginSessionOut,
  MeOut,
  NewSandboxOut,
  NewTokenOut,
  NodeDetailOut,
  NotebookEvent,
  NotebookOut,
  NotebookSummaryOut,
  PageOut,
  ProvidersOut,
  RunEvent,
  RunnerStatusOut,
  SandboxSize,
  SearchHitOut,
  SessionOut,
  SignedInOut,
  TagOut,
  TerminalStatusOut,
  TokenOut,
  TurnOut,
  WeightsOut,
  WorkspaceBuildDataOut,
  WorkspaceFileOut,
  WorkspaceSessionOut,
  WorkspaceStatOut,
  WorkspaceTicketOut,
} from './types';

async function request<T>(path: string, init: RequestInit = {}): Promise<T> {
  const url = path;
  const headers = new Headers(init.headers);
  if (init.body && !headers.has('Content-Type') && typeof init.body === 'string') {
    headers.set('Content-Type', 'application/json');
  }

  const res = await fetch(url, {
    ...init,
    headers,
    credentials: 'same-origin',
    cache: 'no-store',
  });

  if (!res.ok) {
    const errType = res.headers.get('content-type') || '';
    let body: unknown = null;
    if (errType.includes('application/json')) {
      body = await res.json().catch(() => null);
    } else {
      const text = await res.text().catch(() => '');
      if (text.trim()) body = { detail: text.trim() };
    }
    throw parseApiErrorBody(res.status, body, res.headers);
  }

  if (res.status === 204) return undefined as T;
  const contentType = res.headers.get('content-type') || '';
  if (contentType.includes('application/json')) {
    return (await res.json()) as T;
  }
  return (await res.text()) as unknown as T;
}

export const api = {
  // Auth
  getProviders: () => request<ProvidersOut>('/api/auth/providers'),
  getMe: () => request<MeOut>('/api/auth/me'),
  startDemo: (password?: string) =>
    request<SignedInOut>('/api/auth/demo', {
      method: 'POST',
      body: JSON.stringify(password ? { password } : {}),
    }),
  logout: () => request<void>('/api/auth/logout', { method: 'POST' }),
  listSessions: () => request<LoginSessionOut[]>('/api/auth/sessions'),
  revokeSession: (sessionId: string) =>
    request<void>(`/api/auth/sessions/${encodeURIComponent(sessionId)}`, { method: 'DELETE' }),
  listTokens: () => request<TokenOut[]>('/api/auth/tokens'),
  createToken: (body: { name: string; scopes: string[]; ttl_days?: number | null }) =>
    request<NewTokenOut>('/api/auth/tokens', {
      method: 'POST',
      body: JSON.stringify(body),
    }),
  revokeToken: (tokenId: string) =>
    request<void>(`/api/auth/tokens/${encodeURIComponent(tokenId)}`, { method: 'DELETE' }),
  deleteMe: () => request<ErasedOut>('/api/auth/me', { method: 'DELETE' }),

  // Runner
  getRunnerStatus: () => request<RunnerStatusOut>('/api/runner'),
  async streamRun(
    body: {
      code: string;
      kind?: 'nix' | 'bash';
      mode?: EvalMode;
      json_output?: boolean;
      timeout?: number;
    },
    onEvent: (event: RunEvent) => void,
    signal?: AbortSignal,
  ): Promise<void> {
    const res = await fetch('/api/run/stream', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(body),
      credentials: 'same-origin',
      signal,
    });
    if (!res.ok) {
      const errBody = await res.json().catch(() => null);
      throw parseApiErrorBody(res.status, errBody, res.headers);
    }
    const { sawTerminal } = await consumeSseStream<RunEvent>(res, onEvent, signal);
    if (!signal?.aborted && !sawTerminal) {
      throw new ApiError({
        status: 502,
        message: 'The run stream ended unexpectedly before finishing.',
      });
    }
  },

  // Notebooks
  listNotebooks: (params?: {
    q?: string;
    tag?: string;
    order?: string;
    limit?: number;
    offset?: number;
  }) => {
    const sp = new URLSearchParams();
    if (params?.q) sp.set('q', params.q);
    if (params?.tag) sp.set('tag', params.tag);
    if (params?.order) sp.set('order', params.order);
    if (params?.limit) sp.set('limit', String(params.limit));
    if (params?.offset) sp.set('offset', String(params.offset));
    const qs = sp.toString();
    return request<PageOut>(`/api/notebooks${qs ? `?${qs}` : ''}`);
  },
  createNotebook: (body: {
    title?: string;
    tags?: string[];
    cells?: { kind: CellType; source: string; mode?: EvalMode; json_output?: boolean }[];
  }) =>
    request<NotebookOut>('/api/notebooks', {
      method: 'POST',
      body: JSON.stringify(body),
    }),
  getNotebook: (id: string) => request<NotebookOut>(`/api/notebooks/${encodeURIComponent(id)}`),
  patchNotebook: (
    id: string,
    body: {
      title?: string;
      tags?: string[];
      metadata?: Record<string, unknown>;
      revision?: number;
    },
  ) =>
    request<NotebookSummaryOut>(`/api/notebooks/${encodeURIComponent(id)}`, {
      method: 'PATCH',
      body: JSON.stringify(body),
    }),
  deleteNotebook: (id: string) =>
    request<void>(`/api/notebooks/${encodeURIComponent(id)}`, { method: 'DELETE' }),
  duplicateNotebook: (id: string, title?: string) =>
    request<NotebookOut>(`/api/notebooks/${encodeURIComponent(id)}/duplicate`, {
      method: 'POST',
      body: JSON.stringify(title ? { title } : {}),
    }),
  importNotebook: (body: {
    content: string;
    format?: string | null;
    filename?: string | null;
    title?: string | null;
  }) =>
    request<ImportOut>('/api/notebooks/import', {
      method: 'POST',
      body: JSON.stringify(body),
    }),
  exportNotebookUrl: (id: string, format: 'ipynb' | 'json' | 'nix') =>
    `/api/notebooks/${encodeURIComponent(id)}/export?format=${format}`,
  exportNotebookText: (id: string, format: 'ipynb' | 'json' | 'nix') =>
    request<string>(`/api/notebooks/${encodeURIComponent(id)}/export?format=${format}`),
  clearNotebookOutputs: (id: string) =>
    request<ClearedOut>(`/api/notebooks/${encodeURIComponent(id)}/outputs`, { method: 'DELETE' }),
  addCell: (
    notebookId: string,
    body: {
      kind: CellType;
      source?: string;
      mode?: EvalMode;
      json_output?: boolean;
      index?: number;
      revision?: number;
    },
  ) =>
    request<ChangeOut>(`/api/notebooks/${encodeURIComponent(notebookId)}/cells`, {
      method: 'POST',
      body: JSON.stringify(body),
    }),
  patchCell: (
    notebookId: string,
    cellId: string,
    body: {
      kind?: CellType;
      source?: string;
      mode?: EvalMode;
      json_output?: boolean;
      revision?: number;
    },
  ) =>
    request<ChangeOut>(
      `/api/notebooks/${encodeURIComponent(notebookId)}/cells/${encodeURIComponent(cellId)}`,
      {
        method: 'PATCH',
        body: JSON.stringify(body),
      },
    ),
  deleteCell: (notebookId: string, cellId: string, revision?: number) => {
    const qs = revision !== undefined ? `?revision=${revision}` : '';
    return request<ChangeOut>(
      `/api/notebooks/${encodeURIComponent(notebookId)}/cells/${encodeURIComponent(cellId)}${qs}`,
      { method: 'DELETE' },
    );
  },
  moveCell: (
    notebookId: string,
    cellId: string,
    body: { index: number; revision?: number },
  ) =>
    request<ChangeOut>(
      `/api/notebooks/${encodeURIComponent(notebookId)}/cells/${encodeURIComponent(cellId)}/move`,
      {
        method: 'POST',
        body: JSON.stringify(body),
      },
    ),
  clearCellOutputs: (notebookId: string, cellId: string) =>
    request<ClearedOut>(
      `/api/notebooks/${encodeURIComponent(notebookId)}/cells/${encodeURIComponent(cellId)}/outputs`,
      { method: 'DELETE' },
    ),
  runCell: (notebookId: string, cellId: string, body: { timeout?: number } = {}) =>
    request<CellRunOut>(
      `/api/notebooks/${encodeURIComponent(notebookId)}/cells/${encodeURIComponent(cellId)}/run`,
      {
        method: 'POST',
        body: JSON.stringify(body),
      },
    ),
  async streamCellRun(
    notebookId: string,
    cellId: string,
    body: { timeout?: number },
    onEvent: (event: NotebookEvent) => void,
    signal?: AbortSignal,
  ): Promise<void> {
    const res = await fetch(
      `/api/notebooks/${encodeURIComponent(notebookId)}/cells/${encodeURIComponent(cellId)}/run/stream`,
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(body),
        credentials: 'same-origin',
        signal,
      },
    );
    if (!res.ok) {
      const errBody = await res.json().catch(() => null);
      throw parseApiErrorBody(res.status, errBody, res.headers);
    }
    const { sawTerminal } = await consumeSseStream<NotebookEvent>(res, onEvent, signal);
    if (!signal?.aborted && !sawTerminal) {
      throw new ApiError({
        status: 502,
        message: 'The cell stream ended unexpectedly before finishing.',
      });
    }
  },
  async streamNotebookRun(
    notebookId: string,
    body: { cells?: string[]; stop_on_error?: boolean; timeout?: number },
    onEvent: (event: NotebookEvent) => void,
    signal?: AbortSignal,
  ): Promise<void> {
    const res = await fetch(
      `/api/notebooks/${encodeURIComponent(notebookId)}/run/stream`,
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(body),
        credentials: 'same-origin',
        signal,
      },
    );
    if (!res.ok) {
      const errBody = await res.json().catch(() => null);
      throw parseApiErrorBody(res.status, errBody, res.headers);
    }
    const { sawTerminal } = await consumeSseStream<NotebookEvent>(res, onEvent, signal);
    if (!signal?.aborted && !sawTerminal) {
      throw new ApiError({
        status: 502,
        message: 'The notebook stream ended unexpectedly before finishing.',
      });
    }
  },
  listTags: () => request<TagOut[]>('/api/tags'),
  listFormats: () => request<FormatOut[]>('/api/formats'),
  search: (params: { q?: string; tag?: string; kind?: string; limit?: number }) => {
    const sp = new URLSearchParams();
    if (params.q) sp.set('q', params.q);
    if (params.tag) sp.set('tag', params.tag);
    if (params.kind) sp.set('kind', params.kind);
    if (params.limit) sp.set('limit', String(params.limit));
    return request<SearchHitOut[]>(`/api/search?${sp.toString()}`);
  },

  // Catalog
  listCatalog: (params?: {
    q?: string;
    tag?: string;
    level?: string;
    needs?: string;
    limit?: number;
    offset?: number;
  }) => {
    const sp = new URLSearchParams();
    if (params?.q) sp.set('q', params.q);
    if (params?.tag) sp.set('tag', params.tag);
    if (params?.level) sp.set('level', params.level);
    if (params?.needs) sp.set('needs', params.needs);
    if (params?.limit) sp.set('limit', String(params.limit));
    if (params?.offset) sp.set('offset', String(params.offset));
    const qs = sp.toString();
    return request<CatalogPageOut>(`/api/catalog${qs ? `?${qs}` : ''}`);
  },
  getCatalogTags: () => request<TagOut[]>('/api/catalog/tags'),
  getCatalogStatus: () => request<CatalogStatusOut>('/api/catalog/status'),
  getCatalogEntry: (id: string) => request<EntryOut>(`/api/catalog/${encodeURIComponent(id)}`),
  injectCatalogEntry: (
    entryId: string,
    body?: { notebook_id?: string; index?: number; revision?: number; title?: string },
  ) =>
    request<InjectionOut>(`/api/catalog/${encodeURIComponent(entryId)}/inject`, {
      method: 'POST',
      body: JSON.stringify(body ?? {}),
    }),

  // Closures
  getClosureStatus: () => request<ClosureStatusOut>('/api/closures/status'),
  analyseClosure: (body: {
    data?: string | Record<string, unknown> | unknown[];
    path?: string;
    root?: string;
    edges?: 'reduced' | 'all' | 'none';
  }) =>
    request<ClosureOut>('/api/closures', {
      method: 'POST',
      body: JSON.stringify(body),
    }),
  getClosureNode: (closureId: string, node: string) =>
    request<NodeDetailOut>(
      `/api/closures/${encodeURIComponent(closureId)}/nodes/${encodeURIComponent(node)}`,
    ),
  getClosureMermaid: (
    closureId: string,
    params?: { direction?: string; limit?: number; reduce?: boolean; highlight?: string },
  ) => {
    const sp = new URLSearchParams();
    if (params?.direction) sp.set('direction', params.direction);
    if (params?.limit) sp.set('limit', String(params.limit));
    if (params?.reduce !== undefined) sp.set('reduce', String(params.reduce));
    if (params?.highlight) sp.set('highlight', params.highlight);
    const qs = sp.toString();
    return request<string>(
      `/api/closures/${encodeURIComponent(closureId)}/mermaid${qs ? `?${qs}` : ''}`,
    );
  },
  getClosureWeights: (
    closureId: string,
    params?: { top?: number; by?: 'package' | 'pname' },
  ) => {
    const sp = new URLSearchParams();
    if (params?.top) sp.set('top', String(params.top));
    if (params?.by) sp.set('by', params.by);
    const qs = sp.toString();
    return request<WeightsOut>(
      `/api/closures/${encodeURIComponent(closureId)}/weights${qs ? `?${qs}` : ''}`,
    );
  },

  // Diff
  getDiffStatus: () => request<DiffStatusOut>('/api/diff/status'),
  diffDerivations: (body: {
    a: { data?: string | unknown; path?: string };
    b: { data?: string | unknown; path?: string };
    recursive?: boolean;
    max_depth?: number;
  }) =>
    request<DerivationDiffResult>('/api/diff/derivations', {
      method: 'POST',
      body: JSON.stringify(body),
    }),
  diffClosures: (body: {
    a: { data?: string | unknown; path?: string };
    b: { data?: string | unknown; path?: string };
  }) =>
    request<ClosureDiffResult>('/api/diff/closures', {
      method: 'POST',
      body: JSON.stringify(body),
    }),

  // Terminal
  listTerminalSessions: () => request<SessionOut[]>('/api/terminal/sessions'),
  openTerminalSession: (hostname?: string) =>
    request<SessionOut>('/api/terminal/sessions', {
      method: 'POST',
      body: JSON.stringify(hostname ? { hostname } : {}),
    }),
  getTerminalSession: (sessionId: string) =>
    request<SessionOut>(`/api/terminal/sessions/${encodeURIComponent(sessionId)}`),
  closeTerminalSession: (sessionId: string) =>
    request<void>(`/api/terminal/sessions/${encodeURIComponent(sessionId)}`, {
      method: 'DELETE',
    }),
  execTerminal: (sessionId: string, line: string) =>
    request<TurnOut>(`/api/terminal/sessions/${encodeURIComponent(sessionId)}/exec`, {
      method: 'POST',
      body: JSON.stringify({ line }),
    }),
  getTerminalHistory: (sessionId: string, limit?: number) => {
    const qs = limit ? `?limit=${limit}` : '';
    return request<HistoryEntryOut[]>(
      `/api/terminal/sessions/${encodeURIComponent(sessionId)}/history${qs}`,
    );
  },
  getTerminalCommands: () => request<CommandOut[]>('/api/terminal/commands'),
  getTerminalStatus: () => request<TerminalStatusOut>('/api/terminal/status'),

  // Projects (/api/projects/*)
  listProjectTemplates: () => request<ProjectTemplateOut[]>('/api/projects/templates'),
  listProjects: (sandbox: string) =>
    request<string[]>(`/api/projects?${new URLSearchParams({ sandbox }).toString()}`),
  createProject: (body: { sandbox: string; name: string; template: string }) =>
    request<string[]>('/api/projects', { method: 'POST', body: JSON.stringify(body) }),
  importProject: (body: { sandbox: string; name: string; url: string }) =>
    request<ProjectStartedOut>('/api/projects/import', {
      method: 'POST',
      body: JSON.stringify(body),
    }),
  inspectProject: (name: string, sandbox: string) =>
    request<ProjectDetailsOut>(`/api/projects/${encodeURIComponent(name)}/inspect`, {
      method: 'POST',
      body: JSON.stringify({ sandbox }),
    }),
  runProject: (name: string, body: { sandbox: string; action: ProjectAction; output?: string }) =>
    request<ProjectStartedOut>(`/api/projects/${encodeURIComponent(name)}/run`, {
      method: 'POST',
      body: JSON.stringify(body),
    }),

  // Workspace (/api/workspace/*)
  createWorkspaceTicket: () =>
    request<WorkspaceTicketOut>('/api/workspace/tickets', { method: 'POST' }),
  listSandboxes: () => request<string[]>('/api/workspace/sandboxes'),
  upsertSandbox: (body: { sandbox: string; size: SandboxSize }) =>
    request<NewSandboxOut>('/api/workspace/sandboxes', {
      method: 'POST',
      body: JSON.stringify(body),
    }),
  deleteSandbox: (name: string) =>
    request<void>(`/api/workspace/sandboxes/${encodeURIComponent(name)}`, {
      method: 'DELETE',
    }),
  listWorkspaceSessions: () => request<WorkspaceSessionOut[]>('/api/workspace/sessions'),
  createWorkspaceSession: (sandbox: string, notebook?: string) =>
    request<WorkspaceSessionOut>('/api/workspace/sessions', {
      method: 'POST',
      body: JSON.stringify({ sandbox, notebook }),
    }),
  deleteWorkspaceSession: (id: string) =>
    request<void>(`/api/workspace/sessions/${encodeURIComponent(id)}`, {
      method: 'DELETE',
    }),
  getWorkspaceStats: () => request<WorkspaceStatOut[]>('/api/workspace/stats'),
  listWorkspaceFiles: (sandbox: string, path = '.') => {
    const sp = new URLSearchParams({ sandbox, path });
    return request<string[]>(`/api/workspace/files?${sp.toString()}`);
  },
  readWorkspaceFile: (sandbox: string, path: string) => {
    const sp = new URLSearchParams({ sandbox, path });
    return request<WorkspaceFileOut>(`/api/workspace/file?${sp.toString()}`);
  },
  writeWorkspaceFile: (body: { sandbox: string; path: string; content: string }) =>
    request<void>('/api/workspace/file', {
      method: 'PUT',
      body: JSON.stringify(body),
    }),
  analyseWorkspaceClosure: (body: { sandbox: string; installable?: string }) =>
    request<WorkspaceBuildDataOut>('/api/workspace/closure', {
      method: 'POST',
      body: JSON.stringify({
        sandbox: body.sandbox,
        installable: body.installable?.trim() || './result',
      }),
    }),
  analyseWorkspaceDerivation: (body: { sandbox: string; installable?: string }) =>
    request<WorkspaceBuildDataOut>('/api/workspace/derivation', {
      method: 'POST',
      body: JSON.stringify({
        sandbox: body.sandbox,
        installable: body.installable?.trim() || './result',
      }),
    }),
};

export type { AuthUserOut, CellOut, ExecutionOut };
