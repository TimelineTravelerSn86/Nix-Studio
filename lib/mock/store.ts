import type {
  AuthUserOut,
  CellOut,
  CellType,
  ClosureOut,
  CommandOut,
  EntryOut,
  EntrySummaryOut,
  EvalMode,
  ExecutionOut,
  HistoryEntryOut,
  LoginSessionOut,
  NodeDetailOut,
  NodeOut,
  NotebookOut,
  NotebookSummaryOut,
  SessionOut,
  TokenOut,
  TurnOut,
  WeightsOut,
} from '@/lib/api/types';
import fixturesRaw from './nixstudio-fixtures.json';

export const fixtures = fixturesRaw;

export interface TerminalInternal {
  session: SessionOut;
  history: HistoryEntryOut[];
  env: Record<string, string>;
  files: Record<string, string>;
  installed: string[];
  generations: { number: number; label: string; packages: string[] }[];
  shellStack: string[];
}

export interface MockState {
  currentUser: AuthUserOut | null;
  currentSession: LoginSessionOut | null;
  sessions: LoginSessionOut[];
  tokens: (TokenOut & { secret?: string })[];
  notebooks: Map<string, NotebookOut>;
  closures: Map<string, ClosureOut>;
  terminals: Map<string, TerminalInternal>;
  execCounter: number;
}

function nowSec(): number {
  return Date.now() / 1000;
}

function randomId(len = 16): string {
  const chars = '0123456789abcdef';
  let out = '';
  for (let i = 0; i < len; i++) {
    out += chars[Math.floor(Math.random() * chars.length)];
  }
  return out;
}

export function createInitialMockState(): MockState {
  const notebooks = new Map<string, NotebookOut>();
  const seedNotebook = structuredClone(fixtures.notebook_get.response) as NotebookOut;
  notebooks.set(seedNotebook.id, seedNotebook);

  const closures = new Map<string, ClosureOut>();
  const samples = fixtures.closure_samples as unknown as Record<string, ClosureOut>;
  for (const closure of Object.values(samples)) {
    closures.set(closure.id, structuredClone(closure));
  }

  return {
    currentUser: null,
    currentSession: null,
    sessions: [],
    tokens: [],
    notebooks,
    closures,
    terminals: new Map(),
    execCounter: 5,
  };
}

const globalForMock = globalThis as unknown as { __nixStudioMockState?: MockState };

export function getMockState(): MockState {
  if (!globalForMock.__nixStudioMockState) {
    globalForMock.__nixStudioMockState = createInitialMockState();
  }
  return globalForMock.__nixStudioMockState;
}

export function notebookToSummary(nb: NotebookOut): NotebookSummaryOut {
  return {
    id: nb.id,
    title: nb.title,
    tags: nb.tags,
    cell_count: nb.cells.length,
    created_at: nb.created_at,
    updated_at: nb.updated_at,
    revision: nb.revision,
  };
}

export function computeNodeDetail(closure: ClosureOut, selector: string): NodeDetailOut | null {
  const lower = selector.toLowerCase();
  const byId = new Map<string, NodeOut>(closure.nodes.map((n) => [n.id, n]));

  let target = byId.get(selector);
  if (!target) {
    target = closure.nodes.find((n) => n.hash === selector || n.name === selector);
  }
  if (!target) {
    const matches = closure.nodes.filter((n) => n.pname.toLowerCase() === lower);
    if (matches.length >= 1) target = matches[0];
  }
  if (!target) return null;

  const refIds = closure.edges.filter(([from]) => from === target.id).map(([, to]) => to);
  const referrerIds = closure.edges.filter(([, to]) => to === target.id).map(([from]) => from);

  const references = refIds.map((id) => byId.get(id)).filter((n): n is NodeOut => Boolean(n));
  const referrers = referrerIds.map((id) => byId.get(id)).filter((n): n is NodeOut => Boolean(n));

  // Shortest BFS path from any root to target
  let why: NodeOut[] = [target];
  const adj = new Map<string, string[]>();
  for (const [from, to] of closure.edges) {
    const list = adj.get(from) ?? [];
    list.push(to);
    adj.set(from, list);
  }

  const queue: string[][] = closure.roots.map((r) => [r]);
  const visited = new Set<string>(closure.roots);
  while (queue.length > 0) {
    const path = queue.shift()!;
    const last = path[path.length - 1]!;
    if (last === target.id) {
      why = path.map((id) => byId.get(id)).filter((n): n is NodeOut => Boolean(n));
      break;
    }
    for (const next of adj.get(last) ?? []) {
      if (!visited.has(next)) {
        visited.add(next);
        queue.push([...path, next]);
      }
    }
  }

  return {
    node: target,
    references,
    referrers,
    why,
    deriver: `${target.path}.drv`,
    missing: [],
  };
}

