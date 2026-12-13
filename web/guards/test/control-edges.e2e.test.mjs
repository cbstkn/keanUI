/**
 * The contrast guard's measure of a control's edge (WCAG 1.4.11), in Chromium: a checkbox, a radio and a switch that a
 * stylesheet draws itself (`appearance: none`) are fields whose edge the reader must see, as a text field is.
 */
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { after, before, test } from 'node:test';

import { chromium } from 'playwright';

const script = readFileSync(new URL('../src/in-page.mjs', import.meta.url), 'utf8');
let browser;
let page;

before(async () => {
  browser = await chromium.launch();
  page = await browser.newPage();
});
after(() => browser?.close());

/** The controls whose edge misses 3:1, on a white page where each control has the edge given. */
async function faults(edge) {
  await page.setContent(`<!doctype html>
    <style>
      body { background: #fff; }
      input { appearance: none; inline-size: 20px; block-size: 20px; border: 2px solid ${edge}; background: #fff; }
    </style>
    <label><input type="checkbox" /> One</label>
    <label><input type="radio" /> Two</label>
    <label><input type="checkbox" role="switch" /> Three</label>`);
  await page.addScriptTag({ content: script });
  return page.evaluate(() => window.galleryChecks.controlEdges().map((fault) => fault.control));
}

test('a checkbox, a radio and a switch drawn by the stylesheet with a faint edge fail, as a field would', async () => {
  assert.equal((await faults('#dddddd')).length, 3);
});

test('the same controls with an edge of 3:1 pass', async () => {
  assert.deepEqual(await faults('#767676'), []);
});
