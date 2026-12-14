// The texts of the package are the texts of the catalogue of @keanui/agent-css, word for word: the English catalogue
// is the text of the code (what `ng extract-i18n catalogue` finds), so the Italian one, which that package holds to
// the same ids and placeholders, fits it too. The catalogue files the package ships are copies of that package's.
// A component that the package has must have every text the manifest gives it; the texts of the components that are
// not built yet are the only ones the code may lack.
import assert from 'node:assert/strict';
import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { test } from 'node:test';
import { fileURLToPath } from 'node:url';

import { AGENT_CATALOGUES, AGENT_MANIFEST } from '@keanui/agent-css';

interface Catalogue {
  readonly locale: string;
  readonly translations: Record<string, string>;
}
const path = (relative: string): string => fileURLToPath(new URL(relative, import.meta.url));
const read = (relative: string): Catalogue => JSON.parse(readFileSync(path(relative), 'utf8')) as Catalogue;
/** Everything the extraction finds: the texts of this package, and those of the @keanui/ui components it draws with. */
const found = read('../dist-test/i18n/messages.json').translations;
const OWN = /^keanu\.agent[A-Z]/;
const extracted = Object.fromEntries(Object.entries(found).filter(([id]) => OWN.test(id)));
const english: Record<string, string> = AGENT_CATALOGUES.en.translations;
/** The catalogue @keanui/ui ships for its own texts, which an application loads beside this one. */
const ui = read('../node_modules/@keanui/ui/i18n/messages.en.json').translations;

const SRC = path('../src/');
const sources = (readdirSync(SRC, { recursive: true }) as string[])
  .filter((file) => file.endsWith('.ts') && !file.endsWith('.spec.ts'))
  .map((file) => readFileSync(SRC + file, 'utf8'))
  .join('\n');
/**
 * The components of the manifest the package has: those whose selector a source declares, as an element, or as a
 * class on the element it must be (the marker of a source is a button inside an answer, which holds no element of ours).
 */
const selectors = new Set([...sources.matchAll(/selector: '([^']+)'/g)].flatMap(([, value]) => value!.split(/,\s*/)));
const built = AGENT_MANIFEST.filter((entry) => selectors.has(entry.selector) || selectors.has(`button.${entry.selector}`));

test('the package has the thread, the list, the message and the markdown renderer', () => {
  const names = built.map((entry) => entry.name);
  for (const name of ['agent-thread', 'agent-messages', 'agent-message', 'agent-markdown']) assert.ok(names.includes(name), name);
});

test('the package has every component of the manifest, the evidence and the approval card among them', () => {
  assert.deepEqual(
    AGENT_MANIFEST.map((entry) => entry.name).filter((name) => !built.some((entry) => entry.name === name)),
    [],
  );
});

test('every text of the code is a text of the catalogue, word for word', () => {
  const ids = Object.keys(extracted);
  assert.ok(ids.length > 0);
  assert.deepEqual(ids.filter((id) => !/^keanu\.agent[A-Z][a-zA-Z]*\.[a-zA-Z]+$/.test(id)), [], 'ids are keanu.agent<Component>.<text>');
  for (const id of ids) assert.equal(extracted[id], english[id], id);
});

test('every other text the page can show is a text of the catalogue of @keanui/ui', () => {
  const others = Object.keys(found).filter((id) => !OWN.test(id));
  assert.deepEqual(others.filter((id) => found[id] !== ui[id]), []);
});

test('a component the package has says every text the manifest gives it', () => {
  for (const entry of built) {
    assert.deepEqual(entry.messages.filter((id) => !Object.hasOwn(extracted, id)), [], entry.name);
  }
});

test('when every component is built, the code and the catalogue are the same texts', () => {
  if (built.length < AGENT_MANIFEST.length) return;
  assert.deepEqual(extracted, english);
});

test('the catalogues the package ships are those of the styles package', () => {
  for (const locale of ['en', 'it'] as const) {
    const shipped = path(`../dist/i18n/messages.${locale}.json`);
    // Only a build puts them there; the test of a clean checkout has nothing to compare yet.
    if (!existsSync(shipped)) continue;
    assert.deepEqual(JSON.parse(readFileSync(shipped, 'utf8')), AGENT_CATALOGUES[locale]);
  }
  const assets = (JSON.parse(readFileSync(path('../ng-package.json'), 'utf8')) as { assets: { input: string; output: string }[] }).assets;
  assert.deepEqual(assets.find((asset) => asset.output === 'i18n')?.input, 'node_modules/@keanui/agent-css/i18n');
});
