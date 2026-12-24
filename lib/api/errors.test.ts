import test from 'node:test';
import assert from 'node:assert/strict';
import { parseApiErrorBody } from './errors';
import {
  formatBytes,
  formatSignedBytes,
  safeNextPath,
  truncateStoreHash,
} from '../format/format';

test('parseApiErrorBody parses string detail and headers', () => {
  const headers = new Headers({
    'Retry-After': '12',
    'X-Current-Revision': '4',
  });
  const err = parseApiErrorBody(409, { detail: 'stale revision' }, headers);
  assert.equal(err.status, 409);
  assert.equal(err.message, 'stale revision');
  assert.equal(err.retryAfter, 12);
  assert.equal(err.currentRevision, 4);
});

test('parseApiErrorBody parses FastAPI 422 validation array', () => {
  const err = parseApiErrorBody(422, {
    detail: [{ loc: ['body', 'code'], msg: 'String should have at least 1 character', type: 'string_too_short' }],
  });
  assert.equal(err.status, 422);
  assert.equal(err.fields?.length, 1);
  assert.match(err.message, /code: String should have at least 1 character/);
});

test('formatBytes formats binary units cleanly', () => {
  assert.equal(formatBytes(0), '0 B');
  assert.equal(formatBytes(512), '512 B');
  assert.equal(formatBytes(1024), '1.0 KiB');
  assert.equal(formatBytes(31005712), '29.6 MiB');
  assert.equal(formatSignedBytes(2048), '+2.0 KiB');
  assert.equal(formatSignedBytes(-1024), '-1.0 KiB');
});

test('safeNextPath rejects open redirects', () => {
  assert.equal(safeNextPath('/app/notebooks'), '/app/notebooks');
  assert.equal(safeNextPath('//evil.com'), '/app');
  assert.equal(safeNextPath('https://evil.com'), '/app');
  assert.equal(safeNextPath(null), '/app');
});

test('truncateStoreHash shortens 32-char hashes', () => {
  assert.equal(truncateStoreHash('n6bwybm5al10n1nyk1czfd2ylf8z4gir'), 'n6bwyb…4gir');
});
