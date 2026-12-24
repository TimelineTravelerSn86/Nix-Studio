import test from 'node:test';
import assert from 'node:assert/strict';
import { computeNodeDetail, computeWeights, fixtures, simulateRun } from './store';
import type { ClosureOut } from '@/lib/api/types';

test('computeNodeDetail computes shortest why chain for glibc in sample:hello', () => {
  const hello = fixtures.closure_samples.hello as unknown as ClosureOut;
  const detail = computeNodeDetail(hello, 'glibc');
  assert.ok(detail);
  assert.equal(detail.node.pname, 'glibc');
  assert.deepEqual(
    detail.why.map((n) => n.pname),
    ['hello', 'glibc'],
  );
  assert.equal(detail.references.length, 2); // reduced edges in sample:hello
  assert.equal(detail.referrers.length, 1);
});

test('computeNodeDetail computes multi-hop why chain for libunistring in sample:python', () => {
  const python = fixtures.closure_samples.python as unknown as ClosureOut;
  const detail = computeNodeDetail(python, 'libunistring');
  assert.ok(detail);
  assert.equal(detail.why[0]?.pname, 'python3');
  assert.equal(detail.why[detail.why.length - 1]?.pname, 'libunistring');
  assert.ok(detail.why.length >= 4);
});

test('computeWeights groups top items and builds other bucket', () => {
  const python = fixtures.closure_samples.python as unknown as ClosureOut;
  const weights = computeWeights(python, 5, 'pname');
  assert.equal(weights.items.length, 5);
  assert.ok(weights.other);
  assert.equal(weights.other.count, 14);
});

test('simulateRun answers prepared examples and rejects unknown nix code', () => {
  const ok = simulateRun('let x = 2; in x * 21', 'nix', 'eval');
  assert.equal(ok.ok, true);
  assert.equal(ok.stdout, '42\n');
  assert.equal(ok.runner, 'simulated');

  const unknown = simulateRun('1 + 123456', 'nix', 'eval');
  assert.equal(unknown.ok, false);
  assert.equal(unknown.exit_code, 1);
});