export function computeWeights(
  closure: ClosureOut,
  top?: number,
  by: 'package' | 'pname' = 'package',
): WeightsOut {
  const buckets = new Map<string, { key: string; name: string; size: number; count: number }>();
  for (const n of closure.nodes) {
    const key = by === 'pname' ? n.pname : n.id;
    const name = by === 'pname' ? n.pname : n.name;
    const existing = buckets.get(key);
    if (existing) {
      existing.size += n.size;
      existing.count += 1;
    } else {
      buckets.set(key, { key, name, size: n.size, count: 1 });
    }
  }

  const sorted = Array.from(buckets.values()).sort((a, b) => b.size - a.size);
  const total = closure.total_size || sorted.reduce((s, item) => s + item.size, 0);
  const limit = top && top > 0 ? top : sorted.length;
  const head = sorted.slice(0, limit).map((item) => ({
    ...item,
    percent: total > 0 ? (item.size / total) * 100 : 0,
  }));
  const tail = sorted.slice(limit);
  const otherSize = tail.reduce((s, item) => s + item.size, 0);
  const otherCount = tail.reduce((s, item) => s + item.count, 0);

  return {
    total,
    items: head,
    other:
      tail.length > 0
        ? {
            key: 'other',
            name: `other (${tail.length})`,
            size: otherSize,
            percent: total > 0 ? (otherSize / total) * 100 : 0,
            count: otherCount,
          }
        : null,
  };
}

export function generateMermaid(
  closure: ClosureOut,
  highlight?: string,
  direction = 'TD',
  limit = 25,
): string {
  const nodes = closure.nodes.slice(0, limit);
  const idMap = new Map<string, string>();
  nodes.forEach((n, idx) => idMap.set(n.id, `n${idx}`));

  const lines = [
    `graph ${direction}`,
    `  %% ${closure.path_count} packages, ${(closure.total_size / (1024 * 1024)).toFixed(1)} MiB`,
  ];

  for (const n of nodes) {
    const alias = idMap.get(n.id)!;
    const sizeLabel =
      n.size >= 1024 * 1024
        ? `${(n.size / (1024 * 1024)).toFixed(1)} MiB`
        : `${(n.size / 1024).toFixed(1)} KiB`;
    lines.push(`  ${alias}["${n.pname} ${n.version}<br/>${sizeLabel}"]`);
  }

  let linkIdx = 0;
  const highlightedLinks: number[] = [];
  let whyIds = new Set<string>();

  if (highlight) {
    const detail = computeNodeDetail(closure, highlight);
    if (detail) {
      whyIds = new Set(detail.why.map((n) => n.id));
    }
  }

  for (const [from, to] of closure.edges) {
    const a = idMap.get(from);
    const b = idMap.get(to);
    if (!a || !b) continue;
    lines.push(`  ${a} --> ${b}`);
    if (whyIds.has(from) && whyIds.has(to)) {
      highlightedLinks.push(linkIdx);
    }
    linkIdx += 1;
  }

  if (whyIds.size > 0) {
    const aliases = Array.from(whyIds)
      .map((id) => idMap.get(id))
      .filter((x): x is string => Boolean(x));
    if (aliases.length > 0) {
      lines.push('  classDef onpath stroke:#F5B84B,stroke-width:3px');
      lines.push(`  class ${aliases.join(',')} onpath`);
    }
    for (const idx of highlightedLinks) {
      lines.push(`  linkStyle ${idx} stroke:#F5B84B,stroke-width:3px`);
    }
  }

  return lines.join('\n') + '\n';
}

