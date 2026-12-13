/**
 * The contrast guard. @keanui/design checks the pairs of colour roles of every brand
 * (`contrastFailures`). This one
 * checks what the components paint with them, as the browser paints it, on every
 * screen and in every state, in both themes and every brand:
 *
 * - every text has 4.5:1 against what is behind it (3:1 when large), including the
 *   colours mixed from two tokens and the layers axe leaves as "incomplete";
 * - every field, and every button that draws an edge or a fill, stands out from what
 *   is around it by 3:1 (WCAG 1.4.11).
 *
 * The focus ring is measured where the keyboard puts it (keyboard.e2e.test.mjs).
 */
import assert from 'node:assert/strict';
import { after, before, test } from 'node:test';

import { BRANDS, DEVICES, pool, runs, startGallery, THEMES, visit } from '../gallery.mjs';

/** Registers the contrast guard of a gallery (`defineGallery`) with the test runner. */
export function contrast(config) {
  let gallery;
  before(async () => {
    gallery = await startGallery(config);
  });
  after(async () => gallery?.close());

  const LOOKS = Object.keys(DEVICES).flatMap((device) =>
    THEMES.flatMap((theme) => BRANDS.map((brand) => ({ name: `${device}-${theme}-${brand}`, device, theme, brand, locale: 'it' }))),
  );

  test('every text and every control edge has its contrast, in every theme, brand and state', async () => {
    const failures = [];
    let checked = 0;
    const measure = async (page, look, where) => {
      // The tint under the pointer is feedback, not the edge of a control: measure the controls at rest.
      await page.mouse.move(0, 0);
      await page.evaluate(() => new Promise((resolve) => requestAnimationFrame(() => requestAnimationFrame(resolve))));
      const found = await page.evaluate(() => ({ text: window.galleryChecks.textContrast(), edges: window.galleryChecks.controlEdges() }));
      checked += 1;
      for (const item of found.text) failures.push({ look: look.name, where, text: item });
      for (const item of found.edges) failures.push({ look: look.name, where, edge: item });
    };
    await pool(LOOKS, 4, async (look) => {
      const page = await gallery.page(look.device, look);
      try {
        for (const screen of config.screens) {
          await visit(page, gallery.origin, look, screen.slug);
          await measure(page, look, screen.name);
          for (const state of screen.states) {
            if (!runs(state, look)) continue;
            await state.enter(page);
            await measure(page, look, `${screen.name}-${state.name}`);
            await state.leave(page);
          }
        }
      } finally {
        await page.context().close();
      }
    });
    console.log(`${checked} states measured in ${LOOKS.length} looks, ${failures.length} failures.`);
    assert.deepEqual(failures, []);
  });

  test('the appearance chosen in the page wins over the device: dark on a light device, light on a dark one', async () => {
    for (const [device, chosen] of [
      ['light', 'dark'],
      ['dark', 'light'],
    ]) {
      const page = await gallery.page('desktop', { theme: device });
      try {
        await visit(page, gallery.origin, { locale: 'en', theme: chosen }, 'notices');
        const scheme = await page.evaluate(() => getComputedStyle(document.documentElement).colorScheme);
        assert.equal(scheme, chosen);
        const background = await page.evaluate(() => window.galleryChecks.rgba(getComputedStyle(document.body).backgroundColor));
        const light = background.slice(0, 3).reduce((a, b) => a + b) > 382;
        assert.equal(light, chosen === 'light', `the page is not ${chosen} on a ${device} device`);
        assert.deepEqual(await page.evaluate(() => window.galleryChecks.textContrast()), []);
      } finally {
        await page.context().close();
      }
    }
  });
}
