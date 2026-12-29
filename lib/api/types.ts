// Exact API types derived from openapi.json

export type CellType = 'markdown' | 'nix' | 'bash';
export type CellKind = 'nix' | 'bash';
export type EvalMode = 'eval' | 'instantiate';
export type Level = 'beginner' | 'intermediate' | 'advanced';
export type Needs = 'pure' | 'nixpkgs';
export type OutStream = 'stdout' | 'stderr';

export interface ValidationErrorItem {
  loc: (string | number)[];
  msg: string;
  type: string;
}

export interface AuthUserOut {
  id: string;
  kind: 'member' | 'demo' | 'builtin';
  provider: string;
  name: string;
  email: string | null;
  avatar_url: string | null;
  created_at: number;
  expires_at: number | null;
}

export interface LoginSessionOut {
  id: string;
  agent: string;
  created_at: number;
  last_seen_at: number;
  expires_at: number;
  current: boolean;
}

export interface TokenOut {
  id: string;
  name: string;
  scopes: string[];
  hint: string;
  created_at: number;
  last_used_at: number | null;
  expires_at: number;
}

export interface NewTokenOut extends TokenOut {
  token: string;
}

export interface MeOut {
  user: AuthUserOut;
  session: LoginSessionOut | null;
  mode: 'required' | 'open' | string;
  token?: TokenOut | null;
}

export interface ProviderOut {
  id: string;
  label: string;
  login_url: string;
}

export interface DemoInfoOut {
  enabled: boolean;
  ttl: number;
  needs_password: boolean;
}

export interface ProvidersOut {
  mode: string;
  providers: ProviderOut[];
  demo: DemoInfoOut;
}

export interface SignedInOut {
  user: AuthUserOut;
  expires_at: number;
}

export interface ErasedOut {
  erased: Record<string, number>;
}

export interface RunnerStatusOut {
  mode: string;
  nix_available: boolean;
  bash_enabled: boolean;
  sandbox: string;
  active: number;
  waiting: number;
  concurrency: number;
  queue_size: number;
}

export interface ExecutionOut {
  runner: string;
  command: string;
  stdout: string;
  stderr: string;
  exit_code: number | null;
  duration_ms: number;
  timed_out: boolean;
  truncated: boolean;
  ok: boolean;
}

export interface OutputOut {
  stream: OutStream;
  text: string;
}

export interface LastRunOut {
  runner: string;
  command: string;
  exit_code: number | null;
  duration_ms: number;
  timed_out: boolean;
  truncated: boolean;
  ran_at: number;
  ok: boolean;
}

export interface CellOut {
  id: string;
  kind: CellType;
  source: string;
  mode: EvalMode;
  json_output: boolean;
  execution_count: number | null;
  outputs: OutputOut[];
  last_run: LastRunOut | null;
  metadata: Record<string, unknown>;
  /** The saved output was made from older inputs. */
  stale?: boolean;
}

export interface NotebookOut {
  id: string;
  title: string;
  tags: string[];
  metadata: Record<string, unknown>;
  revision: number;
  created_at: number;
  updated_at: number;
  cells: CellOut[];
}

export interface NotebookSummaryOut {
  id: string;
  title: string;
  tags: string[];
  cell_count: number;
  created_at: number;
  updated_at: number;
  revision: number;
}

export interface PageOut {
  items: NotebookSummaryOut[];
  total: number;
  limit: number;
  offset: number;
}

export interface ChangeOut {
  revision: number;
  updated_at: number;
  cell: CellOut | null;
  /** Every cell whose saved output is now out of date. */
  stale?: string[];
}

export interface ClearedOut {
  cleared: number;
}

export interface ImportOut {
  notebook: NotebookOut;
  warnings: string[];
}

export interface TagOut {
  tag: string;
  count: number;
}

export interface FormatOut {
  name: string;
  extension: string;
  media_type: string;
  description: string;
}

export interface SearchHitOut {
  notebook_id: string;
  notebook_title: string;
  match: 'title' | 'tag' | 'cell' | string;
  cell_id: string | null;
  cell_index: number | null;
  kind: CellType | null;
  line: number | null;
  snippet: string;
}

export interface EntrySummaryOut {
  id: string;
  title: string;
  summary: string;
  level: Level;
  needs: Needs;
  tags: string[];
  cell_count: number;
  runnable_count: number;
  has_closure: boolean;
  has_diff: boolean;
}

