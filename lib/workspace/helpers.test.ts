import test from 'node:test';
import assert from 'node:assert/strict';
import { ApiError } from '@/lib/api/errors';
import {
  DEFAULT_INSTALLABLE,
  WORKSPACE_ROOT,
  WORKSPACE_SIGNIN_MESSAGE,
  getWorkspaceErrorInfo,
  isWorkspaceMember,
  joinWorkspacePath,
  languageFromFilePath,
  normalizeWorkspacePath,
  parentWorkspacePath,
  parseWorkspaceEntries,
  resolveInstallable,
  resolveWorkspaceWsUrl,
  serializeBuildData,
  workspaceBreadcrumbs,
} from './helpers';

test('normalizes paths safely inside /root', () => {
  assert.equal(normalizeWorkspacePath(''), WORKSPACE_ROOT);
  assert.equal(normalizeWorkspacePath('/'), WORKSPACE_ROOT);
  assert.equal(normalizeWorkspacePath('/etc/passwd'), WORKSPACE_ROOT);
  assert.equal(normalizeWorkspacePath('/root/foo/../bar/'), '/root/bar');
  assert.equal(normalizeWorkspacePath('/root/../../secret'), WORKSPACE_ROOT);
});

test('joins and resolves parent directories cleanly', () => {
  assert.equal(joinWorkspacePath('/root', 'src/'), '/root/src');
  assert.equal(joinWorkspacePath('/root/src', 'flake.nix'), '/root/src/flake.nix');
  assert.equal(parentWorkspacePath('/root/src/nested'), '/root/src');
  assert.equal(parentWorkspacePath('/root'), WORKSPACE_ROOT);
});

test('builds breadcrumbs from /root', () => {
  assert.deepEqual(workspaceBreadcrumbs('/root'), [{ label: 'root', path: '/root' }]);
  assert.deepEqual(workspaceBreadcrumbs('/root/app/nix'), [
    { label: 'root', path: '/root' },
    { label: 'app', path: '/root/app' },
    { label: 'nix', path: '/root/app/nix' },
  ]);
});

test('sorts directories before files alphabetically', () => {
  const entries = parseWorkspaceEntries('/root', [
    'flake.nix',
    'src/',
    '.',
    '..',
    'README.md',
    'assets/',
  ]);
  assert.deepEqual(
    entries.map((e) => `${e.isDir ? 'd' : 'f'}:${e.name}`),
    ['d:assets', 'd:src', 'f:flake.nix', 'f:README.md'],
  );
  assert.equal(entries[0]?.fullPath, '/root/assets');
});

test('infers editor language from file extension', () => {
  assert.equal(languageFromFilePath('/root/flake.nix'), 'nix');
  assert.equal(languageFromFilePath('/root/README.md'), 'markdown');
  assert.equal(languageFromFilePath('/root/build.sh'), 'bash');
});

test('resolves WebSocket URL from env override or host fallback', () => {
  assert.equal(
    resolveWorkspaceWsUrl(
      'wss://ws.studio.example/api/workspace/terminal',
      'http:',
      'localhost:3000',
    ),
    'wss://ws.studio.example/api/workspace/terminal',
  );
  assert.equal(
    resolveWorkspaceWsUrl('', 'http:', 'localhost:3000'),
    'ws://localhost:3000/api/workspace/terminal',
  );
  assert.equal(
    resolveWorkspaceWsUrl(undefined, 'https:', 'studio.example'),
    'wss://studio.example/api/workspace/terminal',
  );
});

test('classifies 403/401 as sign-in required and preserves 404/409 server messages', () => {
  assert.deepEqual(
    getWorkspaceErrorInfo(new ApiError({ status: 403, message: 'Forbidden' })),
    {
      isForbidden: true,
      message: WORKSPACE_SIGNIN_MESSAGE,
    },
  );
  assert.deepEqual(
    getWorkspaceErrorInfo(new ApiError({ status: 404, message: 'Sandbox dev not found' })),
    {
      isForbidden: false,
      message: 'Sandbox dev not found',
    },
  );
  assert.deepEqual(
    getWorkspaceErrorInfo(new ApiError({ status: 409, message: 'Maximum 3 sandboxes reached' })),
    {
      isForbidden: false,
      message: 'Maximum 3 sandboxes reached',
    },
  );
});

test('defaults installable, keeps flake refs verbatim, and serializes closure/derivation data', () => {
  assert.equal(resolveInstallable(''), DEFAULT_INSTALLABLE);
  assert.equal(resolveInstallable('  .#default  '), '.#default');
  assert.equal(
    resolveInstallable('  path:/root/project#default  '),
    'path:/root/project#default',
  );
  assert.equal(resolveInstallable('/root/.nix-profile'), '/root/.nix-profile');
  assert.equal(serializeBuildData('[{"path":"/nix/store/a"}]'), '[{"path":"/nix/store/a"}]');
  assert.ok(serializeBuildData([{ path: '/nix/store/a' }]).includes('"/nix/store/a"'));
});

test('detects signed-in workspace members', () => {
  assert.equal(isWorkspaceMember('member'), true);
  assert.equal(isWorkspaceMember('demo'), false);
  assert.equal(isWorkspaceMember(undefined), false);
});
