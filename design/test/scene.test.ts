// The ground of a scene: one dark colour in both themes, on which white words read.
import assert from 'node:assert/strict';
import { test } from 'node:test';

import { BRANDS, contrast, contrastFailures, defaultBrand, defineBrand, resolveTheme, STYLES } from '../src/index.ts';

test('every brand and every style has a scene on which white words keep 4.5:1, the same in both themes', () => {
  const brands = [...BRANDS, ...STYLES.map((style) => defineBrand({ id: 'sample', name: 'Sample', style }))];
  for (const brand of brands) {
    const [light, dark] = [resolveTheme(brand, 'light'), resolveTheme(brand, 'dark')];
    assert.equal(light['scene-color'], dark['scene-color'], brand.id);
    assert.ok(contrast('#ffffff', light['scene-color'] ?? '') >= 4.5, `${brand.id} ${brand.style ?? ''}: ${light['scene-color']}`);
  }
});

test('a brand may name its scene; otherwise it is the accent, darkened where it is too light', () => {
  assert.equal(resolveTheme(defaultBrand, 'light')['scene-color'], '#1557e0');
  const scene = (input: object) => resolveTheme(defineBrand({ id: 'acme', name: 'Acme', ...input }), 'light')['scene-color'];
  assert.equal(scene({ colours: { light: { accent: '#0b5d5d' } } }), '#0b5d5d');
  assert.equal(scene({ scene: '#5b2a86' }), '#5b2a86');
  assert.notEqual(scene({ colours: { light: { accent: '#ffb000', 'on-accent': '#0d0d0d' } } }), '#ffb000');
});

test('a scene that is not a colour is refused, and one too light for white words fails the contrast guard', () => {
  assert.throws(() => defineBrand({ id: 'odd', name: 'Odd', scene: 'blue' }), /scene must be a colour/);
  const failures = contrastFailures(defineBrand({ id: 'pale', name: 'Pale', scene: '#9cc4ff' }));
  assert.ok(failures.some(({ message }) => message.includes('scene')));
});