function buildPreparedAnswers(): Map<string, string> {
  const answers = new Map<string, string>();
  const normalize = (s: string) => s.replace(/\s+/g, ' ').trim();
  answers.set(normalize('let x = 2; in x * 21'), '42\n');
  answers.set(normalize('1 + 1'), '2\n');
  answers.set(normalize('1'), '1\n');
  answers.set(normalize('builtins.hashString "sha256" "hello"'), '"2cf24dba5fb0a30e26e83b2ac5b9e29e1b161e5c1fa7425e73043362938b9824"\n');
  answers.set(normalize('builtins.hashString "md5" ""'), '"d41d8cd98f00b204e9800998ecf8427e"\n');
  answers.set(normalize('builtins.parseDrvName "hello-2.12.1"'), '{ name = "hello"; version = "2.12.1"; }\n');
  answers.set(normalize('builtins.compareVersions "2.38-27" "2.39-5"'), '-1\n');
  answers.set(normalize('builtins.compareVersions "1.9" "1.10"'), '-1\n');
  answers.set(normalize('builtins.compareVersions "1.0pre" "1.0"'), '-1\n');

  const entries = fixtures.catalog_entries as unknown as Record<string, EntryOut>;
  for (const entry of Object.values(entries)) {
    for (const cell of entry.cells) {
      if (cell.kind === 'nix' && cell.expected) {
        answers.set(normalize(cell.source), cell.expected);
      }
    }
  }
  return answers;
}

const PREPARED_NIX_ANSWERS = buildPreparedAnswers();

export function simulateRun(
  code: string,
  kind: 'nix' | 'bash' = 'nix',
  mode: EvalMode = 'eval',
): ExecutionOut {
  const normalized = code.replace(/\s+/g, ' ').trim();
  if (kind === 'bash') {
    const echoMatch = /^echo\s+(.*)$/.exec(code.trim());
    const stdout = echoMatch
      ? `${(echoMatch[1] ?? '').replace(/^["']|["']$/g, '')}\n`
      : '';
    if (echoMatch) {
      return {
        runner: 'simulated',
        command: 'bash -c <code>  (simulated)',
        stdout,
        stderr: '',
        exit_code: 0,
        duration_ms: 0.42,
        timed_out: false,
        truncated: false,
        ok: true,
      };
    }
    return {
      runner: 'simulated',
      command: 'bash -c <code>  (simulated)',
      stdout: '',
      stderr:
        'error: the simulated runner only answers simple echo commands. Install bash on the server for real execution.\n',
      exit_code: 1,
      duration_ms: 0.31,
      timed_out: false,
      truncated: false,
      ok: false,
    };
  }

  const known = PREPARED_NIX_ANSWERS.get(normalized);
  if (known !== undefined) {
    return {
      runner: 'simulated',
      command:
        mode === 'instantiate'
          ? 'nix-instantiate --expr <code> (simulated)'
          : 'nix-instantiate --eval --strict --expr <code> (simulated)',
      stdout: known,
      stderr: '',
      exit_code: 0,
      duration_ms: 0.85,
      timed_out: false,
      truncated: false,
      ok: true,
    };
  }

  if (mode === 'instantiate' && normalized.includes('derivation')) {
    const nameMatch = /name\s*=\s*"([^"]+)"/.exec(code);
    const pkgName = nameMatch ? nameMatch[1] : 'app';
    return {
      runner: 'simulated',
      command: 'nix-instantiate --expr <code> (simulated)',
      stdout: `/nix/store/${randomId(32)}-${pkgName}.drv\n`,
      stderr: '',
      exit_code: 0,
      duration_ms: 1.4,
      timed_out: false,
      truncated: false,
      ok: true,
    };
  }

  // Simple arithmetic fallback for tiny learner experiments like "2 + 3" or "6 * 7"
  if (/^\d+\s*[+\-*]\s*\d+$/.test(normalized) && normalized !== '1 + 123456') {
    const match = /^(\d+)\s*([+\-*])\s*(\d+)$/.exec(normalized);
    if (match) {
      const a = Number(match[1]);
      const op = match[2];
      const b = Number(match[3]);
      const result = op === '+' ? a + b : op === '-' ? a - b : a * b;
      return {
        runner: 'simulated',
        command: 'nix-instantiate --eval --strict --expr <code> (simulated)',
        stdout: `${result}\n`,
        stderr: '',
        exit_code: 0,
        duration_ms: 0.35,
        timed_out: false,
        truncated: false,
        ok: true,
      };
    }
  }

  return structuredClone(fixtures.run_unknown_simulated.response) as ExecutionOut;
}

