// The texts of the React gallery are the Angular gallery's: English as its extraction gives them (scripts/texts.mjs),
// Italian read from its catalogue. Both name the same ids, and every id the sources use is in both.
import assert from 'node:assert/strict';
import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { test } from 'node:test';

const folder = new URL('../', import.meta.url);
const read = (path) => JSON.parse(readFileSync(new URL(path, folder), 'utf8'));
const english = read('src/i18n/messages.en.json');
const italian = read('../../angular/gallery/src/i18n/messages.it.json');

/** Every source file of the gallery, with its text. */
function sources(path = new URL('src/', folder).pathname) {
  return readdirSync(path, { withFileTypes: true }).flatMap((entry) => {
    const full = join(path, entry.name);
    if (entry.isDirectory()) return sources(full);
    return /\.tsx?$/.test(entry.name) ? [{ path: full, text: readFileSync(full, 'utf8') }] : [];
  });
}

test('the English and the Italian catalogues name the same texts, all of the gallery', () => {
  assert.equal(english.locale, 'en');
  assert.equal(italian.locale, 'it');
  const ids = Object.keys(english.translations);
  assert.deepEqual(ids, [...ids].sort(), 'the English catalogue is sorted by id');
  assert.deepEqual(ids, Object.keys(italian.translations).sort());
  assert(ids.every((id) => id.startsWith('gallery.')), 'a text of the components is in their own catalogue, not here');
});

test('every text the sources name is in the catalogues', () => {
  const used = new Set(sources().flatMap(({ text }) => [...text.matchAll(/['"](gallery\.[\w.]+)['"]/g)].map((match) => match[1])));
  assert(used.size > 50, `only ${used.size} texts found in the sources`);
  const missing = [...used].filter((id) => !(id in english.translations) || !(id in italian.translations));
  assert.deepEqual(missing, []);
});
