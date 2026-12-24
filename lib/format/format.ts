/**
 * Formatting and safety helpers (SPEC §6.1, §6.5)
 */

export function formatBytes(bytes: number): string {
  if (!Number.isFinite(bytes) || bytes === 0) return '0 B';
  const sign = bytes < 0 ? '-' : '';
  const abs = Math.abs(bytes);
  const units = ['B', 'KiB', 'MiB', 'GiB', 'TiB'];
  const idx = Math.min(Math.floor(Math.log(abs) / Math.log(1024)), units.length - 1);
  if (idx === 0) return `${sign}${Math.round(abs)} B`;
  const val = abs / 1024 ** idx;
  return `${sign}${val >= 100 ? val.toFixed(0) : val.toFixed(1)} ${units[idx]}`;
}

export function formatSignedBytes(delta: number): string {
  if (delta === 0) return '0 B';
  return `${delta > 0 ? '+' : ''}${formatBytes(delta)}`;
}

export function formatDurationMs(ms: number): string {
  if (!Number.isFinite(ms)) return '0 ms';
  if (ms < 1) return `${ms.toFixed(2)} ms`;
  if (ms < 1000) return `${ms.toFixed(1)} ms`;
  return `${(ms / 1000).toFixed(2)} s`;
}

export function formatUnixSeconds(ts: number): string {
  if (!Number.isFinite(ts) || ts <= 0) return 'Never';
  const date = new Date(ts * 1000);
  return date.toLocaleString('en-GB', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
}

export function formatRelativeTime(ts: number, nowSec = Date.now() / 1000): string {
  if (!Number.isFinite(ts) || ts <= 0) return 'never';
  const diff = Math.round(nowSec - ts);
  if (diff < 5) return 'just now';
  if (diff < 60) return `${diff}s ago`;
  const mins = Math.round(diff / 60);
  if (mins < 60) return `${mins}m ago`;
  const hours = Math.round(mins / 60);
  if (hours < 24) return `${hours}h ago`;
  const days = Math.round(hours / 24);
  if (days < 30) return `${days}d ago`;
  return formatUnixSeconds(ts);
}

export function formatTimeRemaining(expiresAtSec: number, nowSec = Date.now() / 1000): string {
  const remaining = Math.max(0, Math.round(expiresAtSec - nowSec));
  if (remaining === 0) return 'Expired';
  const hours = Math.floor(remaining / 3600);
  const mins = Math.floor((remaining % 3600) / 60);
  if (hours >= 24) {
    const days = Math.floor(hours / 24);
    const remHours = hours % 24;
    return remHours > 0 ? `${days}d ${remHours}h` : `${days}d`;
  }
  if (hours > 0) return `${hours}h ${mins}m`;
  return `${Math.max(1, mins)}m`;
}

export function formatTtl(seconds: number): string {
  const hours = Math.round(seconds / 3600);
  if (hours >= 48 && hours % 24 === 0) return `${hours / 24} days`;
  if (hours === 24) return 'one day';
  if (hours >= 1) return `${hours} hour${hours === 1 ? '' : 's'}`;
  const mins = Math.max(1, Math.round(seconds / 60));
  return `${mins} minute${mins === 1 ? '' : 's'}`;
}

export function truncateStoreHash(hash: string): string {
  if (hash.length <= 12) return hash;
  return `${hash.slice(0, 6)}…${hash.slice(-4)}`;
}

export function truncateStorePath(path: string): string {
  const match = /^\/nix\/store\/([a-z0-9]{32})-(.+)$/.exec(path);
  if (!match) return path;
  return `/nix/store/${truncateStoreHash(match[1] ?? '')}-${match[2]}`;
}

/**
 * Only accept relative return paths starting with a single `/`.
 */
export function safeNextPath(next: string | null | undefined, fallback = '/app'): string {
  if (!next) return fallback;
  if (!next.startsWith('/') || next.startsWith('//') || next.includes('\\')) {
    return fallback;
  }
  return next;
}

export function byteLength(str: string): number {
  return new TextEncoder().encode(str).length;
}
