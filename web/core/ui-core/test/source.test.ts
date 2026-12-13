// The sources say what they hold: an invisible character is written as its escape, so a reader and a review see it.
import assert from 'node:assert/strict';
import { readdirSync, readFileSync } from 'node:fs';
import { test } from 'node:test';

const INVISIBLE = /[\u200B-\u200F\u2060-\u2064\uFEFF\u00AD]/;

test('no source or test holds an invisible character', () => {
  for (const folder of ['src', 'test']) {
    for (const file of readdirSync(new URL(`../${folder}`, import.meta.url))) {
      const text = readFileSync(new URL(`../${folder}/${file}`, import.meta.url), 'utf8');
      const line = text.split('\n').findIndex((row) => INVISIBLE.test(row));
      assert.equal(line, -1, `${folder}/${file}:${line + 1}`);
    }
  }
});
