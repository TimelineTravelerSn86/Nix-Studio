import test from 'node:test';
import assert from 'node:assert/strict';
import { nameFromRepository, PROJECT_NAME_RE } from './projects';

test('turns a repository address into a folder name the server accepts', () => {
  const name = nameFromRepository('https://github.com/me/My_Flake.git/');
  assert.equal(name, 'my-flake');
  assert.ok(PROJECT_NAME_RE.test(name));
});

test('gives no name for an empty address', () => {
  assert.equal(nameFromRepository('  '), '');
});
