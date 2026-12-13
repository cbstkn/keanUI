// The code of the playground is JSX: for each sample the guards hold the gallery to (REACT_CODE), the code of that
// choice matches, and a choice left at its defaults names no option at all.
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';
import { URLSearchParams } from 'node:url';

import { codeOf } from '../src/playground/code.ts';
import { COMPONENTS, CONTROLS, readChoice } from '../src/playground/options.ts';
import { REACT_CODE } from './gallery.config.mjs';

const english = JSON.parse(readFileSync(new URL('../src/i18n/messages.en.json', import.meta.url), 'utf8')).translations;
const t = (id) => english[id];

test('every component of the playground has its sample, and its code matches it', () => {
  assert.deepEqual(Object.keys(REACT_CODE).sort(), [...COMPONENTS].sort());
  for (const [component, [choices, expected]] of Object.entries(REACT_CODE)) {
    const choice = readChoice(`?${new URLSearchParams({ component, ...choices })}`);
    assert.match(codeOf(choice, t), expected, component);
  }
});

test('a choice at its defaults names no option, a changed one names each in the order of the controls', () => {
  for (const component of COMPONENTS) {
    const code = codeOf(readChoice(`?component=${component}`), t);
    for (const [key] of CONTROLS[component]) assert.doesNotMatch(code, new RegExp(`\\b${key}=`), `${component}: ${code}`);
  }
  const code = codeOf(readChoice('?component=page-header&layout=stacked&icons=none&density=compact'), t);
  assert.match(code, / layout="stacked" icons="none" density="compact">/);
});
