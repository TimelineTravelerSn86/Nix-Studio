import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  collectExpandablePaths,
  formatCompactPreview,
  getJsonChildCount,
  getJsonValueType,
  isExpandableJson,
  parseJsonValue,
  prettyPrintJson,
} from './jsonTree';

test('parseJsonValue accepts object and array JSON and rejects plain strings or paths', () => {
  assert.deepEqual(parseJsonValue('sample:hello'), { ok: false });
  assert.deepEqual(parseJsonValue('/nix/store/abc-hello'), { ok: false });
  assert.deepEqual(parseJsonValue('{"broken":'), { ok: false });
  assert.deepEqual(parseJsonValue('  "scalar"  '), { ok: false });

  const obj = parseJsonValue('{"name":"hello","version":4}');
  assert.equal(obj.ok, true);
  if (obj.ok) {
    assert.deepEqual(obj.value, { name: 'hello', version: 4 });
  }

  const arr = parseJsonValue(' [1, 2, 3] ');
  assert.equal(arr.ok, true);
  if (arr.ok) {
    assert.deepEqual(arr.value, [1, 2, 3]);
  }
});

test('prettyPrintJson indents valid JSON and leaves non-JSON unchanged', () => {
  assert.equal(prettyPrintJson('sample:hello'), 'sample:hello');
  assert.equal(
    prettyPrintJson('{"a":1,"b":[true,null]}'),
    '{\n  "a": 1,\n  "b": [\n    true,\n    null\n  ]\n}',
  );
});

test('getJsonValueType, isExpandableJson, getJsonChildCount and formatCompactPreview handle all JSON types', () => {
  assert.equal(getJsonValueType({ a: 1 }), 'object');
  assert.equal(getJsonValueType([1, 2]), 'array');
  assert.equal(getJsonValueType('text'), 'string');
  assert.equal(getJsonValueType(42), 'number');
  assert.equal(getJsonValueType(true), 'boolean');
  assert.equal(getJsonValueType(null), 'null');

  assert.equal(isExpandableJson({}), true);
  assert.equal(isExpandableJson([]), true);
  assert.equal(isExpandableJson(null), false);
  assert.equal(isExpandableJson('hi'), false);

  assert.equal(getJsonChildCount({ a: 1, b: 2 }), 2);
  assert.equal(getJsonChildCount(['x']), 1);
  assert.equal(getJsonChildCount('abc'), 0);

  assert.equal(formatCompactPreview({}), '{}');
  assert.equal(formatCompactPreview({ a: 1 }), '{ 1 key }');
  assert.equal(formatCompactPreview({ a: 1, b: 2 }), '{ 2 keys }');
  assert.equal(formatCompactPreview([]), '[]');
  assert.equal(formatCompactPreview([1]), '[ 1 item ]');
  assert.equal(formatCompactPreview([1, 2, 3]), '[ 3 items ]');
});

test('collectExpandablePaths skips empty containers and respects maxDepth and maxNodes', () => {
  const sample = {
    emptyObj: {},
    emptyArr: [],
    derivations: {
      hello: {
        args: ['-e', 'builder.sh'],
        env: { out: '/nix/store/xyz' },
      },
    },
  };

  const all = collectExpandablePaths(sample);
  assert.equal(all.includes('$'), true);
  assert.equal(all.includes('$.derivations'), true);
  assert.equal(all.includes('$.derivations.hello'), true);
  assert.equal(all.includes('$.derivations.hello.args'), true);
  assert.equal(all.includes('$.derivations.hello.env'), true);
  assert.equal(all.includes('$.emptyObj'), false);
  assert.equal(all.includes('$.emptyArr'), false);

  const shallow = collectExpandablePaths(sample, '$', 1);
  assert.deepEqual(shallow, ['$', '$.derivations']);

  const capped = collectExpandablePaths(sample, '$', 10, 2);
  assert.equal(capped.length, 2);
});
