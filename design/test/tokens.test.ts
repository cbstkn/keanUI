// The base tokens are data, and a brand changes only its own parameters.
import assert from 'node:assert/strict';
import { test } from 'node:test';

import { BRANDS, COLOUR_ROLES, DENSITIES, defaultBrand, resolveTheme, tokens } from '../src/index.ts';

test('spacing follows a 4 px grid and grows with its step', () => {
  const values = Object.values(tokens.space);
  assert.ok(values.length >= 8);
  for (const value of values) assert.equal(value % 4, 0, `${value} is not on the 4 px grid`);
  assert.deepEqual(values, [...values].sort((a, b) => a - b));
});

test('no density makes a target smaller than 44 px', () => {
  assert.equal(tokens.targetSize, 44);
  for (const density of DENSITIES) {
    assert.ok(tokens.density[density].rowHeight >= tokens.targetSize, `${density} rows are too short`);
  }
});

test('a theme resolves every token to a value, colours per theme and the rest shared', () => {
  const light = resolveTheme(defaultBrand, 'light');
  const dark = resolveTheme(defaultBrand, 'dark');
  for (const role of COLOUR_ROLES) {
    assert.match(light[`color-${role}`] ?? '', /^#[0-9a-f]{6}$/, role);
    assert.match(dark[`color-${role}`] ?? '', /^#[0-9a-f]{6}$/, role);
  }
  assert.notEqual(light['color-background'], dark['color-background']);
  assert.equal(light['space-4'], '16px');
  assert.equal(light['target-size'], '44px');
  assert.equal(light['font-size-body'], '0.9375rem');
  assert.match(light['font-size-title'] ?? '', /^clamp\(/);
  assert.equal(light['radius-full'], '9999px');
  assert.match(light['shadow-1'] ?? '', /#[0-9a-f]{8}$/);
  assert.notEqual(light['shadow-1'], dark['shadow-1']);
  assert.equal(light['duration-medium'], '200ms');
  for (const value of Object.values(light)) assert.ok(value.length > 0);
});

test('page content has three widths in rem, so a reader who enlarges the text keeps as many words on a line', () => {
  assert.deepEqual(tokens.contentWidth, { narrow: 40, regular: 64, wide: 80 });
  const light = resolveTheme(defaultBrand, 'light');
  assert.equal(light['content-narrow'], '40rem');
  assert.equal(light['content-regular'], '64rem');
  assert.equal(light['content-wide'], '80rem');
  assert.equal(resolveTheme(defaultBrand, 'dark')['content-wide'], '80rem');
});

test('a brand changes colours, type, logo, radius and density, and nothing the components are built from', () => {
  const brandParameter = /^(color-|font-(sans|display|mono)$|font-weight-display$|radius-(small|medium|large)$|radius-(control|field)$|check-radius$|control-|gap$|row-height$|logo$|action$|on-action$|action-shade$|scene-color$)/;
  const shared = (brand: (typeof BRANDS)[number]): Record<string, string> =>
    Object.fromEntries(Object.entries(resolveTheme(brand, 'light')).filter(([name]) => !brandParameter.test(name)));
  for (const brand of BRANDS) assert.deepEqual(shared(brand), shared(defaultBrand), brand.id);
});
