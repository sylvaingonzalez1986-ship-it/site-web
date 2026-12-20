import assert from 'node:assert/strict';
import { execFileSync, spawnSync } from 'node:child_process';
import { existsSync, mkdirSync, mkdtempSync, readFileSync, readdirSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import test from 'node:test';
import { fileURLToPath } from 'node:url';

const cli = fileURLToPath(new URL('./codex-worktree.mjs', import.meta.url));

function fixture(t) {
  const box = mkdtempSync(join(tmpdir(), 'codex-test-'));
  t.after(() => rmSync(box, { recursive: true, force: true }));
  const root = join(box, 'site test');
  const target = root + '-codex-arene';
  mkdirSync(root);
  const env = Object.fromEntries(Object.entries(process.env).filter(([k]) => !/^GIT_/i.test(k)));
  env.GIT_CONFIG_NOSYSTEM = '1';
  env.GIT_CONFIG_GLOBAL = join(box, 'unused');
  const options = { cwd: root, env, encoding: 'utf8' };
  const git = (...args) => execFileSync('git', args, options).trim();
  const run = (...args) => spawnSync(process.execPath, [cli, ...args], options);
  const put = (file, value) => writeFileSync(join(root, file), value);
  git('init', '-q', '-b', 'main');
  git('config', 'user.name', 'Test');
  git('config', 'user.email', 'test@example.invalid');
  put('.gitignore', '.env\n');
  put('source.txt', 'initial');
  git('add', '.');
  git('commit', '-qm', 'initial');
  return { root, target, git, run, put };
}

test('isole HEAD en préservant index, fichiers modifiés, non suivis et ignorés', t => {
  const { root, target, git, run, put } = fixture(t);
  const head = git('rev-parse', 'HEAD');
  put('source.txt', 'index');
  git('add', 'source.txt');
  put('source.txt', 'local');
  put('note.txt', 'privé');
  put('.env', 'fictif');
  const before = git('status', '--porcelain');
  const result = run('arene');
  assert.equal(result.status, 0, result.stderr);
  assert.match(result.stderr, /modifications locales/);
  assert.ok(result.stdout.includes(head));
  assert.equal(git('status', '--porcelain'), before);
  assert.equal(git('branch', '--show-current'), 'main');
  assert.equal(git('show', ':source.txt'), 'index');
  for (const [file, value] of [['source.txt', 'local'], ['note.txt', 'privé'], ['.env', 'fictif']]) {
    assert.equal(readFileSync(join(root, file), 'utf8'), value);
  }
  assert.equal(git('-C', target, 'rev-parse', 'HEAD'), head);
  assert.equal(git('-C', target, 'branch', '--show-current'), 'codex/arene');
  assert.equal(readFileSync(join(target, 'source.txt'), 'utf8'), 'initial');
  assert.ok(!existsSync(join(target, 'note.txt')) && !existsSync(join(target, '.env')));
});

test('accepte une référence locale explicite différente de HEAD', t => {
  const { git, put, run, target } = fixture(t);
  git('branch', 'base');
  put('source.txt', 'nouveau');
  git('commit', '-qam', 'nouveau');
  const result = run('arene', 'base');
  assert.equal(result.status, 0, result.stderr);
  assert.equal(git('-C', target, 'rev-parse', 'HEAD'), git('rev-parse', 'base'));
  assert.notEqual(git('rev-parse', 'HEAD'), git('rev-parse', 'base'));
});

test('refuse les noms, options, références ambiguës ou absentes avant création', t => {
  const { git, run, target } = fixture(t);
  git('branch', 'double');
  git('tag', 'double');
  for (const args of [[], ['../x'], ['-b'], ['nul'], ['arene', '-h'], ['arene', 'double'],
    ['arene', 'inconnue'], ['arene', 'main', 'extra']]) {
    assert.equal(run(...args).status, 1, JSON.stringify(args));
  }
  assert.equal(git('branch', '--list', 'codex/*'), '');
  assert.equal(existsSync(target), false);
});

test('ne reprend aucun dossier existant, même vide', t => {
  const { git, run, target } = fixture(t);
  mkdirSync(target);
  assert.equal(run('arene').status, 1);
  assert.deepEqual(readdirSync(target), []);
  writeFileSync(join(target, 'note.txt'), 'local');
  assert.equal(run('arene').status, 1);
  assert.equal(readFileSync(join(target, 'note.txt'), 'utf8'), 'local');
  assert.equal(git('branch', '--list', 'codex/*'), '');
});

test('ne déplace pas une branche préexistante', t => {
  const { git, run, target, put } = fixture(t);
  git('branch', 'codex/arene');
  const saved = git('rev-parse', 'codex/arene');
  put('source.txt', 'nouveau');
  git('commit', '-qam', 'nouveau');
  assert.equal(run('arene').status, 1);
  assert.equal(git('rev-parse', 'codex/arene'), saved);
  assert.equal(existsSync(target), false);
});

test('refuse les conflits de préfixe avant de créer le dossier', t => {
  for (const branch of ['codex', 'codex/arene/suite']) {
    const { git, run, target } = fixture(t);
    git('branch', branch);
    const result = run('arene');
    assert.equal(result.status, 1);
    assert.match(result.stderr, /Branche déjà présente/);
    assert.equal(existsSync(target), false);
  }
});
