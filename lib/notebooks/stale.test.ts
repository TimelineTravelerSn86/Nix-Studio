import test from 'node:test';
import assert from 'node:assert/strict';
import { markStale } from './stale';

const cells = [{ id: 'a' }, { id: 'b', stale: true }, { id: 'c', stale: false }];

test('marks the listed cells and clears the others', () => {
  const next = markStale(cells, ['a']);
  assert.deepEqual(
    next.map((c) => Boolean(c.stale)),
    [true, false, false],
  );
  assert.equal(next[2], cells[2]); // an unchanged cell keeps its identity
});

test('leaves the cells alone when there is no list', () => {
  assert.equal(markStale(cells, undefined), cells);
});
