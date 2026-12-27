import test from 'node:test';
import assert from 'node:assert/strict';
import {
  classifyNixpkgsRef,
  describeNixpkgsRefKind,
  extractDefinitionNames,
  findNotebookNixpkgsLock,
  formatElapsedMs,
  isDefinitionsCell,
  removeNotebookNixpkgsLock,
  setNotebookNixpkgsLock,
} from './nixCells';

const SAMPLE_SHA = 'a'.repeat(40);

test('classifies nixpkgs refs: only a commit locks', () => {
  assert.equal(classifyNixpkgsRef(SAMPLE_SHA), 'commit');
  assert.equal(describeNixpkgsRefKind('commit'), 'locked');
  assert.equal(classifyNixpkgsRef('nixos-24.11'), 'branch');
  assert.equal(describeNixpkgsRefKind('branch'), 'not a lock');
  assert.equal(classifyNixpkgsRef('main'), null);
  assert.equal(classifyNixpkgsRef('abc123'), null);
  assert.equal(classifyNixpkgsRef(''), null);
});

test('finds nixpkgs lock directive in any Nix cell and ignores non-Nix cells', () => {
  const lock = findNotebookNixpkgsLock([
    { id: 'm1', kind: 'markdown', source: '# nixpkgs: nixos-23.11' },
    { id: 'n1', kind: 'nix', source: '1 + 1' },
    { id: 'n2', kind: 'nix', source: `# nixpkgs: ${SAMPLE_SHA}\npkgs.hello` },
  ]);
  assert.deepEqual(lock, {
    ref: SAMPLE_SHA,
    kind: 'commit',
    cellId: 'n2',
    cellIndex: 2,
    lineIndex: 0,
  });
});

test('sets nixpkgs lock as first line of first Nix cell and strips old directives', () => {
  const res = setNotebookNixpkgsLock(
    [
      { id: 'm1', kind: 'markdown', source: '# Intro' },
      { id: 'n1', kind: 'nix', source: 'let x = 1; in x' },
      { id: 'n2', kind: 'nix', source: '# nixpkgs: nixos-24.05\nx + 1' },
    ],
    SAMPLE_SHA.toUpperCase(),
  );
  assert.ok(!('error' in res));
  assert.equal(res.ref, SAMPLE_SHA);
  assert.deepEqual(res.updates, [
    { id: 'n1', source: `# nixpkgs: ${SAMPLE_SHA}\nlet x = 1; in x` },
    { id: 'n2', source: 'x + 1' },
  ]);
});

test('refuses a branch and says how to find its commit', () => {
  const res = setNotebookNixpkgsLock([{ id: 'n1', kind: 'nix', source: '1' }], 'nixos-26.05');
  assert.ok('error' in res);
  assert.match(res.error, /git ls-remote \S+ nixos-26\.05/);
});

test('removes nixpkgs lock cleanly across Nix cells', () => {
  const updates = removeNotebookNixpkgsLock([
    { id: 'n1', kind: 'nix', source: `# nixpkgs: ${SAMPLE_SHA}\nx = 1;` },
    { id: 'n2', kind: 'nix', source: 'x + 2' },
  ]);
  assert.deepEqual(updates, [{ id: 'n1', source: 'x = 1;' }]);
});

test('rejects invalid nixpkgs ref or notebook without Nix cells', () => {
  assert.ok('error' in setNotebookNixpkgsLock([{ id: 'n1', kind: 'nix', source: '1' }], 'bad'));
  assert.ok(
    'error' in setNotebookNixpkgsLock([{ id: 'm1', kind: 'markdown', source: 'hi' }], SAMPLE_SHA),
  );
});

test('detects Definitions cells starting with name = or inherit after comments', () => {
  assert.equal(isDefinitionsCell('x = 1;'), true);
  assert.equal(isDefinitionsCell('# nixpkgs: nixos-24.11\n\n/* note */\nfoo = 42;'), true);
  assert.equal(isDefinitionsCell('inherit (pkgs) git jq;'), true);
  assert.equal(isDefinitionsCell('inherit x y;'), true);
  assert.equal(isDefinitionsCell('let x = 1; in x'), false);
  assert.equal(isDefinitionsCell('x == 1'), false);
  assert.equal(isDefinitionsCell('pkgs.hello'), false);
});

test('extracts top-level definition and inherit names without nested noise', () => {
  const src = `# nixpkgs: nixos-24.11
pkgs = import <nixpkgs> {};
greeting = let inner = "hi"; in { a = 1; b = 2; };
inherit (pkgs) git jq;
inherit greeting;
services.nginx = { enable = true; };`;
  assert.deepEqual(extractDefinitionNames(src), [
    'pkgs',
    'greeting',
    'git',
    'jq',
    'services',
  ]);
});

test('formats elapsed duration cleanly', () => {
  assert.equal(formatElapsedMs(0), '0.0 s');
  assert.equal(formatElapsedMs(1420), '1.4 s');
  assert.equal(formatElapsedMs(65_000), '1m 05s');
});
