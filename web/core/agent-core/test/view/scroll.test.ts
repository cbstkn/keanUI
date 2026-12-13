// Whether the list follows the end of the answer.
import assert from 'node:assert/strict';
import { test } from 'node:test';

import { FOLLOW_WITHIN, FOLLOWING, scrollPolicy, type ScrollState } from '../../src/view/index.ts';

const away: ScrollState = { following: false, unseen: false };
const awayUnseen: ScrollState = { following: false, unseen: true };

test('a list at the end follows what grows', () => {
  assert.deepEqual(scrollPolicy(FOLLOWING, { type: 'grew' }), { state: FOLLOWING, scrollToEnd: true });
});

test('a reader who scrolled away is left there, and told that something arrived', () => {
  assert.deepEqual(scrollPolicy(FOLLOWING, { type: 'scrolled', fromEnd: FOLLOW_WITHIN + 1 }), { state: away, scrollToEnd: false });
  assert.deepEqual(scrollPolicy(away, { type: 'grew' }), { state: awayUnseen, scrollToEnd: false });
  assert.deepEqual(scrollPolicy(awayUnseen, { type: 'grew' }), { state: awayUnseen, scrollToEnd: false });
  assert.deepEqual(scrollPolicy(awayUnseen, { type: 'scrolled', fromEnd: 400 }), { state: awayUnseen, scrollToEnd: false });
});

test('within 48 px of the end is the end', () => {
  assert.equal(FOLLOW_WITHIN, 48);
  assert.deepEqual(scrollPolicy(FOLLOWING, { type: 'scrolled', fromEnd: 48 }), { state: FOLLOWING, scrollToEnd: false });
  assert.deepEqual(scrollPolicy(FOLLOWING, { type: 'scrolled', fromEnd: 0 }), { state: FOLLOWING, scrollToEnd: false });
});

test('coming back to the end follows again and has seen everything', () => {
  assert.deepEqual(scrollPolicy(awayUnseen, { type: 'scrolled', fromEnd: 10 }), { state: FOLLOWING, scrollToEnd: false });
});

test('asking for the latest, or sending a message, goes to the end and follows', () => {
  assert.deepEqual(scrollPolicy(awayUnseen, { type: 'jump' }), { state: FOLLOWING, scrollToEnd: true });
  assert.deepEqual(scrollPolicy(away, { type: 'sent' }), { state: FOLLOWING, scrollToEnd: true });
  assert.deepEqual(scrollPolicy(FOLLOWING, { type: 'sent' }), { state: FOLLOWING, scrollToEnd: true });
});
