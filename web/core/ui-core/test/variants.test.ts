// The vocabulary of the variants, and the order in which a choice is made: own, around, application, default.
import assert from 'node:assert/strict';
import { test } from 'node:test';

import { chosenDensity, chosenIcons, DENSITIES, ICONS, WIDTHS } from '../src/index.ts';

test('the values of each variant, defaults first where a variant has one', () => {
  assert.deepEqual(WIDTHS, ['narrow', 'regular', 'wide']);
  assert.deepEqual(ICONS, ['none', 'leading', 'only']);
  assert.deepEqual(DENSITIES, ['compact', 'standard', 'comfortable']);
});

test('icons: the component\'s own, then the one around it, then the application\'s, then its default', () => {
  assert.equal(chosenIcons('none', { icons: 'only' }, 'leading', 'leading'), 'none');
  assert.equal(chosenIcons(undefined, { icons: 'only' }, 'leading', 'none'), 'none');
  assert.equal(chosenIcons(undefined, { icons: 'only' }, 'leading'), 'only');
  assert.equal(chosenIcons(undefined, {}, 'leading'), 'leading');
});

test('density: the component\'s own, the region\'s, the application\'s; none for the brand\'s; an empty value is no choice', () => {
  assert.equal(chosenDensity('compact', 'comfortable', { density: 'standard' }), 'compact');
  assert.equal(chosenDensity('', 'comfortable', { density: 'standard' }), 'comfortable');
  assert.equal(chosenDensity(undefined, undefined, { density: 'standard' }), 'standard');
  assert.equal(chosenDensity(undefined, undefined, {}), undefined);
});