export interface EntryCellOut {
  kind: CellType;
  source: string;
  mode: EvalMode;
  json_output: boolean;
  expected: string | null;
}

export interface EntryOut extends EntrySummaryOut {
  cells: EntryCellOut[];
  closure: string | null;
  diff: string[] | null;
  related: string[];
}

export interface CatalogPageOut {
  items: EntrySummaryOut[];
  total: number;
  limit: number;
  offset: number;
}

export interface CatalogStatusOut {
  entries: number;
  tags: number;
  sources: string[];
  can_inject: boolean;
  simulated_answers: number;
}

export interface InjectionOut {
  entry: string;
  created: boolean;
  notebook_id: string;
  revision: number;
  cells: CellOut[];
}

export interface ClosureStatusOut {
  nix_available: boolean;
  installables_allowed: boolean;
  samples: string[];
  cached: number;
}

export interface NodeOut {
  id: string;
  path: string;
  hash: string;
  name: string;
  pname: string;
  version: string;
  size: number;
  closure_size: number;
  closure_count: number;
  references: number;
  referrers: number;
  depth: number;
  in_cycle: boolean;
}

export interface WeightItemOut {
  key: string;
  name: string;
  size: number;
  percent: number;
  count: number;
}

export interface WeightsOut {
  total: number;
  items: WeightItemOut[];
  other: WeightItemOut | null;
}

export interface ClosureOut {
  id: string;
  roots: string[];
  complete: boolean;
  path_count: number;
  edge_count: number;
  total_size: number;
  warnings: string[];
  nodes: NodeOut[];
  edges: [string, string][];
  layers: string[][];
  weights: WeightsOut;
}

export interface NodeDetailOut {
  node: NodeOut;
  references: NodeOut[];
  referrers: NodeOut[];
  why: NodeOut[];
  deriver: string | null;
  missing: string[];
}

export interface DiffStatusOut {
  nix_available: boolean;
  samples: string[];
}

export interface DiffDerivationRef {
  id: string;
  path: string;
  name: string;
  pname: string;
  version: string;
}

export interface DiffTokenOp {
  op: 'equal' | 'insert' | 'delete' | string;
  text: string;
}

export interface EnvChange {
  key: string;
  kind: string;
  category: string;
  only_hashes: boolean;
  a: string;
  b: string;
  diff: {
    style: string;
    ops: DiffTokenOp[];
    hunks: unknown[];
    only_hashes: boolean;
    truncated: boolean;
  };
}

export interface SourceChange {
  name: string;
  kind: string;
  a: string | null;
  b: string | null;
}

export interface InputChange {
  pname: string;
  kind: string;
  a: DiffDerivationRef | null;
  b: DiffDerivationRef | null;
  outputs_a: string[];
  outputs_b: string[];
  diff: DerivationDiff | null;
  shared: boolean;
}

export interface DerivationDiff {
  a: DiffDerivationRef;
  b: DiffDerivationRef;
  identical: boolean;
  system: string | null;
  builder: string | null;
  args: string[] | null;
  outputs_added: string[];
  outputs_removed: string[];
  env: EnvChange[];
  sources: SourceChange[];
  inputs: InputChange[];
}

export interface DiffSummary {
  compared: number;
  upgraded: { pname: string; from: string; to: string }[];
  downgraded: { pname: string; from: string; to: string }[];
  added: string[];
  removed: string[];
  rebuilt: number;
  flags: { derivation: string; key: string }[];
  env_changed: number;
  sources_changed: number;
  stopped_early: boolean;
}

export interface DerivationDiffResult {
  root: DerivationDiff;
  summary: DiffSummary;
  warnings: string[];
}

export interface ClosureDiffChange {
  pname: string;
  kind: string;
  a_versions: string[];
  b_versions: string[];
  size_a: number;
  size_b: number;
  delta: number;
}

export interface ClosureDiffResult {
  changes: ClosureDiffChange[];
  counts: {
    added: number;
    removed: number;
    changed: number;
    rebuilt: number;
    unchanged: number;
  };
  paths_a: number;
  paths_b: number;
  size_a: number;
  size_b: number;
  delta: number;
  warnings: string[];
}

export interface SessionOut {
  id: string;
  user: string;
  hostname: string;
  cwd: string;
  prompt: string;
  mode: string;
  shell_depth: number;
  commands: number;
  created_at: number;
  last_used_at: number;
}

