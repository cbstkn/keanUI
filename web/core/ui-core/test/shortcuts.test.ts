import assert from 'node:assert/strict';
import { test } from 'node:test';

import { createShortcutOwner } from '../src/index.ts';

test('the last claim owns the shortcut, and a release hands it back to the claim before it', () => {
  const shortcut = createShortcutOwner();
  const first = shortcut.claim();
  assert.equal(first.owns(), true);
  const second = shortcut.claim();
  assert.deepEqual([first.owns(), second.owns()], [false, true]);
  second.release();
  assert.deepEqual([first.owns(), second.owns()], [true, false]);
  second.release();
  assert.equal(first.owns(), true, 'a second release changes nothing');
});

test('releasing a claim that does not own the shortcut leaves the owner as it is', () => {
  const shortcut = createShortcutOwner();
  const first = shortcut.claim();
  const second = shortcut.claim();
  first.release();
  assert.equal(second.owns(), true);
  second.release();
  assert.equal(shortcut.claim().owns(), true);
});
