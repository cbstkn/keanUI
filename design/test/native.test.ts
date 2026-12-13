// The export for native platforms: plain numbers and #rrggbb colours per theme, no CSS.
// Prepared for mobile/ and not read by anything yet.
import assert from 'node:assert/strict';
import { test } from 'node:test';

import { BRANDS, COLOUR_ROLES, harborBrand, nativeTokens } from '../src/index.ts';

test('every brand exports both themes with numbers and hexadecimal colours only', () => {
  for (const brand of BRANDS) {
    const native = nativeTokens(brand);
    assert.equal(native.format, 1);
    assert.equal(native.brand, brand.id);
    for (const theme of ['light', 'dark'] as const) {
      const tokens = native.themes[theme];
      assert.deepEqual(Object.keys(tokens.color).sort(), [...COLOUR_ROLES].sort());
      for (const colour of Object.values(tokens.color)) assert.match(colour, /^#[0-9a-f]{6}$/);
      const text = JSON.stringify(tokens);
      assert.ok(!/var\(|rem|px|light-dark|clamp/.test(text), text);
    }
  }
});

test('dimensions are in points, one CSS pixel each', () => {
  const light = nativeTokens(harborBrand).themes.light;
  assert.equal(light.space['4'], 16);
  assert.equal(light.fontSize.body, 15);
  assert.equal(light.radius.medium, harborBrand.radius.medium);
  assert.equal(light.targetSize, 44);
  assert.equal(light.duration.medium, 200);
  assert.deepEqual(light.contentWidth, { narrow: 640, regular: 1024, wide: 1280 });
  assert.equal(light.color.accent, harborBrand.colours.light.accent);
  assert.equal(nativeTokens(harborBrand).themes.dark.color.accent, harborBrand.colours.dark.accent);
});
