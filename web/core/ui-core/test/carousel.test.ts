import assert from 'node:assert/strict';
import { test } from 'node:test';

import { carouselImage, carouselIndex, carouselKey, carouselSwipe } from '../src/carousel.ts';

test('changes of collection size and invalid inputs never put a slide out of range', () => {
  assert.equal(carouselIndex(8, 3), 2);
  assert.equal(carouselIndex(-1, 4), 0);
  assert.equal(carouselIndex(1.7, 3), 1);
  assert.equal(carouselIndex(NaN, 3), 0);
  assert.equal(carouselIndex(3, 0), 0);
});

test('keys follow reading direction and leave browser shortcuts alone', () => {
  assert.equal(carouselKey({ key: 'Home' }, 1, 3), 0);
  assert.equal(carouselKey({ key: 'End' }, 1, 3), 2);
  assert.equal(carouselKey({ key: 'ArrowRight' }, 1, 3), 2);
  assert.equal(carouselKey({ key: 'ArrowLeft' }, 1, 3), 0);
  assert.equal(carouselKey({ key: 'ArrowRight' }, 1, 3, true), 0);
  assert.equal(carouselKey({ key: 'ArrowLeft' }, 1, 3, true), 2);
  assert.equal(carouselKey({ key: 'ArrowRight', altKey: true }, 1, 3), undefined);
  assert.equal(carouselKey({ key: 'Tab' }, 1, 3), undefined);
});

test('only an intentional horizontal swipe moves a slide', () => {
  const start = { clientX: 100, clientY: 10 };
  assert.equal(carouselSwipe(start, { clientX: 35, clientY: 20 }), 1);
  assert.equal(carouselSwipe(start, { clientX: 35, clientY: 20 }, true), -1);
  assert.equal(carouselSwipe(start, { clientX: 160, clientY: 20 }), -1);
  assert.equal(carouselSwipe(start, { clientX: 35, clientY: 80 }), 0);
  assert.equal(carouselSwipe(start, { clientX: 98, clientY: 8 }), 0);
  assert.equal(carouselSwipe(undefined, start), 0);
  assert.equal(carouselSwipe(start, undefined), 0);
});

test('slides only load local paths, including on a server without a document', () => {
  for (const value of ['images/trip.jpg', './a.png', '../assets/file.svg', '/files/a.png?q=1']) {
    assert.equal(carouselImage(value), value);
  }
  for (const value of [undefined, '', '#hash', '\u0001//remote.test', '//remote.test', '/\\remote.test', ' https://remote.test', 'http:\n//remote.test', 'data:image/svg+xml,test']) {
    assert.equal(carouselImage(value), undefined);
  }
});
