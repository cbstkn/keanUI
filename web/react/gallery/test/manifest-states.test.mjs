// The states the component manifest names for each component are states of the guards' screens, and the React gallery
// shows every one of them.
import assert from 'node:assert/strict';
import { test } from 'node:test';

import { MANIFEST } from '@keanui/ui-core/manifest';
import { CATALOGUE_STATE, SCREENS as ALL_SCREENS } from '@keanui/ui-guards';
import * as ui from '@keanui/ui-react';

import { SCREENS } from './gallery.config.mjs';

/** Every state of some screens, as the manifest names them: `<screen>` and `<screen>-<state>`. */
const states = (screens) => new Set([CATALOGUE_STATE, ...screens.flatMap((screen) => [screen.name, ...screen.states.map((state) => `${screen.name}-${state.name}`)])]);
/** The export of a component in @keanui/ui-react: its name without the prefix, in PascalCase. */
const exported = (name) => name.replace(/(^|-)(\w)/g, (_, dash, letter) => letter.toUpperCase());

test('every state the manifest names is a state of the guards’ screens', () => {
  const known = states(ALL_SCREENS);
  const unknown = MANIFEST.flatMap((entry) => entry.states.filter((state) => !known.has(state)).map((state) => `${entry.name}: ${state}`));
  assert.deepEqual(unknown, []);
});

test('the gallery shows every state of each component of @keanui/ui-react, and the adapter has every component', () => {
  const shown = states(SCREENS);
  const built = MANIFEST.filter((entry) => typeof ui[exported(entry.name)] === 'function');
  console.log(`Components of @keanui/ui-react in the manifest: ${built.map((entry) => entry.name).join(', ')}`);
  // The sheets are opened through useSheets() and the command palette through useCommands(), not components of
  // their own, and the fields and choices are the application's own markup (`markup: 'application'`); the others
  // are exported by their names.
  const opened = ['dialog', 'side-sheet', 'bottom-sheet', 'sheet', 'command-palette'];
  assert.equal(typeof ui.useCommands, 'function');
  assert.deepEqual(
    MANIFEST.filter((entry) => !built.includes(entry) && !opened.includes(entry.name) && entry.markup !== 'application').map((entry) => entry.name),
    [],
  );
  const missing = MANIFEST.flatMap((entry) => entry.states.filter((state) => !shown.has(state)).map((state) => `${entry.name}: ${state}`));
  assert.deepEqual(missing, []);
});
