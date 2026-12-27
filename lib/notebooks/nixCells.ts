import type { CellType } from '@/lib/api/types';

export type NixpkgsRefKind = 'commit' | 'branch';

export interface NixpkgsLockInfo {
  ref: string;
  kind: NixpkgsRefKind;
  cellId: string;
  cellIndex: number;
  lineIndex: number;
}

export interface NixCellLike {
  id: string;
  kind: CellType;
  source: string;
}

export const NIXPKGS_COMMIT_RE = /^[0-9a-f]{40}$/;
export const NIXPKGS_BRANCH_RE = /^nixos-\d{2}\.\d{2}$/;
export const NIXPKGS_LINE_RE = /^(\s*#\s*nixpkgs\s*:\s*)(\S+)(.*)$/;

/**
 * Classifies a nixpkgs reference as a 40-character commit, which locks, or a nixos-YY.MM
 * branch, which the server refuses because it moves. Returns null if it is neither.
 */
export function classifyNixpkgsRef(raw: string): NixpkgsRefKind | null {
  const ref = raw.trim();
  if (!ref) return null;
  if (NIXPKGS_COMMIT_RE.test(ref)) return 'commit';
  if (NIXPKGS_BRANCH_RE.test(ref)) return 'branch';
  return null;
}

export function describeNixpkgsRefKind(kind: NixpkgsRefKind): 'locked' | 'not a lock' {
  return kind === 'commit' ? 'locked' : 'not a lock';
}

/** The command that prints the commit a branch is at now. */
export function commitOfBranchCommand(branch: string): string {
  return `git ls-remote https://github.com/NixOS/nixpkgs ${branch}`;
}

/**
 * Finds the active `# nixpkgs: <ref>` directive across all Nix cells.
 * Scans cells in notebook order and returns the first valid match.
 */
export function findNotebookNixpkgsLock(cells: NixCellLike[]): NixpkgsLockInfo | null {
  for (let cellIndex = 0; cellIndex < cells.length; cellIndex++) {
    const cell = cells[cellIndex];
    if (!cell || cell.kind !== 'nix') continue;
    const lines = cell.source.split('\n');
    for (let lineIndex = 0; lineIndex < lines.length; lineIndex++) {
      const match = NIXPKGS_LINE_RE.exec(lines[lineIndex] ?? '');
      if (!match) continue;
      const ref = (match[2] ?? '').trim();
      const kind = classifyNixpkgsRef(ref);
      if (kind) {
        return { ref, kind, cellId: cell.id, cellIndex, lineIndex };
      }
    }
  }
  return null;
}

/**
 * Removes all `# nixpkgs: <ref>` directive lines from a Nix cell source.
 */
export function stripNixpkgsLockLines(source: string): string {
  const lines = source.split('\n');
  const kept = lines.filter((line) => !NIXPKGS_LINE_RE.test(line));
  return kept.join('\n');
}

/**
 * Sets `# nixpkgs: <commit>` as the first line of the first Nix cell, removing
 * any existing `# nixpkgs:` directive lines from all Nix cells.
 */
export function setNotebookNixpkgsLock(
  cells: NixCellLike[],
  rawRef: string,
): { updates: { id: string; source: string }[]; ref: string } | { error: string } {
  const typed = rawRef.trim();
  if (classifyNixpkgsRef(typed) === 'branch') {
    return { error: `A branch moves. Get its commit with: ${commitOfBranchCommand(typed)}` };
  }
  const ref = typed.toLowerCase();
  if (classifyNixpkgsRef(ref) !== 'commit') {
    return { error: 'Enter a 40-character commit hash.' };
  }
  const firstNix = cells.find((c) => c.kind === 'nix');
  if (!firstNix) {
    return { error: 'Add a Nix cell first to pin nixpkgs.' };
  }

  const directive = `# nixpkgs: ${ref}`;
  const updates: { id: string; source: string }[] = [];

  for (const cell of cells) {
    if (cell.kind !== 'nix') continue;
    const cleaned = stripNixpkgsLockLines(cell.source);
    if (cell.id === firstNix.id) {
      const trimmedLead = cleaned.replace(/^\n+/, '');
      const nextSource = trimmedLead ? `${directive}\n${trimmedLead}` : directive;
      if (nextSource !== cell.source) {
        updates.push({ id: cell.id, source: nextSource });
      }
    } else if (cleaned !== cell.source) {
      updates.push({ id: cell.id, source: cleaned });
    }
  }

  return { updates, ref };
}

/**
 * Removes `# nixpkgs: <ref>` directive lines from every Nix cell that has one.
 */
export function removeNotebookNixpkgsLock(cells: NixCellLike[]): { id: string; source: string }[] {
  const updates: { id: string; source: string }[] = [];
  for (const cell of cells) {
    if (cell.kind !== 'nix') continue;
    const cleaned = stripNixpkgsLockLines(cell.source);
    if (cleaned !== cell.source) {
      const nextSource = cleaned.replace(/^\n+/, '');
      updates.push({ id: cell.id, source: nextSource });
    }
  }
  return updates;
}

/**
 * Strips leading Nix whitespace, line comments (# ...), and block comments (/* ... *\/)
 * so we can inspect the first real token of a Nix cell.
 */
function skipLeadingCommentsAndSpace(source: string): string {
  let i = 0;
  const len = source.length;
  while (i < len) {
    const ch = source[i];
    if (ch === ' ' || ch === '\t' || ch === '\n' || ch === '\r') {
      i += 1;
      continue;
    }
    if (ch === '#') {
      while (i < len && source[i] !== '\n') i += 1;
      continue;
    }
    if (ch === '/' && source[i + 1] === '*') {
      i += 2;
      while (i < len - 1 && !(source[i] === '*' && source[i + 1] === '/')) i += 1;
      i += 2;
      continue;
    }
    break;
  }
  return source.slice(i);
}

const IDENT_ASSIGN_RE = /^([A-Za-z_][A-Za-z0-9_'-]*)(?:\.[A-Za-z_][A-Za-z0-9_'-]*)*\s*=(?!=)/;
const INHERIT_START_RE = /^inherit(?:\s|\(|$)/;

/**
 * True when a Nix cell starts with `name =` or `inherit` (after comments/whitespace),
 * meaning the backend treats it as shared definitions for every Nix cell.
 */
export function isDefinitionsCell(source: string): boolean {
  const body = skipLeadingCommentsAndSpace(source);
  if (!body) return false;
  if (INHERIT_START_RE.test(body)) return true;
  if (IDENT_ASSIGN_RE.test(body)) return true;
  return false;
}

/**
 * Extracts top-level attribute names defined or inherited in a Definitions cell.
 * Tracks braces/brackets/parens/strings so nested bindings do not leak into the list.
 */
export function extractDefinitionNames(source: string): string[] {
  if (!isDefinitionsCell(source)) return [];

  const names: string[] = [];
  const seen = new Set<string>();
  const addName = (name: string) => {
    const clean = name.trim();
    if (!clean || seen.has(clean)) return;
    seen.add(clean);
    names.push(clean);
  };

  let i = 0;
  const len = source.length;
  let braceDepth = 0;
  let bracketDepth = 0;
  let parenDepth = 0;
  let letDepth = 0;
  let atStatementStart = true;

  const isTopLevel = () =>
    braceDepth === 0 && bracketDepth === 0 && parenDepth === 0 && letDepth === 0;

  const readIdent = (): string | null => {
    const rest = source.slice(i);
    const m = /^[A-Za-z_][A-Za-z0-9_'-]*/.exec(rest);
    if (!m) return null;
    i += m[0].length;
    return m[0];
  };

  const skipWsAndComments = () => {
    while (i < len) {
      const ch = source[i];
      if (ch === ' ' || ch === '\t' || ch === '\n' || ch === '\r') {
        i += 1;
        continue;
      }
      if (ch === '#') {
        while (i < len && source[i] !== '\n') i += 1;
        continue;
      }
      if (ch === '/' && source[i + 1] === '*') {
        i += 2;
        while (i < len - 1 && !(source[i] === '*' && source[i + 1] === '/')) i += 1;
        i += 2;
        continue;
      }
      break;
    }
  };

  while (i < len) {
    skipWsAndComments();
    if (i >= len) break;

    if (atStatementStart && isTopLevel()) {
      const rest = source.slice(i);
      const inheritMatch = /^inherit(?=\s|\(|;)/.exec(rest);
      if (inheritMatch) {
        i += inheritMatch[0].length;
        skipWsAndComments();
        // Optional `(expr)` source
        if (source[i] === '(') {
          let pd = 1;
          i += 1;
          while (i < len && pd > 0) {
            if (source[i] === '(') pd += 1;
            else if (source[i] === ')') pd -= 1;
            i += 1;
          }
        }
        // Read inherited names until ';'
        while (i < len) {
          skipWsAndComments();
          if (source[i] === ';') {
            i += 1;
            break;
          }
          const ident = readIdent();
          if (ident) {
            addName(ident);
          } else {
            // Skip unexpected character to avoid stalling
            i += 1;
          }
        }
        atStatementStart = true;
        continue;
      }

      const assignMatch = /^([A-Za-z_][A-Za-z0-9_'-]*)(?:\.[A-Za-z_][A-Za-z0-9_'-]*)*\s*=(?!=)/.exec(
        rest,
      );
      if (assignMatch && assignMatch[1]) {
        addName(assignMatch[1]);
        i += assignMatch[0].length;
        atStatementStart = false;
        continue;
      }
    }

    const ch = source[i];
    if (ch === '"') {
      i += 1;
      while (i < len) {
        if (source[i] === '\\') i += 2;
        else if (source[i] === '"') {
          i += 1;
          break;
        } else i += 1;
      }
      atStatementStart = false;
      continue;
    }
    if (ch === "'" && source[i + 1] === "'") {
      i += 2;
      while (i < len - 1) {
        if (source[i] === "'" && source[i + 1] === "'") {
          if (source[i + 2] === "'") {
            i += 3;
            continue;
          }
          i += 2;
          break;
        }
        i += 1;
      }
      atStatementStart = false;
      continue;
    }
    if (ch === '{') {
      braceDepth += 1;
      atStatementStart = false;
      i += 1;
      continue;
    }
    if (ch === '}') {
      braceDepth = Math.max(0, braceDepth - 1);
      atStatementStart = false;
      i += 1;
      continue;
    }
    if (ch === '[') {
      bracketDepth += 1;
      atStatementStart = false;
      i += 1;
      continue;
    }
    if (ch === ']') {
      bracketDepth = Math.max(0, bracketDepth - 1);
      atStatementStart = false;
      i += 1;
      continue;
    }
    if (ch === '(') {
      parenDepth += 1;
      atStatementStart = false;
      i += 1;
      continue;
    }
    if (ch === ')') {
      parenDepth = Math.max(0, parenDepth - 1);
      atStatementStart = false;
      i += 1;
      continue;
    }
    if (ch === ';') {
      if (isTopLevel()) atStatementStart = true;
      i += 1;
      continue;
    }

    const kw = /^[A-Za-z_][A-Za-z0-9_'-]*/.exec(source.slice(i));
    if (kw) {
      if (kw[0] === 'let' && braceDepth === 0 && bracketDepth === 0) letDepth += 1;
      else if (kw[0] === 'in' && letDepth > 0 && braceDepth === 0 && bracketDepth === 0) letDepth -= 1;
      i += kw[0].length;
      atStatementStart = false;
      continue;
    }

    atStatementStart = false;
    i += 1;
  }

  return names;
}

/**
 * Formats an elapsed run timer in a compact, readable form.
 */
export function formatElapsedMs(ms: number): string {
  const safe = Math.max(0, ms);
  if (safe < 60_000) {
    return `${(safe / 1000).toFixed(1)} s`;
  }
  const totalSec = Math.floor(safe / 1000);
  const mins = Math.floor(totalSec / 60);
  const secs = totalSec % 60;
  return `${mins}m ${String(secs).padStart(2, '0')}s`;
}
