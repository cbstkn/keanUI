// What the package promises about itself, apart from what its functions do.
import assert from 'node:assert/strict';
import { readdirSync, readFileSync } from 'node:fs';
import { test } from 'node:test';

import * as library from '../src/index.ts';
import * as mcp from '../src/mcp/index.ts';
import * as view from '../src/view/index.ts';

const root = new URL('../', import.meta.url);
const manifest = JSON.parse(readFileSync(new URL('package.json', root), 'utf8')) as Record<string, unknown>;
const sources = (readdirSync(new URL('src/', root), { recursive: true }) as string[])
  .map((file) => file.replaceAll('\\', '/'))
  .filter((file) => file.endsWith('.ts'))
  .map((file) => [file, readFileSync(new URL(`src/${file}`, root), 'utf8')] as const);

test('the package has no runtime dependency', () => {
  assert.equal(manifest['dependencies'], undefined);
  assert.equal(manifest['peerDependencies'], undefined);
  for (const [file, source] of sources) {
    for (const [, from] of source.matchAll(/from '([^']+)'/g)) assert.match(String(from), /^\.\.?\/(?:view\/)?[a-z]+\.ts$/, `${file} imports ${from}`);
  }
});

test('the public entry exports what the plan names', () => {
  for (const name of ['parseSse', 'decodeAgUi', 'reduce', 'agUiHttpTransport', 'fakeTransport', 'createThread', 'EXTENSION_NAMESPACE', 'foldRecording', 'reduceAttachments', 'manualClock']) {
    assert.ok(name in library, name);
  }
});

test('the view entry exports what every adapter draws from, and the client entry none of it', () => {
  assert.deepEqual(manifest['exports'], {
    '.': { types: './dist/index.d.ts', default: './dist/index.js' },
    './view': { types: './dist/view/index.d.ts', default: './dist/view/index.js' },
    './mcp': { types: './dist/mcp/index.d.ts', default: './dist/mcp/index.js' },
  });
  for (const name of ['announcements', 'admit', 'statusLine', 'scrollPolicy', 'citationNumbers', 'locatorText', 'prettyJson', 'resultText', 'toolTone', 'readConfirmation', 'approvalView', 'toResumeEntry', 'decisionsComplete', 'flatFields', 'formAnswer']) {
    assert.ok(name in view, name);
    assert.ok(!(name in library), name);
  }
});

test('the optional MCP host stays out of the stream and view entries', () => {
  for (const name of ['createMcpHost', 'mcpAppUri', 'parseElicitation', 'answerElicitation']) {
    assert.ok(name in mcp);
    assert.ok(!(name in library));
    assert.ok(!(name in view));
  }
});

test('the name token of the extensions is written in one place', () => {
  assert.equal(library.EXTENSION_NAMESPACE, 'keanu');
  for (const [file, source] of sources) {
    if (file === 'errors.ts') continue;
    // Comments may name the package; code may not spell the namespace.
    // The ids of the catalogue's messages (`keanu.agentThread.…`) are names of texts, not the namespace of the stream.
    const code = source.replaceAll(/\/\*[\s\S]*?\*\/|\/\/.*/g, '').replaceAll(/['`]keanu\.agent[A-Za-z]+\./g, '');
    assert.ok(!code.includes('keanu'), `${file} spells the namespace instead of using the constant`);
  }
});

test('importing the package touches nothing of a browser or of Node', () => {
  for (const [file, source] of sources) {
    assert.ok(!/from 'node:/.test(source), `${file} imports Node`);
    // Top-level statements only declare: no call that needs window, document or fetch at load.
    assert.ok(!/^(?:window|document|navigator|localStorage|fetch)\b/m.test(source), file);
  }
});
