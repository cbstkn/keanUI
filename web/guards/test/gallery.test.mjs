// What every gallery shares: its definition (with the code samples of its playground) and the wait for a drawn screen.
import assert from 'node:assert/strict';
import { test } from 'node:test';

import { chromium } from 'playwright';

import { ANGULAR_CODE, defineGallery, installed, PLAYGROUND, settle } from '../src/index.mjs';

const base = { build: '/tmp/gallery', screens: [], playground: [], screenshots: '/tmp/pictures', folder: './web/sample' };

test('a gallery keeps the code samples of its playground, which the Angular ones stand in for when it names none', () => {
  assert.equal(defineGallery(base).code, undefined);
  const code = { button: [{ icons: 'only' }, /^<Button/] };
  assert.equal(defineGallery({ ...base, code }).code, code);
});

test('the Angular code samples name a template or a call for every component of the playground', () => {
  const components = new Set(PLAYGROUND.map((state) => state.query.component));
  assert.deepEqual(Object.keys(ANGULAR_CODE).sort(), [...components].sort());
  for (const [component, [choices, expected]] of Object.entries(ANGULAR_CODE)) {
    assert.equal(typeof choices, 'object', component);
    assert(expected instanceof RegExp, component);
  }
});

test('a screen is settled once every row of tabs has stopped scrolling', { skip: !installed('chromium') && !process.env.CI && 'Chromium is not installed' }, async () => {
  const browser = await chromium.launch();
  try {
    const page = await browser.newPage();
    await page.setContent(`
      <main><keanu-page-header class="keanu-page-header"><h1>Screen</h1></keanu-page-header>
        <nav data-keanu-scroll-row style="overflow-x: auto; width: 200px; white-space: nowrap">
          <a href="#a" style="display: inline-block; width: 4000px">A long row of tabs</a>
        </nav>
      </main>`);
    // A row brings its current tab into view as the screen opens: a scroll still under way, 40 px a frame.
    await page.evaluate(() => {
      const row = document.querySelector('[data-keanu-scroll-row]');
      const step = () => {
        row.scrollLeft += 40;
        if (row.scrollLeft < row.scrollWidth - row.clientWidth) requestAnimationFrame(step);
      };
      requestAnimationFrame(step);
    });
    await settle(page);
    const row = await page.evaluate(() => {
      const element = document.querySelector('[data-keanu-scroll-row]');
      return { left: element.scrollLeft, end: element.scrollWidth - element.clientWidth };
    });
    assert.equal(row.left, row.end, 'settled while the row was still scrolling');
  } finally {
    await browser.close();
  }
});