export function simulateTerminalExec(term: TerminalInternal, rawLine: string): TurnOut {
  const line = rawLine.trim();
  const s = term.session;
  s.commands += 1;
  s.last_used_at = nowSec();

  const makeTurn = (
    stdout: string,
    stderr: string,
    exit_code: number,
    ended = false,
  ): TurnOut => {
    term.history.push({ number: term.history.length + 1, line: rawLine, exit_code });
    return {
      line: rawLine,
      stdout,
      stderr,
      exit_code,
      ok: exit_code === 0,
      prompt: s.prompt,
      cwd: s.cwd,
      duration_ms: 0.38,
      truncated: false,
      ended,
    };
  };

  if (!line) return makeTurn('', '', 0);

  if (line === 'help') {
    return makeTurn(fixtures.terminal_exec_0.response.stdout, '', 0);
  }
  if (line.startsWith('help ')) {
    const cmdName = line.slice(5).trim();
    const cmd = (fixtures.terminal_commands.response as CommandOut[]).find((c) => c.name === cmdName);
    if (cmd) {
      return makeTurn(`${cmd.name} — ${cmd.summary}\nUsage: ${cmd.usage}\n`, '', 0);
    }
    return makeTurn('', `help: no help topic for '${cmdName}'\n`, 1);
  }
  if (line === 'nix-env -iA nixos.hello && hello') {
    if (!term.installed.includes('hello-2.12.1')) term.installed.push('hello-2.12.1');
    return makeTurn(
      fixtures.terminal_exec_1.response.stdout,
      fixtures.terminal_exec_1.response.stderr,
      0,
    );
  }
  if (line === 'nix-env -q') {
    return makeTurn(term.installed.length ? term.installed.join('\n') + '\n' : '', '', 0);
  }
  if (line === 'nix-env --list-generations') {
    return makeTurn(
      term.generations
        .map((g) => `   ${g.number}   2026-12-23 20:57:00   ${g.label}`)
        .join('\n') + '\n',
      '',
      0,
    );
  }
  if (line === 'nix-shell -p cowsay' || line.startsWith('nix-shell -p ')) {
    const pkgs = line.slice('nix-shell -p '.length).trim();
    term.shellStack.push('nix-shell');
    s.mode = 'nix-shell';
    s.shell_depth = term.shellStack.length;
    s.prompt = '[nix-shell:~]$ ';
    return makeTurn(
      '',
      `this path will be fetched (0.01 MiB download, 0.06 MiB unpacked):\n  /nix/store/vy618azsk6g8miy681nljb6xaaxly5ba-${pkgs || 'cowsay'}-3.7.0\ncopying path '/nix/store/vy618azsk6g8miy681nljb6xaaxly5ba-${pkgs || 'cowsay'}-3.7.0' from 'https://cache.nixos.org'...\n`,
      0,
    );
  }
  if (line.startsWith('cowsay ')) {
    const msg = line.slice(7).trim() || 'moo';
    const border = '_'.repeat(msg.length + 2);
    const dash = '-'.repeat(msg.length + 2);
    const cow = ` ${border}\n< ${msg} >\n ${dash}\n        \\   ^__^\n         \\  (oo)\\_______\n            (__)\\       )\\/\\\n                ||----w |\n                ||     ||\n`;
    return makeTurn(cow, '', 0);
  }
  if (line === 'nix repl') {
    term.shellStack.push('repl');
    s.mode = 'repl';
    s.shell_depth = term.shellStack.length;
    s.prompt = 'nix-repl> ';
    return makeTurn('Welcome to Nix 2.18.1. Type :? for help.\n\n', '', 0);
  }
  if (s.mode === 'repl' && (line === ':q' || line === ':quit')) {
    term.shellStack.pop();
    s.shell_depth = term.shellStack.length;
    s.mode = term.shellStack[term.shellStack.length - 1] ?? 'shell';
    s.prompt = s.mode === 'nix-shell' ? '[nix-shell:~]$ ' : `[${s.user}@${s.hostname}:~]$ `;
    return makeTurn('', '', 0);
  }
  if (line === 'exit') {
    if (term.shellStack.length > 0) {
      term.shellStack.pop();
      s.shell_depth = term.shellStack.length;
      s.mode = term.shellStack[term.shellStack.length - 1] ?? 'shell';
      s.prompt =
        s.mode === 'nix-shell'
          ? '[nix-shell:~]$ '
          : s.mode === 'repl'
            ? 'nix-repl> '
            : `[${s.user}@${s.hostname}:~]$ `;
      return makeTurn('', 'exit\n', 0, false);
    }
    return makeTurn('', 'exit\n', 0, true);
  }
  if (line === 'sudo nixos-rebuild switch') {
    const nextGen = term.generations.length + 1;
    term.generations.push({ number: nextGen, label: '(current)', packages: [...term.installed] });
    return makeTurn(
      `Done. The new configuration is /nix/store/${randomId(32)}-nixos-system-${s.hostname}-24.05\n`,
      `building Nix...\nbuilding the system configuration...\nactivating the configuration...\nsetting up /etc...\nswitched to generation ${nextGen}\n`,
      0,
    );
  }
  if (line === 'nixos-rebuild list-generations') {
    return makeTurn(
      term.generations
        .map((g) => `${g.number}   2026-12-23 20:57:00   NixOS 24.05   ${g.label}`)
        .join('\n') + '\n',
      '',
      0,
    );
  }
  if (line === 'nixos-version') {
    return makeTurn('24.05.20261223 (Uakari)\n', '', 0);
  }
  if (line === 'whoami') return makeTurn(`${s.user}\n`, '', 0);
  if (line === 'hostname') return makeTurn(`${s.hostname}\n`, '', 0);
  if (line === 'pwd') return makeTurn(`${s.cwd}\n`, '', 0);
  if (line.startsWith('uname')) {
    return makeTurn('Linux nixos 6.6.32 #1-NixOS SMP x86_64 GNU/Linux\n', '', 0);
  }
  if (line === 'ls' || line.startsWith('ls ')) {
    return makeTurn('configuration.nix  hello.nix  result\n', '', 0);
  }
  if (line === 'hello') {
    if (term.installed.some((p) => p.startsWith('hello'))) {
      return makeTurn('Hello, world!\n', '', 0);
    }
    return makeTurn(
      '',
      'The program "hello" is not in your PATH. Try: nix-env -iA nixos.hello\n',
      127,
    );
  }
  if (line === 'history') {
    return makeTurn(
      term.history.map((h) => `  ${h.number}  ${h.line}`).join('\n') + '\n',
      '',
      0,
    );
  }
  if (line.startsWith('echo ')) {
    return makeTurn(`${line.slice(5).replace(/^["']|["']$/g, '')}\n`, '', 0);
  }
  if (line === 'true') return makeTurn('', '', 0);
  if (line === 'false') return makeTurn('', '', 1);
  if (line === 'systemctl status' || line.startsWith('systemctl ')) {
    return makeTurn('● nix-daemon.service - Nix Daemon\n   Active: active (running)\n', '', 0);
  }

  const cmdWord = line.split(/\s+/)[0] || line;
  return makeTurn('', `bash: ${cmdWord}: command not found\n`, 127);
}

