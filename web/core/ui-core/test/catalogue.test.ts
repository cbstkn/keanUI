// The texts of the components: one id per text, both languages with the same messages and placeholders, Intl only.
import assert from 'node:assert/strict';
import { test } from 'node:test';

import { CATALOGUES, catalogueLanguage, message, MESSAGE_IDS } from '../src/index.ts';

const placeholders = (text: string): string[] => [...text.matchAll(/\{\$(\w+)\}/g)].map((match) => match[1] ?? '').sort();

test('every id is keanu.<part>.<text>, and Italian has every English message with the same placeholders', () => {
  assert.ok(MESSAGE_IDS.length > 0);
  assert.deepEqual(MESSAGE_IDS.filter((id) => !/^keanu\.[a-zA-Z]+(\.[a-zA-Z]+)+$/.test(id)), []);
  assert.equal(CATALOGUES.en.locale, 'en');
  assert.equal(CATALOGUES.it.locale, 'it');
  assert.deepEqual(Object.keys(CATALOGUES.it.translations).sort(), [...MESSAGE_IDS].sort());
  for (const id of MESSAGE_IDS) {
    assert.deepEqual(placeholders(CATALOGUES.it.translations[id]), placeholders(CATALOGUES.en.translations[id]), id);
    assert.notEqual(CATALOGUES.it.translations[id].trim(), '', id);
  }
});

test('a locale reads the catalogue of its language, and English for any other', () => {
  assert.equal(catalogueLanguage('it'), 'it');
  assert.equal(catalogueLanguage('it-IT'), 'it');
  assert.equal(catalogueLanguage('IT_ch'), 'it');
  assert.equal(catalogueLanguage('en-GB'), 'en');
  assert.equal(catalogueLanguage('fr'), 'en');
});

test('a message fills its placeholders, numbers in the digits and separators of the locale', () => {
  assert.equal(message('keanu.pager.of', { COUNT: 1234 }, 'en-GB'), 'of 1,234');
  assert.equal(message('keanu.pager.of', { COUNT: 1234 }, 'it-IT'), 'di 1234'.replace('1234', new Intl.NumberFormat('it-IT').format(1234)));
  assert.equal(message('keanu.pager.range', { first: '1', last: '25', total: 143 }), '1–25 of 143');
  assert.equal(message('keanu.dialog.close'), 'Close');
});

test('a locale written as the platform writes it (it_IT) reads the same as its language tag', () => {
  assert.equal(message('keanu.pager.of', { COUNT: 1234 }, 'it_IT'), message('keanu.pager.of', { COUNT: 1234 }, 'it-IT'));
  assert.equal(message('keanu.pager.of', { COUNT: 1234 }, 'en_GB'), 'of 1,234');
});

test('a placeholder without a value stays as written, and an application may give its own words for an id', () => {
  assert.equal(message('keanu.pager.of'), 'of {$COUNT}');
  assert.equal(message('keanu.dialog.close', {}, 'en', { 'keanu.dialog.close': 'Dismiss' }), 'Dismiss');
});
