import test from 'node:test';
import assert from 'node:assert/strict';
import { createSseParser, type SseFrame } from './sse';

test('SSE parser handles complete frames and ignores comments', () => {
  const frames: SseFrame[] = [];
  const parser = createSseParser((f) => frames.push(f));
  parser.push(': keep-alive\n\nid: 1\nevent: started\ndata: {"runner":"simulated"}\n\n');
  parser.end();

  assert.equal(frames.length, 1);
  assert.equal(frames[0]?.id, '1');
  assert.equal(frames[0]?.event, 'started');
  assert.equal(frames[0]?.data, '{"runner":"simulated"}');
});

test('SSE parser works when split at every single character boundary', () => {
  const stream =
    'id: 1\nevent: started\ndata: {"cell_id":"a","runner":"simulated"}\n\n' +
    ': ping\r\n\r\n' +
    'id: 2\r\nevent: output\r\ndata: {"stream":"stdout","text":"42\\n"}\r\n\r\n' +
    'id: 3\nevent: done\ndata: {"ran":1,"failed":0,"skipped":0,"stopped":false}\n\n';

  const expected: SseFrame[] = [];
  const ref = createSseParser((f) => expected.push(f));
  ref.push(stream);
  ref.end();

  assert.equal(expected.length, 3);

  // Split into 1-char chunks
  const singleCharFrames: SseFrame[] = [];
  const p1 = createSseParser((f) => singleCharFrames.push(f));
  for (let i = 0; i < stream.length; i++) {
    p1.push(stream[i]!);
  }
  p1.end();
  assert.deepEqual(singleCharFrames, expected);

  // Split at every possible single cut point
  for (let cut = 0; cut <= stream.length; cut++) {
    const out: SseFrame[] = [];
    const p = createSseParser((f) => out.push(f));
    p.push(stream.slice(0, cut));
    p.push(stream.slice(cut));
    p.end();
    assert.deepEqual(out, expected, `mismatch at cut index ${cut}`);
  }
});