export function getCatalogEntriesArray(): EntryOut[] {
  const entries = fixtures.catalog_entries as unknown as Record<string, EntryOut>;
  return Object.values(entries);
}

export function getCatalogSummariesArray(): EntrySummaryOut[] {
  return fixtures.catalog_list.response.items as EntrySummaryOut[];
}

export function makeEmptyCell(kind: CellType, source = '', mode: EvalMode = 'eval'): CellOut {
  return {
    id: randomId(12),
    kind,
    source,
    mode,
    json_output: false,
    execution_count: null,
    outputs: [],
    last_run: null,
    metadata: {},
  };
}

export function createNewNotebook(
  title?: string,
  tags: string[] = [],
  cells: { kind: CellType; source: string; mode?: EvalMode; json_output?: boolean }[] = [],
): NotebookOut {
  const ts = nowSec();
  const nb: NotebookOut = {
    id: randomId(16),
    title: title?.trim() || 'Untitled',
    tags: Array.from(new Set(tags.map((t) => t.trim()).filter(Boolean))).sort(),
    metadata: {},
    revision: 1,
    created_at: ts,
    updated_at: ts,
    cells: cells.map((c) => ({
      ...makeEmptyCell(c.kind, c.source, c.mode ?? 'eval'),
      json_output: Boolean(c.json_output),
    })),
  };
  return nb;
}

export function createTerminalSession(user: string, hostname = 'nixos'): TerminalInternal {
  const ts = nowSec();
  const id = randomId(16);
  return {
    session: {
      id,
      user,
      hostname,
      cwd: `/home/${user}`,
      prompt: `[${user}@${hostname}:~]$ `,
      mode: 'shell',
      shell_depth: 0,
      commands: 0,
      created_at: ts,
      last_used_at: ts,
    },
    history: [],
    env: { USER: user, HOME: `/home/${user}`, SHELL: '/run/current-system/sw/bin/bash' },
    files: {},
    installed: [],
    generations: [{ number: 1, label: '(current)', packages: [] }],
    shellStack: [],
  };
}
