/**
 * The keyboard guard's measure of a focus ring, in Chromium: a control drawn by its label (a radio left unseen,
 * `opacity: 0`, under the segment of a segmented control) shows its ring on that label, and the ring is measured there.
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

/** The ring of the radio reached with Tab, where its label draws `ring` when the radio has the keyboard's focus. */
async function ringOfUnseenRadio(ring) {
  await page.setContent(`<!doctype html>
    <style>
      body { background: #fff; }
      label { position: relative; display: inline-block; padding: 12px; }
      input { position: absolute; inset: 0; margin: 0; opacity: 0; }
      label:has(input:focus-visible) { outline: ${ring}; outline-offset: 2px; }
    </style>
    <label><input type="radio" name="view" checked /> List</label>`);
  await page.addScriptTag({ content: script });
  await page.keyboard.press('Tab');
  return page.evaluate(() => window.galleryChecks.focusRing());
}

test('the ring of an unseen radio is the ring its label draws', async () => {
  const found = await ringOfUnseenRadio('2px solid #1a56db');
  assert.equal(found.drawn, true);
  assert.equal(found.width, 2);
  assert.ok(found.contrast >= 3, `contrast ${found.contrast}`);
  assert.match(found.element, /^input/, 'the control with the focus is the one reported');
  assert.match(found.drawnBy, /^label/);
});

test('an unseen radio whose label draws no ring has none', async () => {
  assert.equal((await ringOfUnseenRadio('none')).drawn, false);
});
