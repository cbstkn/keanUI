// What the sources of the package may never hold. Markdown, tool output and every other text from the stream reach
// the page through templates and interpolation only, so nothing here turns a string into markup or into code; the
// package keeps nothing in the browser and logs nothing; and the view model is the one @keanui/agent-core shares with
// the other adapter, never a copy.
import assert from 'node:assert/strict';
import { readdirSync, readFileSync } from 'node:fs';
import { test } from 'node:test';
import { fileURLToPath } from 'node:url';

const SRC = fileURLToPath(new URL('../src/', import.meta.url));
const files = (readdirSync(SRC, { recursive: true }) as string[]).filter((file) => file.endsWith('.ts') || file.endsWith('.html')).map((file) => file.replaceAll('\\', '/'));
const source = (file: string): string => readFileSync(SRC + file, 'utf8');
/** What ships: neither the specs nor their helpers. */
const shipped = files.filter((file) => !file.endsWith('.spec.ts') && !file.startsWith('testing/') && file !== 'test-setup.ts');

const FORBIDDEN: readonly (readonly [string, RegExp])[] = [
  ['innerHTML', /innerHTML/],
  ['outerHTML', /outerHTML/],
  ['insertAdjacentHTML', /insertAdjacentHTML/],
  ['DomSanitizer', /DomSanitizer/],
  ['bypassSecurityTrust', /bypassSecurityTrust/],
  ['eval', /\beval\s*\(/],
  ['new Function', /new\s+Function\b/],
  ['console', /\bconsole\s*\./],
  ['localStorage', /localStorage/],
  ['sessionStorage', /sessionStorage/],
  ['indexedDB', /indexedDB/],
  ['document.cookie', /\.cookie\b/],
];

test('the package has sources to check', () => {
  assert.ok(shipped.length >= 10, `${shipped.length} files`);
  assert.ok(shipped.includes('public-api.ts'));
  assert.ok(shipped.some((file) => file.startsWith('markdown/')));
});

for (const [name, pattern] of FORBIDDEN) {
  test(`no source uses ${name}`, () => {
    // The specs are held to the same rule: a test that built markup from a string would prove nothing about the page.
    assert.deepEqual(files.filter((file) => pattern.test(source(file))), []);
  });
}

test('no component carries styles of its own: the look is the stylesheet of the set', () => {
  // Only a file that declares a component can carry its styles (`style: 'unit'` is an option of Intl).
  assert.deepEqual(shipped.filter((file) => source(file).includes('@Component(') && /\bstyles?\s*:|styleUrls?\s*:/.test(source(file))), []);
});

test('the package keeps no view model of its own: it draws from the one @keanui/agent-core shares with the twin', () => {
  const shared = ['announcements', 'admit', 'statusLine', 'scrollPolicy', 'citationNumbers', 'locatorText', 'prettyJson', 'resultText', 'toolTone', 'readConfirmation', 'approvalView', 'toResumeEntry', 'decisionsComplete', 'flatFields', 'formAnswer', 'placeHeadings', 'levelsBefore'];
  for (const file of shipped) {
    for (const name of shared) assert.doesNotMatch(source(file), new RegExp(`(?:function|const)\\s+${name}\\b`), `${file} declares its own ${name}`);
  }
});
