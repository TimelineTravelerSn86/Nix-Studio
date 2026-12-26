export type JsonValueType =
  | 'object'
  | 'array'
  | 'string'
  | 'number'
  | 'boolean'
  | 'null';

export type ParseJsonResult =
  | { ok: true; value: unknown }
  | { ok: false };

export function parseJsonValue(raw: string): ParseJsonResult {
  const trimmed = raw.trim();
  if (!trimmed || (!trimmed.startsWith('{') && !trimmed.startsWith('['))) {
    return { ok: false };
  }
  try {
    return { ok: true, value: JSON.parse(trimmed) };
  } catch {
    return { ok: false };
  }
}

export function prettyPrintJson(raw: string): string {
  const parsed = parseJsonValue(raw);
  if (!parsed.ok) return raw;
  return JSON.stringify(parsed.value, null, 2);
}

export function getJsonValueType(value: unknown): JsonValueType {
  if (value === null) return 'null';
  if (Array.isArray(value)) return 'array';
  const kind = typeof value;
  if (kind === 'object') return 'object';
  if (kind === 'string') return 'string';
  if (kind === 'number') return 'number';
  if (kind === 'boolean') return 'boolean';
  return 'null';
}

export function isExpandableJson(value: unknown): boolean {
  return value !== null && typeof value === 'object';
}

export function getJsonChildCount(value: unknown): number {
  if (Array.isArray(value)) return value.length;
  if (value !== null && typeof value === 'object') {
    return Object.keys(value as Record<string, unknown>).length;
  }
  return 0;
}

export function formatCompactPreview(value: unknown): string {
  if (Array.isArray(value)) {
    if (value.length === 0) return '[]';
    return `[ ${value.length} ${value.length === 1 ? 'item' : 'items'} ]`;
  }
  if (value !== null && typeof value === 'object') {
    const count = Object.keys(value as Record<string, unknown>).length;
    if (count === 0) return '{}';
    return `{ ${count} ${count === 1 ? 'key' : 'keys'} }`;
  }
  return String(value);
}

export function collectExpandablePaths(
  value: unknown,
  prefix = '$',
  maxDepth = 10,
  maxNodes = 600,
): string[] {
  const paths: string[] = [];

  const visit = (node: unknown, path: string, depth: number) => {
    if (paths.length >= maxNodes || depth > maxDepth) return;
    if (!isExpandableJson(node)) return;
    const count = getJsonChildCount(node);
    if (count === 0) return;

    paths.push(path);

    if (Array.isArray(node)) {
      for (let i = 0; i < node.length; i += 1) {
        if (paths.length >= maxNodes) break;
        visit(node[i], `${path}[${i}]`, depth + 1);
      }
      return;
    }

    const entries = Object.entries(node as Record<string, unknown>);
    for (const [key, child] of entries) {
      if (paths.length >= maxNodes) break;
      visit(child, `${path}.${key}`, depth + 1);
    }
  };

  visit(value, prefix, 0);
  return paths;
}
