// The states of the component manifest (@keanui/ui-core) are the states the guards open: every state an entry names is a
// screen or a state of SCREENS or PLAYGROUND, and every one of those belongs to a component or to the frame.
import assert from 'node:assert/strict';
import { test } from 'node:test';

import { FRAME_SCREENS, MANIFEST } from '@keanui/ui-core/manifest';

import { CATALOGUE_STATE } from '../src/guards/catalogue.mjs';
import { PLAYGROUND, SCREENS } from '../src/screens.mjs';

/** The names the guards give the states they open: `<screen>`, `<screen>-<state>`, `playground-<state>`. */
const opened = [CATALOGUE_STATE, ...SCREENS.flatMap((screen) => [screen.name, ...screen.states.map((state) => `${screen.name}-${state.name}`)]), ...PLAYGROUND.map((state) => `playground-${state.name}`)];

test('every state the manifest names is one the guards open', () => {
  const named = MANIFEST.flatMap((entry) => entry.states.map((state) => ({ entry: entry.name, state })));
  assert.deepEqual(named.filter(({ state }) => !opened.includes(state)), []);
});

test('every state the guards open belongs to a component of the manifest, or to the frame', () => {
  const named = new Set([...MANIFEST.flatMap((entry) => entry.states), ...FRAME_SCREENS]);
  assert.deepEqual(opened.filter((state) => !named.has(state)), []);
});
