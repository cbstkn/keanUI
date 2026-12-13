// What the package promises about itself, apart from what its functions do.
import assert from 'node:assert/strict';
import { readdirSync, readFileSync } from 'node:fs';
import { test } from 'node:test';

import * as corpus from '../src/corpus.ts';
import * as library from '../src/index.ts';

const root = new URL('../', import.meta.url);
const manifest = JSON.parse(readFileSync(new URL('package.json', root), 'utf8')) as Record<string, unknown>;
const notices = readFileSync(new URL('THIRD_PARTY_NOTICES.md', root), 'utf8');
const sources = readdirSync(new URL('src/', root)).map((file) => [file, readFileSync(new URL(`src/${file}`, root), 'utf8')] as const);
const RUNTIME = [
  'mdast-util-from-markdown',
  'mdast-util-gfm-autolink-literal',
  'mdast-util-gfm-strikethrough',
  'mdast-util-gfm-table',
  'mdast-util-gfm-task-list-item',
  'mdast-util-math',
  'micromark',
  'micromark-extension-gfm-autolink-literal',
  'micromark-extension-gfm-strikethrough',
  'micromark-extension-gfm-table',
  'micromark-extension-gfm-task-list-item',
  'micromark-extension-math',
];

test('two entries, both built: the library and the corpus', () => {
  assert.deepEqual(manifest['exports'], {
    '.': { types: './dist/index.d.ts', default: './dist/index.js' },
    './corpus': { types: './dist/corpus.d.ts', default: './dist/corpus.js' },
  });
  assert.equal(manifest['sideEffects'], false);
  assert.equal(manifest['type'], 'module');
});

test('the runtime dependencies are the micromark set and nothing else, each with its notice', () => {
  assert.deepEqual(Object.keys(manifest['dependencies'] as object).sort(), RUNTIME);
  assert.equal(manifest['peerDependencies'], undefined);
  for (const name of RUNTIME) assert.ok(notices.includes(`\`${name}\``), `${name} has no notice`);
  for (const [file, source] of sources) {
    for (const [, from] of source.matchAll(/from '([^']+)'/g)) {
      assert.ok(/^\.\/[a-z]+\.ts$/.test(String(from)) || RUNTIME.includes(String(from)), `${file} imports ${from}`);
    }
  }
});

test('the public entry exports what the design names, and no internal switch', () => {
  for (const name of [
    'NODE_KINDS',
    'DEFAULT_POLICY',
    'renderPolicy',
    'AgentMarkdownError',
    'checkUrl',
    'parseBlock',
    'collectDefinitions',
    'plainText',
    'splitBlocks',
    'repairTail',
    'applyCitations',
    'createMarkdownStream',
  ]) {
    assert.ok(name in library, name);
  }
  for (const name of ['POLICY_RULES', 'NO_RULES_OFF', 'parseDetailed', 'checkLink', 'checkImage', 'matchesPrefix', 'parsePrefix', 'ATTACK_CORPUS', 'createMarkdownStreamWith', 'citeNodes']) {
    assert.ok(!(name in library), name);
  }
});

test('the corpus entry exports the cases and the allowed DOM', () => {
  for (const name of ['ATTACK_CORPUS', 'BENIGN_CORPUS', 'KNOWN_GAPS', 'ALLOWED_ELEMENTS', 'ALLOWED_ATTRIBUTES', 'CORPUS_ALLOW_LIST']) {
    assert.ok(name in corpus, name);
  }
});

test('markdown never becomes HTML: no API that writes markup is named in the sources', () => {
  for (const [file, source] of sources) {
    assert.doesNotMatch(source, /innerHTML|outerHTML|insertAdjacentHTML|DomSanitizer|bypassSecurityTrust|dangerouslySetInnerHTML|document\.write/, file);
  }
});

test('importing the package touches nothing of a browser or of Node', () => {
  assert.equal(typeof (globalThis as { document?: unknown }).document, 'undefined');
  for (const [file, source] of sources) {
    assert.ok(!/from 'node:/.test(source), `${file} imports Node`);
    assert.ok(!/^(?:window|document|navigator|localStorage|sessionStorage|fetch|console)\b/m.test(source), file);
    assert.ok(!/\b(?:localStorage|sessionStorage|indexedDB|document\.cookie)\b/.test(source.replaceAll(/'[^'\n]*'/g, "''")), file);
  }
});