export interface TurnOut {
  line: string;
  stdout: string;
  stderr: string;
  exit_code: number;
  ok: boolean;
  prompt: string;
  cwd: string;
  duration_ms: number;
  truncated: boolean;
  ended: boolean;
}

export interface HistoryEntryOut {
  number: number;
  line: string;
  exit_code: number;
}

export interface CommandOut {
  name: string;
  group: string;
  summary: string;
  usage: string;
}

export interface TerminalStatusOut {
  sessions: number;
  max_sessions: number;
  commands: number;
  packages: number;
  eval_available: boolean;
}

export interface HealthComponent {
  status: string;
  detail: string;
  data?: Record<string, unknown>;
}

export interface HealthResponse {
  status: string;
  state: string;
  components: Record<string, HealthComponent>;
  impact?: Record<string, { status: string; blocked_by: string[] }>;
}

export type RunEvent =
  | { event: 'started'; data: { runner: string } }
  | { event: 'output'; data: { stream: OutStream; text: string } }
  | { event: 'finished'; data: { execution: ExecutionOut } }
  | { event: 'error'; data: { status: number; detail: string } };

export type NotebookEvent =
  | { event: 'started'; data: { cell_id: string; runner: string } }
  | { event: 'output'; data: { cell_id: string; stream: OutStream; text: string } }
  | {
      event: 'finished';
      data: { cell_id: string; stored: boolean; cell: CellOut; execution: ExecutionOut };
    }
  | { event: 'skipped'; data: { cell_id: string; reason: string } }
  | { event: 'done'; data: { ran: number; failed: number; skipped: number; stopped: boolean } }
  | { event: 'error'; data: { status: number; detail: string } };

// Real Nix Workspace endpoints (/api/workspace/*)

export type SandboxSize = 'small' | 'standard' | 'large';

export interface WorkspaceTicketOut {
  ticket: string;
}

export interface WorkspaceSessionOut {
  id: string;
  sandbox: string;
  /** Present when the terminal was opened with a notebook's nixpkgs lock. */
  nixpkgs?: string;
}

export interface WorkspaceStatOut {
  sandbox: string;
  cpu: string;
  memory: string;
  memory_percent: string;
  processes: string;
}

export interface WorkspaceFileOut {
  path: string;
  content: string;
}

export interface CellRunOut {
  cell: CellOut;
  execution: ExecutionOut;
  stored: boolean;
}

export interface NewSandboxOut {
  sandbox: string;
  size: SandboxSize;
}

export interface WorkspaceBuildDataOut {
  data: string;
}

// Notebook sharing endpoints (/api/notebooks/{id}/share, /api/shared/{token})

export interface LinkOut {
  token: string;
}

export interface SharedCellOut {
  kind: string;
  source: string;
  mode: string;
  json_output: boolean;
}

export interface SharedOut {
  title: string;
  cells: SharedCellOut[];
}

export interface CopyOut {
  notebook_id: string;
}

// Projects endpoints (/api/projects/*)

export type ProjectAction =
  | 'build'
  | 'run'
  | 'develop'
  | 'check'
  | 'show'
  | 'update'
  | 'format'
  | 'lint'
  | 'evaluate';

export interface TemplateOut {
  id: string;
  title: string;
  summary: string;
  files: string[];
}

export interface ProjectOutputOut {
  kind: string;
  name: string;
  title: string;
}

export interface ProjectInputOut {
  name: string;
  source: string;
  revision: string;
  modified: number;
}

export interface ProjectDetailsOut {
  name: string;
  path: string;
  description: string;
  system: string;
  outputs: ProjectOutputOut[];
  inputs: ProjectInputOut[];
  formatter: boolean;
}

export interface ProblemOut {
  file: string;
  line: number;
  column: number;
  message: string;
}

export interface MatchOut {
  name: string;
  version: string;
  description: string;
}

export interface StartedOut {
  session: string;
  command: string;
}

export interface NewProjectIn {
  sandbox?: string;
  name: string;
  template: string;
}

export interface ImportProjectIn {
  sandbox?: string;
  name: string;
  url: string;
}

export interface RunProjectIn {
  sandbox?: string;
  action: ProjectAction;
  output?: string;
}

export interface RenameProjectIn {
  sandbox?: string;
  to: string;
}

export interface SearchProjectIn {
  sandbox?: string;
  kind?: 'packages' | 'options';
  term: string;
}

