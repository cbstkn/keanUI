import { Buffer } from 'node:buffer';
import assert from 'node:assert/strict';
import { execFileSync, spawnSync } from 'node:child_process';
import { existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, symlinkSync, unlinkSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterEach, test } from 'node:test';
import { fileURLToPath } from 'node:url';

const cli = fileURLToPath(new URL('./refactor.mjs', import.meta.url));
function run(...args) {
  return JSON.parse(execFileSync(process.execPath, [cli, ...args], { encoding: 'utf8' }));
}
function reject(message, ...args) {
  const result = spawnSync(process.execPath, [cli, ...args], { encoding: 'utf8' });
  assert.notEqual(result.status, 0);
  assert.match(result.stderr, message);
}

const original = '<button>Uncommitted work</button>\n';
const proposal = '<Button>Uncommitted work</Button>\n';
const temporary = [];
afterEach(() => {
  for (const dir of temporary.splice(0)) rmSync(dir, {recursive:true, force:true});
});

function fixture() {
  const dir = mkdtempSync(join(tmpdir(), 'frontend-review-'));
  temporary.push(dir);
  const root = join(dir, 'input');
  mkdirSync(root);
  writeFileSync(join(root, 'App.tsx'), original);
  writeFileSync(join(root, 'package.json'), JSON.stringify({ dependencies: { react: '19.0.0' }, scripts: { test: 'exit 1' } }));
  writeFileSync(join(root, '.env.local'), 'private');
  writeFileSync(join(root, 'credentials.json'), 'private');
  symlinkSync(join(root, '.env.local'), join(root, 'link.js'));
  writeFileSync(join(root, 'routes.ts'), "export const routes = [{path: 'orders/:id'}];");
  writeFileSync(join(root, 'old.css'), '.old {}');
  return { dir, root, session: join(dir, 'review') };
}

function prepare() {
  const { dir, root, session } = fixture();
  const checks = join(dir, 'checks.md');
  const board = join(session, 'review.html');
  run('prepare', root, session);
  const target = join(root, 'App.tsx');
  const draft = join(session, 'after', 'App.tsx');
  writeFileSync(draft, proposal);
  writeFileSync(join(session, 'after', 'New.tsx'), 'export const value = 1;');
  unlinkSync(join(session, 'after', 'old.css'));
  writeFileSync(checks, 'Pass. Checked both viewport sizes and the save action.');
  const { revision, files } = run('review', session, '--checks', checks);
  assert.match(revision, /^[a-f0-9]{64}$/);
  assert.deepEqual(files.sort(), ['App.tsx', 'New.tsx', 'old.css']);
  const png = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNk+A8AAQUBAScY42YAAAAASUVORK5CYII=', 'base64');
  writeFileSync(join(session, 'fixture.png'), png);
  const input = join(session,'review.json');
  writeFileSync(input, JSON.stringify({
    title:'Review', revision, screens:[{
      title:'Orders', route:'/orders', state:'empty', why:'Consistency', changes:['Replace control'],
      before:'fixture.png', after:'fixture.png',
    }],
  }));
  const build = fileURLToPath(new URL('./preview/build.mjs', import.meta.url));
  execFileSync(process.execPath,[build,input,'--out',board]);
  const apply = ['apply', session, '--preview', board, '--approved', revision];
  return { root, session, target, draft, revision, board, apply };
}

test('inventory remains read-only, recognizes routes and binds suggestions to actual guide entries', () => {
  const { root, dir } = fixture();
  writeFileSync(join(root, 'Widget.tsx'), '<ConsolePanel/><UnknownButton/>');
  const guide = join(dir, 'guide.json');
  writeFileSync(guide, JSON.stringify({ version: 1, components: { button: { adapters: { react: { binding: 'Button' } } } } }));
  const report = run('scan', root, '--guide', guide);
  assert.deepEqual(report.frameworks, ['react']);
  assert.ok(report.routes.some(row => row.path === 'orders/:id'));
  assert.ok(report.components.some(row => row.candidate === 'button' && row.adapters.react === 'Button'));
  assert.ok(report.components.some(row => row.tag === 'ConsolePanel' && row.confidence === 'unknown'));
  assert.doesNotMatch(JSON.stringify(report), /private|exit 1/);
  assert.equal(readFileSync(join(root, 'App.tsx'), 'utf8'), original);
  reject(/outside/, 'prepare', root, join(root, 'nested'));
  assert.equal(existsSync(join(root, 'nested')), false);
});

test('preview is separate, then apply and rollback preserve original local work and the Git index', () => {
  const { root, session, target, revision, apply } = prepare();
  for (const excluded of ['credentials.json', '.env.local', 'link.js']) {
    assert.equal(existsSync(join(session, 'after', excluded)), false);
  }
  assert.equal(readFileSync(target, 'utf8'), original);
  execFileSync('git', ['init','--quiet',root]);
  execFileSync('git', ['-C',root,'add','App.tsx']);
  run(...apply);
  assert.equal(readFileSync(target, 'utf8'), proposal);
  assert.equal(execFileSync('git', ['-C',root,'show',':App.tsx'], { encoding: 'utf8' }), original);
  assert.equal(existsSync(join(root, 'old.css')), false);
  writeFileSync(join(root, 'later.js'), 'unrelated work');
  run('rollback', session, '--revision', revision);
  assert.equal(readFileSync(target, 'utf8'), original);
  assert.equal(existsSync(join(root, 'New.tsx')), false);
  assert.equal(readFileSync(join(root, 'later.js'), 'utf8'), 'unrelated work');
});

test('requires a matching board and explicit revision, blocks stale sources, preview and rollback conflicts', () => {
  const { target, session, revision, board, apply, draft } = prepare();
  reject(/approved/, ...apply.slice(0, -2));
  reject(/revision/, ...apply.slice(0, -1), '0'.repeat(64));
  const patch = join(session,revision,'changes.patch');
  const saved = readFileSync(patch);
  writeFileSync(patch, 'tampered');
  reject(/changed/, ...apply);
  assert.equal(readFileSync(target, 'utf8'), original);
  writeFileSync(patch, saved);
  writeFileSync(target, 'edited');
  reject(/changed/, ...apply);
  assert.equal(readFileSync(target, 'utf8'), 'edited');
  writeFileSync(target, original);
  writeFileSync(draft, 'new proposal');
  reject(/changed/, ...apply);
  writeFileSync(draft, proposal);
  run(...apply);
  writeFileSync(target, 'later work');
  reject(/changed/, 'rollback', session, '--revision', revision);
  assert.equal(readFileSync(target, 'utf8'), 'later work');
  writeFileSync(target, proposal);
  run('rollback', session, '--revision', revision);
  writeFileSync(board, '<html>wrong revision</html>');
  reject(/preview/, ...apply);
});

test('symbolic link collision cannot redirect a write outside the input', () => {
  const { root, target, apply } = prepare();
  symlinkSync(join(root, 'credentials.json'), join(root, 'New.tsx'));
  reject(/changed|link/, ...apply);
  assert.equal(readFileSync(join(root, 'credentials.json'), 'utf8'), 'private');
  assert.equal(readFileSync(target, 'utf8'), original);
});
