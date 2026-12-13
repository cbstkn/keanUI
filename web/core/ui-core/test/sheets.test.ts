// The decisions behind dialogs and sheets: the presentation on a screen, the widths, and the swipe that closes.
import assert from 'node:assert/strict';
import { test } from 'node:test';

import fc from 'fast-check';

import { DIALOG_WIDTHS, PHONE_QUERY, releaseSpeed, sheetPresentation, sheetWidth, SIDE_SHEET_WIDTHS, swipeOutcome } from '../src/index.ts';

test('a sheet opens as asked from 600 px up, and at the bottom on a phone', () => {
  assert.equal(sheetPresentation('dialog', { width: 600 }), 'dialog');
  assert.equal(sheetPresentation('side', { width: 1440 }), 'side');
  assert.equal(sheetPresentation('dialog', { width: 599 }), 'bottom');
  assert.equal(sheetPresentation('side', { width: 320 }), 'bottom');
  assert.equal(PHONE_QUERY, '(max-width: 599.98px)');
});

test('a width of the set is its pixels; a CSS length stays as it is; nothing is nothing', () => {
  assert.deepEqual(DIALOG_WIDTHS, { narrow: '400px', regular: '520px', wide: '720px' });
  assert.deepEqual(SIDE_SHEET_WIDTHS, { narrow: '360px', regular: '480px', wide: '720px' });
  assert.equal(sheetWidth('narrow', DIALOG_WIDTHS), '400px');
  assert.equal(sheetWidth('42rem', DIALOG_WIDTHS), '42rem');
  assert.equal(sheetWidth('toString', DIALOG_WIDTHS), 'toString');
  assert.equal(sheetWidth(undefined, DIALOG_WIDTHS), undefined);
});

test('a bottom sheet closes past a third of its height, 48 px at least, and goes back short of it', () => {
  assert.equal(swipeOutcome({ distance: 100, velocity: 0, height: 300 }), 'close');
  assert.equal(swipeOutcome({ distance: 99, velocity: 0, height: 300 }), 'return');
  assert.equal(swipeOutcome({ distance: 48, velocity: 0, height: 90 }), 'close');
  assert.equal(swipeOutcome({ distance: 47, velocity: 0, height: 90 }), 'return');
});

test('a quick flick closes it, even a short one, but not a twitch', () => {
  assert.equal(swipeOutcome({ distance: 16, velocity: 0.5, height: 600 }), 'close');
  assert.equal(swipeOutcome({ distance: 15, velocity: 3, height: 600 }), 'return');
  assert.equal(swipeOutcome({ distance: 40, velocity: 0.49, height: 600 }), 'return');
});

test('the speed is read over the last 100 ms of the drag, or from its last move before them', () => {
  const moves = [
    { at: 0, y: 0 },
    { at: 150, y: 10 },
    { at: 200, y: 20 },
  ];
  assert.equal(releaseSpeed(moves, { at: 260, y: 50 }), (50 - 20) / 60);
  assert.equal(releaseSpeed(moves, { at: 240, y: 50 }), (50 - 10) / 90);
  assert.equal(releaseSpeed(moves, { at: 400, y: 40 }), (40 - 20) / 200);
  assert.equal(releaseSpeed([], { at: 10, y: 5 }), 0);
  assert.equal(releaseSpeed([{ at: 10, y: 0 }], { at: 10, y: 5 }), 5);
});

test('a longer drag never turns a close into a return', () => {
  fc.assert(
    fc.property(fc.nat(2000), fc.nat(2000), fc.double({ min: 0, max: 5, noNaN: true }), fc.integer({ min: 1, max: 2000 }), (a, b, velocity, height) => {
      const [short, long] = a <= b ? [a, b] : [b, a];
      if (swipeOutcome({ distance: short, velocity, height }) === 'close') assert.equal(swipeOutcome({ distance: long, velocity, height }), 'close');
    }),
  );
});
