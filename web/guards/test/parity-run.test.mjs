import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { closeSync, mkdtempSync, openSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { test } from 'node:test';

const guards = new URL('../', import.meta.url);

function temporary(context) {
  const folder = mkdtempSync(join(tmpdir(), 'gallery-parity-'));
  context.after(() => rmSync(folder, { recursive: true, force: true }));
  return folder;
}

function command(folder, args, env) {
  const log = join(folder, 'output');
  const output = openSync(log, 'w');
  try {
    const childEnv = { ...process.env, PARITY_LOOKS: '', PARITY_SHARDS: '', PLAYWRIGHT_BROWSERS_PATH: folder, ...env };
    delete childEnv.NODE_TEST_CONTEXT;
    const { status, error } = spawnSync(process.execPath, args, { cwd: guards, env: childEnv, stdio: ['ignore', output, output] });
    assert.ifError(error);
    return { status, output: readFileSync(log, 'utf8') };
  } finally {
    closeSync(output);
  }
}

function run(context, { angular, react, entries = [], env = {} }) {
  const folder = temporary(context);
  const differences = join(folder, 'differences.json');
  writeFileSync(differences, JSON.stringify(entries));
  const options = { angular, react, differences, parts: [], report: join(folder, 'report') };
  return command(folder, ['--input-type=module', '--eval', `
    import { parity } from './src/parity/run.mjs';
    parity(${JSON.stringify(options)});
  `], env);
}

test('even a narrowed parity run checks screens and states present on only one side', (context) => {
  const shared = { name: 'orders' };
  const angular = { screens: [{ ...shared, states: [{ name: 'opened' }] }, { name: 'stock', states: [] }] };
  const react = { screens: [{ ...shared, states: [{ name: 'closed' }] }, { name: 'audit', states: [] }] };
  const result = run(context, { angular, react, env: { PARITY_SHARDS: 'orders' } });
  assert.equal(result.status, 1);
  for (const [screen, state, side, kind] of [
    ['stock', 'rest', 'react', 'screen'],
    ['audit', 'rest', 'angular', 'screen'],
    ['orders', 'opened', 'react', 'state'],
    ['orders', 'closed', 'angular', 'state'],
  ]) {
    assert.ok(result.output.includes(`${screen} | ${state} | configuration | completeness | ${side}\n    missing ${kind}`), result.output);
  }
});

test('an exact screen exception leaves other one-sided screens subject to completeness', (context) => {
  const angular = { screens: [{ name: 'stock', states: [{ name: 'opened' }] }, { name: 'audit', states: [] }] };
  const react = { screens: [] };
  const result = run(context, {
    angular,
    react,
    entries: [{ screen: 'stock', state: 'rest', look: 'configuration', check: 'completeness', part: 'react', measured: 'missing screen', reason: 'Example migration.' }],
  });
  assert.equal(result.status, 1);
  assert.match(result.output, /audit \| rest \| configuration \| completeness \| react/);
  assert.doesNotMatch(result.output, /stock \| rest \| configuration \| completeness/);
});

test('an unknown look fails before a browser can start', (context) => {
  const gallery = { screens: [{ name: 'orders', states: [] }] };
  const result = run(context, { angular: gallery, react: gallery, env: { CI: 'true', PARITY_LOOKS: 'desktop-light-default-EN' } });
  assert.equal(result.status, 1);
  assert.match(result.output, /PARITY_LOOKS.*desktop-light-default-EN/);
});

test('a missing Chromium makes the parity command fail outside CI', (context) => {
  const result = command(temporary(context), ['scripts/parity.mjs'], { CI: undefined });
  assert.match(result.output, /Chromium is not installed/);
  assert.equal(result.status, 1);
});

test('valid shard and look names must select a state that can be compared', (context) => {
  const gallery = {
    screens: [{ name: 'playground', states: [{ name: 'fold-open', only: 'phone' }] }],
    playground: [{ name: 'fold-open', query: { component: 'fold' } }],
  };
  const result = run(context, { angular: gallery, react: gallery, env: { PARITY_SHARDS: 'playground-fold', PARITY_LOOKS: 'desktop-light-default-en' } });
  assert.equal(result.status, 1);
  assert.match(result.output, /No shared gallery states in the selected shards and looks/);
});
