// What the build leaves in dist (the test script builds it first): 'use client' only at the top of the modules that
// hold state, effects or handlers, never on a pure one (D12); no way to write raw HTML anywhere; and the public API
// equal to the report committed in api/public-api.txt.
import assert from 'node:assert/strict';
import { readdirSync, readFileSync } from 'node:fs';
import { join, relative } from 'node:path';
import { test } from 'node:test';
import { fileURLToPath } from 'node:url';

import { apiReport } from '../scripts/api.ts';

const folder = fileURLToPath(new URL('..', import.meta.url));
const dist = join(folder, 'dist');

function files(directory: string, extension: RegExp): string[] {
  return readdirSync(directory, { recursive: true, encoding: 'utf8' })
    .filter((name) => extension.test(name))
    .map((name) => join(directory, name));
}

/** The modules of the package, by their path in dist; the testing entry runs in tests only and needs no directive. */
const modules = files(dist, /\.js$/)
  .map((file) => ({ name: relative(dist, file), code: readFileSync(file, 'utf8') }))
  .filter((module) => !module.name.startsWith('testing'));

/** A hook a server component may not call, a context made or provided, a handler, or the primitives of Base UI: the marks of a client module. */
const CLIENT = /\b(use(State|Effect|LayoutEffect|Ref|SyncExternalStore|Context|Callback|Reducer|ImperativeHandle|Render|Ui|Text|Feedback|Store|Phone|Online|Chosen\w*|Tooltip\w*|Density\w*))\(|\buse\(|\bcreateContext\(|\b_jsxs?\(\w+Context\b|from '@base-ui\/react|\bon[A-Z]\w+:/;
const DIRECTIVE = /^['"]use client['"];/;

/** The components with nothing but props to render, which a server component may render as they are. */
const PURE = ['card/card.js', 'icon/icon.js', 'i18n/flag.js', 'states/skeleton.js', 'states/field-error.js'];

test('the build has the modules the tests expect', () => {
  const names = modules.map((module) => module.name);
  for (const name of [...PURE, 'index.js', 'provider/provider.js', 'button/button.js', 'variants/tooltip.js']) assert.ok(names.includes(name), name);
});

test("'use client' stands at the top of each module with state, effects or handlers, and of no other", () => {
  for (const { name, code } of modules) {
    assert.equal(DIRECTIVE.test(code), CLIENT.test(code), `${name}: ${DIRECTIVE.test(code) ? 'a directive without a client mark' : 'a client module without the directive'}`);
  }
  for (const name of [...PURE, 'index.js', 'host.js', 'format/date.js', 'format/reference.js', 'i18n/languages.js', 'variants/sizes.js']) {
    const module = modules.find((item) => item.name === name);
    assert.ok(module && !DIRECTIVE.test(module.code), `${name} is pure`);
  }
});

test('nothing writes raw HTML: no dangerouslySetInnerHTML, innerHTML, outerHTML or insertAdjacentHTML', () => {
  const RAW = /dangerouslySetInnerHTML|innerHTML|outerHTML|insertAdjacentHTML/;
  for (const file of [...files(dist, /\.js$/), ...files(join(folder, 'src'), /\.tsx?$/)]) {
    assert.doesNotMatch(readFileSync(file, 'utf8'), RAW, relative(folder, file));
  }
});

test('the public API is the one in api/public-api.txt', () => {
  assert.equal(apiReport(), readFileSync(join(folder, 'api/public-api.txt'), 'utf8'), 'If the change is meant: node scripts/api.ts --write');
});
