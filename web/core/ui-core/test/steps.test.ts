import assert from 'node:assert/strict';
import { test } from 'node:test';

import { stepIndex, stepKey } from '../src/index.ts';

const items = [{ id: 'gather' }, { id: 'queue' }, { id: 'follow' }];

test('the chosen step is the one named, or the first when the name is unknown', () => {
  assert.equal(stepIndex(items, 'queue'), 1);
  assert.equal(stepIndex(items, undefined), 0);
  assert.equal(stepIndex(items, 'gone'), 0);
  assert.equal(stepIndex([], 'gather'), -1);
});

test('the arrows go round the steps, Home and End go to the ends', () => {
  assert.equal(stepKey({ key: 'ArrowDown' }, 0, 3), 1);
  assert.equal(stepKey({ key: 'ArrowDown' }, 2, 3), 0);
  assert.equal(stepKey({ key: 'ArrowUp' }, 0, 3), 2);
  assert.equal(stepKey({ key: 'Home' }, 2, 3), 0);
  assert.equal(stepKey({ key: 'End' }, 0, 3), 2);
});

test('other keys and shortcuts of the browser are left alone', () => {
  assert.equal(stepKey({ key: 'ArrowRight' }, 0, 3), undefined);
  assert.equal(stepKey({ key: 'ArrowDown', altKey: true }, 0, 3), undefined);
  assert.equal(stepKey({ key: 'End' }, 0, 0), undefined);
});
