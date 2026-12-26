// The look a page has before it chooses a style: the drawing every component reads, and what a style does to it.
import assert from 'node:assert/strict';
import { test } from 'node:test';

import { BRANDS, STYLES, brandTokens, contrastFailures, defaultBrand, defineBrand, harborBrand, resolveTheme } from '../src/index.ts';
import { clearBaseLook } from '../src/css.ts';

const declared = (css: string): Map<string, string> => new Map([...(css.split('}')[0] ?? '').matchAll(/--keanu-([\w-]+): (.*);/g)].map((match) => [match[1] ?? '', match[2] ?? '']));

test('the base look draws quiet controls: one ink action, tabs without a track, a status as a dot and a word', () => {
  const light = resolveTheme(defaultBrand, 'light');
  assert.equal(light.action, 'var(--keanu-color-text)');
  assert.equal(light['on-action'], 'var(--keanu-color-surface)');
  assert.equal(light['segment-track'], 'transparent');
  assert.equal(light['chip-fill'], 'transparent');
  assert.equal(light['chip-attention-fill'], 'var(--keanu-color-warning-surface)');
  assert.equal(light['font-weight-strong'], '500');
  assert.match(light['font-sans'] ?? '', /^Geist, /);
});

test('a brand that names its accent puts it on the main action, unless it says otherwise', () => {
  assert.equal(resolveTheme(harborBrand, 'light').action, 'var(--keanu-color-accent)');
  assert.equal(resolveTheme(harborBrand, 'light')['on-action'], 'var(--keanu-color-on-accent)');
  const accent = { light: { accent: '#0b5d5d' } };
  assert.equal(defineBrand({ id: 'teal', name: 'Teal', colours: accent }).action, 'accent');
  assert.equal(defineBrand({ id: 'teal', name: 'Teal', colours: accent, action: 'text' }).action, 'text');
  assert.equal(defineBrand({ id: 'plain', name: 'Plain', action: 'accent' }).action, 'accent');
  assert.throws(() => defineBrand({ id: 'odd', name: 'Odd', action: 'red' as never }), /action must be one of text, accent/);
});

test('the corners of buttons and fields follow the radius of the brand', () => {
  assert.equal(resolveTheme(defaultBrand, 'light')['radius-control'], '22px');
  assert.ok(parseFloat(resolveTheme(harborBrand, 'light')['radius-control'] ?? '') < 6);
  for (const brand of BRANDS) assert.equal(resolveTheme(brand, 'light')['radius-field'], `${brand.radius.small}px`);
});

test('every brand passes the contrast guard in the base look', () => {
  for (const brand of BRANDS) assert.deepEqual(contrastFailures(brand).map(({ message }) => message), [], brand.id);
});

test('the rules of the styles first clear the base look, so nothing of it shows through a style', () => {
  const cleared = declared(clearBaseLook(':root[data-keanu-style]'));
  assert.deepEqual([...new Set(cleared.values())], ['initial']);
  for (const style of STYLES.filter((name) => name !== 'classic')) {
    const own = new Set(brandTokens(defineBrand({ id: 'default', name: 'Default', style })).map((token) => token.name));
    for (const base of BRANDS) {
      assert.deepEqual(brandTokens(base).filter((token) => !own.has(token.name) && !cleared.has(token.name)).map((token) => token.name), [], `${style} over ${base.id}`);
    }
  }
});

test('a style keeps the neutral palette and type it was drawn on', () => {
  const mac = resolveTheme(defineBrand({ id: 'sample', name: 'Sample', style: 'mac' }), 'light');
  assert.equal(mac['font-weight-strong'], '600');
  assert.doesNotMatch(mac['font-sans'] ?? '', /Geist/);
  assert.equal(mac.action, undefined);
});

test('native fields, enhanced fields and buttons share one height, by default and in quiet', () => {
  assert.equal(resolveTheme(defaultBrand, 'light')['field-height'], 'var(--keanu-target-size)');
  const quiet = resolveTheme(defineBrand({ id: 'sample', name: 'Sample', style: 'quiet' }), 'light');
  assert.equal(quiet['control-height'], '44px');
  assert.equal(quiet['field-height'], 'var(--keanu-control-height)');
  assert.equal(quiet['field-corner'], 'var(--keanu-radius-field)');
});
