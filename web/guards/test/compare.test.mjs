// Two runs of a gallery compared: pictures with anti-aliasing tolerated and a diff written, trees line for line.
import assert from 'node:assert/strict';
import { existsSync, mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { after, test } from 'node:test';

import { PNG } from 'pngjs';

import { comparePictures, compareRuns, compareTrees, holdTrees, kept, pictures, readTrees, steady, treeLooks } from '../src/index.mjs';

const folder = mkdtempSync(join(tmpdir(), 'guards-'));
after(() => rmSync(folder, { recursive: true, force: true }));

/** A picture of `width` by `height` in one colour, with the pixels of `marks` in another. */
function picture(width, height, marks = []) {
  const png = new PNG({ width, height });
  for (let i = 0; i < width * height; i++) png.data.set([255, 255, 255, 255], i * 4);
  for (const [x, y] of marks) png.data.set([0, 0, 0, 255], (y * width + x) * 4);
  return PNG.sync.write(png);
}

function write(path, data) {
  mkdirSync(join(path, '..'), { recursive: true });
  writeFileSync(path, data);
}

test('equal pictures differ by nothing; a changed pixel counts and writes a diff image', () => {
  assert.deepEqual(comparePictures(picture(4, 4), picture(4, 4)), { size: null, pixels: 0 });
  const diff = join(folder, 'diff', 'one.png');
  const result = comparePictures(picture(8, 8), picture(8, 8, [[4, 4], [5, 4], [4, 5], [5, 5]]), { diff });
  assert.equal(result.pixels, 4);
  assert.ok(existsSync(diff));
});

test('pictures of different sizes differ in size, by every pixel', () => {
  const result = comparePictures(picture(4, 4), picture(4, 5));
  assert.deepEqual(result.size, { before: [4, 4], after: [4, 5] });
  assert.equal(result.pixels, 20);
});

test('two runs: what is missing, what was added, what is the same and what differs', () => {
  const before = join(folder, 'before');
  const now = join(folder, 'now');
  write(join(before, 'phone', 'a.png'), picture(4, 4));
  write(join(before, 'phone', 'b.png'), picture(8, 8));
  write(join(before, 'gone.png'), picture(2, 2));
  write(join(before, 'report.json'), '{}');
  write(join(now, 'phone', 'a.png'), picture(4, 4));
  write(join(now, 'phone', 'b.png'), picture(8, 8, [[3, 3], [4, 3], [3, 4], [4, 4]]));
  write(join(now, 'new.png'), picture(2, 2));
  assert.deepEqual(pictures(before), ['gone.png', 'phone/a.png', 'phone/b.png']);
  const result = compareRuns(before, now, { diffs: join(folder, 'diffs') });
  assert.equal(result.compared, 2);
  assert.equal(result.same, 1);
  assert.deepEqual(result.differ.map(({ file, pixels }) => [file, pixels]), [['phone/b.png', 4]]);
  assert.deepEqual(result.missing, ['gone.png']);
  assert.deepEqual(result.added, ['new.png']);
  assert.ok(existsSync(join(folder, 'diffs', 'phone', 'b.png')));
});

test('trees compare state by state, and a state on one side only is a difference', () => {
  const before = { 'phone-en': { pager: '- navigation', sheets: '- dialog' } };
  const now = { 'phone-en': { pager: '- navigation', sheets: '- alertdialog', extra: '- x' }, 'desktop-en': {} };
  assert.deepEqual(compareTrees(before, before), []);
  assert.deepEqual(compareTrees(before, now), [
    { look: 'phone-en', state: 'sheets', before: '- dialog', after: '- alertdialog' },
    { look: 'phone-en', state: 'extra', before: null, after: '- x' },
  ]);
  const path = join(folder, 'trees.json');
  writeFileSync(path, JSON.stringify(before));
  assert.deepEqual(readTrees(path), before);
  assert.equal(readTrees(join(folder, 'none.json')), null);
});

test('trees held to a recording are written where a reviewer finds them when they differ, and only then', () => {
  const recorded = { 'phone-en': { pager: '- navigation' } };
  const found = { 'phone-en': { pager: '- list' } };
  const out = join(folder, 'found', 'trees.json');
  assert.deepEqual(holdTrees(recorded, recorded, out), []);
  assert.equal(existsSync(out), false);
  assert.deepEqual(holdTrees(recorded, found, out), [{ look: 'phone-en', state: 'pager', before: '- navigation', after: '- list' }]);
  assert.deepEqual(readTrees(out), found);
});

test('a recording takes a phone and a desktop in each language, and leaves out the seconds of a countdown', () => {
  assert.deepEqual(
    treeLooks(['it', 'en']).map((look) => look.name),
    ['phone-it', 'phone-en', 'desktop-it', 'desktop-en'],
  );
  assert.equal(steady('- status: You can try again in 12 s.'), '- status: You can try again in N s.');
  assert.equal(steady('- text: 25 results'), '- text: 25 results');
});

test('a tree is kept in full in English, and as its digest in another language, which still changes with it', () => {
  assert.equal(kept('- heading "Pages"', { locale: 'en' }), '- heading "Pages"');
  const digest = kept('- heading "Seiten"', { locale: 'it' });
  assert.match(digest, /^sha256:[0-9a-f]{64}$/);
  assert.notEqual(kept('- heading "Seite"', { locale: 'it' }), digest);
});
