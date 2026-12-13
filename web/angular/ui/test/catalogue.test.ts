// The catalogues the package ships hold every interface text it has, and nothing else:
// English (the source language) word for word as the code writes it, Italian with the
// same messages and the same placeholders. Run after `ng extract-i18n catalogue`.
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';

interface Catalogue {
  readonly locale: string;
  readonly translations: Record<string, string>;
}
const read = (path: string): Catalogue => JSON.parse(readFileSync(new URL(path, import.meta.url), 'utf8'));
const source = read('../dist-test/i18n/messages.json');
// The catalogues are those of @keanui/ui-core, which the build copies into dist/i18n.
const english = read('../node_modules/@keanui/ui-core/i18n/messages.en.json');
const italian = read('../node_modules/@keanui/ui-core/i18n/messages.it.json');
const placeholders = (text: string): string[] => [...text.matchAll(/\{\$(\w+)\}/g)].map((match) => match[1]!).sort();

test('every message of the code has an id of the package', () => {
  const ids = Object.keys(source.translations);
  assert.ok(ids.length > 0);
  assert.deepEqual(
    ids.filter((id) => !/^keanu\.[a-zA-Z]+(\.[a-zA-Z]+)+$/.test(id)),
    [],
    'ids are keanu.<part>.<text>, so that two packages never share one',
  );
});

test('the English catalogue is the text of the code', () => {
  assert.equal(english.locale, 'en');
  assert.deepEqual(english.translations, source.translations);
});

test('the Italian catalogue has every message, with the same placeholders', () => {
  assert.equal(italian.locale, 'it');
  assert.deepEqual(Object.keys(italian.translations).sort(), Object.keys(source.translations).sort());
  for (const [id, text] of Object.entries(source.translations)) {
    assert.deepEqual(placeholders(italian.translations[id]!), placeholders(text), id);
    assert.notEqual(italian.translations[id]!.trim(), '', id);
  }
});
