import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  PROJECT_ACTIONS,
  buildProjectDownloadUrl,
  buildSharePath,
  formatInputModified,
  validateGitUrl,
  validateProjectName,
} from './helpers';

test('PROJECT_ACTIONS covers all 9 OpenAPI Action enum values', () => {
  assert.deepEqual(
    PROJECT_ACTIONS.map((a) => a.id),
    ['build', 'run', 'develop', 'check', 'show', 'evaluate', 'update', 'format', 'lint'],
  );
});

test('validateProjectName enforces non-empty, maxLength 40, and no path separators', () => {
  assert.equal(validateProjectName('my-flake'), null);
  assert.ok(validateProjectName('   '));
  assert.ok(validateProjectName('a'.repeat(41)));
  assert.ok(validateProjectName('foo/bar'));
  assert.ok(validateProjectName('..'));
});

test('validateGitUrl enforces allowed schemes and maxLength 300', () => {
  assert.equal(validateGitUrl('https://github.com/org/repo.git'), null);
  assert.equal(validateGitUrl('http://example.com/repo.git'), null);
  assert.equal(validateGitUrl('git@github.com:org/repo.git'), null);
  assert.ok(validateGitUrl(''));
  assert.ok(validateGitUrl('ftp://example.com/repo'));
  assert.ok(validateGitUrl(`https://example.com/${'a'.repeat(300)}`));
});

test('buildSharePath and buildProjectDownloadUrl safely encode parameters', () => {
  assert.equal(buildSharePath('abc/123'), '/shared/abc%2F123');
  assert.equal(
    buildProjectDownloadUrl('my app', 'result', 'dev box'),
    '/api/projects/my%20app/download?what=result&sandbox=dev+box',
  );
});

test('formatInputModified formats Unix seconds as ISO date and handles empty values', () => {
  assert.equal(formatInputModified(0), '—');
  assert.equal(formatInputModified(-10), '—');
  assert.equal(formatInputModified(Number.NaN), '—');
  assert.equal(formatInputModified(1735689600), '2025-01-01');
});
