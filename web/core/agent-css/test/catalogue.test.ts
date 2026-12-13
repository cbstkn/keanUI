// The text catalogues of the agent set: English the source language, Italian with the same ids and placeholders;
// ids `keanu.agent<Component>.<text>`; every text said through Intl only.
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';

import { AGENT_CATALOGUES, agentMessage } from '../src/index.ts';

const read = (language: string): { locale: string; translations: Record<string, string> } =>
  JSON.parse(readFileSync(new URL(`../i18n/messages.${language}.json`, import.meta.url), 'utf8'));
const english = read('en');
const italian = read('it');
const placeholders = (text: string): string[] => [...text.matchAll(/\{\$([A-Za-z]+)\}/g)].map((match) => match[1] ?? '').sort();

test('both catalogues are {locale, translations} files, and the module serves them as they are', () => {
  assert.equal(english.locale, 'en');
  assert.equal(italian.locale, 'it');
  assert.deepEqual(AGENT_CATALOGUES.en, english);
  assert.deepEqual(AGENT_CATALOGUES.it, italian);
  assert.ok(Object.keys(english.translations).length >= 100);
});

test('both catalogues hold the same ids, in the same (sorted) order', () => {
  const ids = Object.keys(english.translations);
  assert.deepEqual(Object.keys(italian.translations), ids);
  assert.deepEqual(ids, [...ids].sort((a, b) => (a < b ? -1 : 1)));
});

test('every id is keanu.agent<Component>.<text>', () => {
  for (const id of Object.keys(english.translations)) assert.match(id, /^keanu\.agent[A-Za-z]+(\.[A-Za-z]+)+$/);
});

test('both texts of an id have the same placeholders, written {$NAME} in capitals', () => {
  for (const [id, text] of Object.entries(english.translations)) {
    assert.deepEqual(placeholders(italian.translations[id] ?? ''), placeholders(text), id);
    for (const catalogue of [english, italian]) {
      const rest = (catalogue.translations[id] ?? '').replace(/\{\$[A-Z]+\}/g, '');
      assert.doesNotMatch(rest, /[{}$]/, `${id}: a stray brace or dollar`);
    }
  }
});

test('every text is a plain, trimmed, non-empty string with no markup', () => {
  for (const catalogue of [english, italian])
    for (const [id, text] of Object.entries(catalogue.translations)) {
      assert.equal(typeof text, 'string', id);
      assert.equal(text, text.trim(), id);
      assert.ok(text.length > 0, id);
      assert.doesNotMatch(text, /[<>]/, id);
    }
});

test('Italian is a translation: no text is left in English, except for shared terms', () => {
  const SAME = new Set(['keanu.agentMarkdown.math', 'keanu.agentCitation.tooltip', 'keanu.agentMcp.no']);
  for (const [id, text] of Object.entries(english.translations))
    if (!SAME.has(id)) assert.notEqual(italian.translations[id], text, id);
  for (const id of SAME) assert.equal(italian.translations[id], english.translations[id], id);
});

test('agentMessage fills the placeholders: numbers in the locale, text as it is, a missing value stays visible', () => {
  assert.equal(agentMessage('keanu.agentThread.decisionsLeft', { COUNT: 1234 }), '1,234 decisions still to make');
  // Italian groups thousands from five digits (CLDR): the number is Intl's, the words the catalogue's.
  const left = italian.translations['keanu.agentThread.decisionsLeft'] ?? '';
  assert.equal(agentMessage('keanu.agentThread.decisionsLeft', { COUNT: 12345 }, 'it'), left.replace('{$COUNT}', '12.345'));
  assert.equal(agentMessage('keanu.agentThread.decisionsLeft', { COUNT: 2 }, 'it-IT'), left.replace('{$COUNT}', '2'));
  assert.equal(agentMessage('keanu.agentMarkdown.linkOpen', { HOST: 'example.com' }), 'Open example.com');
  assert.equal(agentMessage('keanu.agentMarkdown.linkOpen', {}), 'Open {$HOST}');
  assert.equal(agentMessage('keanu.agentComposer.send'), 'Send');
});

test('a locale without a catalogue speaks English; an underscore locale is a language tag', () => {
  assert.equal(agentMessage('keanu.agentComposer.send', {}, 'de'), 'Send');
  const send = italian.translations['keanu.agentComposer.send'];
  assert.notEqual(send, 'Send');
  assert.equal(agentMessage('keanu.agentComposer.send', {}, 'it_IT'), send);
  assert.equal(agentMessage('keanu.agentComposer.send', {}, 'IT'), send);
});

test('a text is never a value: placeholders of the values are not expanded again', () => {
  assert.equal(agentMessage('keanu.agentMarkdown.linkOpen', { HOST: '{$HOST}' }), 'Open {$HOST}');
  assert.equal(agentMessage('keanu.agentAttachments.remove', { NAME: '$& {$NAME}' }), 'Remove $& {$NAME}');
});
