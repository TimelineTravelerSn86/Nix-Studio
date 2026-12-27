/**
 * Applies the server's list of out-of-date cells. An edit answers with every such cell, so a
 * cell missing from the list is current again. No list means the server said nothing.
 */
export function markStale<T extends { id: string; stale?: boolean }>(
  cells: T[],
  stale: readonly string[] | undefined,
): T[] {
  if (!stale) return cells;
  const out = new Set(stale);
  return cells.map((cell) =>
    Boolean(cell.stale) === out.has(cell.id) ? cell : { ...cell, stale: out.has(cell.id) },
  );
}
