// The package as an application receives it: the exports, the build of the stylesheets, and no DOM touched at load.
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { existsSync, readFileSync, readdirSync } from 'node:fs';
import { test } from 'node:test';
import { fileURLToPath } from 'node:url';

import { AGENT_MANIFEST } from '../src/index.ts';

const folder = fileURLToPath(new URL('..', import.meta.url));
const read = (path: string): string => readFileSync(new URL(`../${path}`, import.meta.url), 'utf8');
const pkg = JSON.parse(read('package.json')) as { name: string; exports: Record<string, unknown>; devDependencies: Record<string, string>; dependencies?: Record<string, string>; scripts: Record<string, string> };

test('the package is @keanui/agent-css with the exports of the style set, and sass as its only dependency, a dev one', () => {
  assert.equal(pkg.name, '@keanui/agent-css');
  assert.deepEqual(Object.keys(pkg.exports), ['.', './scss', './all.css', './layered.css', './components/*', './i18n/*']);
  assert.deepEqual(pkg.devDependencies, { sass: '1.108.2' });
  assert.equal(pkg.dependencies, undefined);
  for (const script of ['lint', 'typecheck', 'test', 'build']) assert.ok(pkg.scripts[script], script);
});

test('the build writes dist/all.css, dist/layered.css and one file per component', () => {
  execFileSync('node', ['scripts/build.ts'], { cwd: folder, stdio: 'pipe' });
  const all = read('dist/all.css');
  const layered = read('dist/layered.css');
  assert.match(all, /\.keanu-agent-thread\b/);
  assert.doesNotMatch(all, /@layer/);
  assert.match(layered, /^@layer keanu\.base, keanu\.components, keanu\.utilities;/);
  assert.match(layered, /@layer keanu\.components \{/);
  const files = readdirSync(new URL('../dist/components', import.meta.url)).sort();
  assert.deepEqual(files, AGENT_MANIFEST.map((item) => `${item.name}.css`).sort());
  for (const item of AGENT_MANIFEST) assert.match(read(`dist/components/${item.name}.css`), new RegExp(`\\.keanu-${item.name}\\b`));
});

test('the catalogues are shipped as files (i18n/) and named in the exports', () => {
  assert.ok(existsSync(new URL('../i18n/messages.en.json', import.meta.url)));
  assert.ok(existsSync(new URL('../i18n/messages.it.json', import.meta.url)));
});

test('the sources touch no DOM and no browser storage, and write no HTML', () => {
  for (const file of ['src/index.ts', 'src/manifest.ts', 'src/messages.ts']) {
    assert.doesNotMatch(read(file), /\b(document|window|localStorage|sessionStorage|navigator|globalThis\.(?:document|window))\b|innerHTML|insertAdjacentHTML/, file);
  }
});

test('importing the package at load reads no DOM global: every one of them throws when touched', () => {
  const guard = `
    for (const name of ['document', 'window', 'navigator', 'localStorage', 'sessionStorage', 'location', 'self', 'matchMedia', 'requestAnimationFrame'])
      Object.defineProperty(globalThis, name, { configurable: true, get() { throw new Error('touched ' + name); } });
    const loaded = await import(process.argv[1]);
    console.log(Object.keys(loaded).sort().join(','));
  `;
  const output = execFileSync('node', ['--input-type=module', '-e', guard, new URL('../src/index.ts', import.meta.url).href], { cwd: folder, encoding: 'utf8' });
  assert.match(output, /AGENT_CATALOGUES/);
  assert.match(output, /AGENT_MANIFEST/);
  assert.match(output, /agentMessage/);
  assert.match(output, /partClass/);
});
