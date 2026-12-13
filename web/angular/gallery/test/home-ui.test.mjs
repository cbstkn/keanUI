import assert from 'node:assert/strict';
import { test } from 'node:test';

import gallery from './gallery.config.mjs';

test('the gallery guards visit every home panel and confirmation state', () => {
  const home = gallery.screens.filter(({ slug }) => slug === 'home-ui');
  assert.equal(home.length, 1);
  const states = home[0].states;
  assert.deepEqual(states.map(({ name }) => name), [
    'panel-loading', 'panel-ready', 'panel-empty', 'panel-error', 'panel-busy',
    'confirmation-absent', 'confirmation-pending', 'confirmation-step-up', 'confirmation-tainted',
    'confirmation-expired', 'confirmation-busy', 'confirmation-error',
  ]);
  for (const state of states) {
    assert.equal(typeof state.enter, 'function', state.name);
    assert.equal(typeof state.leave, 'function', state.name);
  }
});

test('each open home confirmation declares its keyboard expectations', () => {
  const home = gallery.screens.find(({ slug }) => slug === 'home-ui');
  assert.deepEqual(home.states.filter((state) => state.dialog).map(({ name, dialog }) => [
    name, dialog.initialFocus, dialog.escape,
  ]), [
    ['confirmation-pending', '[data-part=cancel]', 'close'],
    ['confirmation-step-up', '[data-part=cancel]', 'close'],
    ['confirmation-tainted', '[data-part=cancel]', 'close'],
    ['confirmation-expired', '[data-part=cancel]', 'close'],
    ['confirmation-busy', '[data-part=cancel]', 'stay'],
    ['confirmation-error', '[data-part=cancel]', 'close'],
  ]);
});
