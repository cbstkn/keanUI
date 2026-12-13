// The arithmetic of the pager, as the Angular pager showed it: ranges, pages, sizes, and where a choice leads.
import assert from 'node:assert/strict';
import { test } from 'node:test';

import fc from 'fast-check';

import { LISTED_PAGES, pageAfterResize, pagerModel, typedPage } from '../src/index.ts';

test('stays out of the way while every result fits in the smallest page, and shows on a later page', () => {
  assert.equal(pagerModel({ page: 0, pageSize: 25, total: 10, sizes: [10, 25] }).shown, false);
  assert.equal(pagerModel({ page: 0, pageSize: 25, total: 11, sizes: [10, 25] }).shown, true);
  assert.equal(pagerModel({ page: 2, pageSize: 25, total: 3 }).shown, true);
});

test('says which results are on the page and how many pages there are', () => {
  const model = pagerModel({ page: 1, pageSize: 25, total: 143, sizes: [10, 25, 50, 100] });
  assert.deepEqual(model.range, { kind: 'range', first: 26, last: 50, total: 143 });
  assert.equal(model.count, 6);
  assert.deepEqual(model.pages, [0, 1, 2, 3, 4, 5]);
  assert.deepEqual([model.hasPrevious, model.hasNext], [true, true]);
  const last = pagerModel({ page: 5, pageSize: 25, total: 143 });
  assert.deepEqual(last.range, { kind: 'range', first: 126, last: 143, total: 143 });
  assert.deepEqual([last.hasPrevious, last.hasNext], [true, false]);
});

test('counts a single result and an empty page plainly', () => {
  assert.deepEqual(pagerModel({ page: 0, pageSize: 25, total: 1 }).range, { kind: 'position', position: 1, total: 1 });
  assert.deepEqual(pagerModel({ page: 3, pageSize: 25, total: 26 }).range, { kind: 'position', position: 0, total: 26 });
  assert.deepEqual(pagerModel({ page: 0, pageSize: 25, total: 0 }).range, { kind: 'position', position: 0, total: 0 });
});

test('lists the size in use with the sizes offered, smallest first, and keeps the page on screen whose results have gone', () => {
  assert.deepEqual(pagerModel({ page: 0, pageSize: 30, total: 143, sizes: [50, 10] }).options, [10, 30, 50]);
  assert.deepEqual(pagerModel({ page: 0, pageSize: 25, total: 143 }).options, [25]);
  const gone = pagerModel({ page: 7, pageSize: 25, total: 30 });
  assert.equal(gone.count, 2);
  assert.equal(gone.last, 8);
  assert.equal(gone.pages.length, 8);
});

test('lists the pages up to a hundred, and none past it, where the reader types the number', () => {
  assert.equal(pagerModel({ page: 0, pageSize: 1, total: LISTED_PAGES }).pages.length, LISTED_PAGES);
  assert.deepEqual(pagerModel({ page: 0, pageSize: 1, total: LISTED_PAGES + 1 }).pages, []);
});

test('a new size keeps the first result of the page in view', () => {
  assert.equal(pageAfterResize(2, 25, 10), 5);
  assert.equal(pageAfterResize(5, 10, 25), 2);
  assert.equal(pageAfterResize(0, 25, 100), 0);
});

test('a typed page is the nearest page past either end; anything that is not a number leaves the page', () => {
  assert.equal(typedPage('3', 0, 6), 2);
  assert.equal(typedPage(' 2.6 ', 0, 6), 2);
  assert.equal(typedPage('0', 4, 6), 0);
  assert.equal(typedPage('99', 0, 6), 5);
  assert.equal(typedPage('', 4, 6), 4);
  assert.equal(typedPage('abc', 4, 6), 4);
});

test('for any list, the range lies within the results and a resized page still holds the first result', () => {
  fc.assert(
    fc.property(fc.integer({ min: 0, max: 50 }), fc.integer({ min: 1, max: 200 }), fc.integer({ min: 0, max: 5000 }), fc.integer({ min: 1, max: 200 }), (page, pageSize, total, newSize) => {
      const model = pagerModel({ page, pageSize, total });
      assert.ok(model.count >= 1 && model.last >= model.count && model.last >= page + 1);
      if (model.range.kind === 'range') assert.ok(model.range.first < model.range.last && model.range.last <= total);
      const first = page * pageSize;
      const resized = pageAfterResize(page, pageSize, newSize);
      assert.ok(resized * newSize <= first && first < (resized + 1) * newSize);
    }),
  );
});
