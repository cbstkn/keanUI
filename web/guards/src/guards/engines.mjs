/**
 * The layout and keyboard guards, sampled in the two other engines a reader meets:
 * WebKit on a phone (the engine of every browser on an iPhone) and Firefox on a
 * desktop. Chromium runs every guard over every screen, state and look; these runs take
 * a few screens and states that show what an engine lays out or focuses differently:
 *
 * - at 320 px, with the text at its size, at twice it and with the root text at twice
 *   its own, no sampled screen or state scrolls sideways and no page header squeezes
 *   its title under 8em;
 * - dialogs and sheets take their place (a bottom sheet on the phone; centred, or at
 *   the right edge, on the desktop), and on the desktop the frame fills the viewport;
 * - Tab reaches every control of the sampled screens, each with a whole focus ring of
 *   3:1; each dialog and sheet takes the focus, holds it, closes with Escape and gives
 *   it back.
 *
 * Their browsers are installed in CI, where these runs are required. On a machine
 * without them each run is skipped with a notice, as ./check does for Chromium.
 */
import assert from 'node:assert/strict';
import { test } from 'node:test';

import { DESKTOP, installed, PHONE, PHONE_SCREEN, startGallery, TEXT_SIZES, visit } from '../gallery.mjs';

/** Registers the engines guards of a gallery (`defineGallery`) with the test runner. */
export function engines(config) {
  /** The screens of the sample: the page header with two actions, dialogs and sheets, a list, the pagers, the messages. */
  const SAMPLE = ['', 'layout', 'sheets', 'lists', 'pager', 'messages', 'icons'];
  /** States of the playground whose layout depends most on the engine: words that wrap, a stacked header. */
  const PLAYGROUND_SAMPLE = ['pager-full-leading-comfortable', 'header-stacked-leading-standard', 'header-inline-none-comfortable-details'];

  const RUNS = [
    { engine: 'webkit', device: 'phone', look: { locale: 'it' } },
    { engine: 'firefox', device: 'desktop', look: { locale: 'en' } },
  ];

  /** Skipped where the browser is missing, with a notice; never skipped in CI, where a missing browser fails. */
  function skip(engine) {
    if (installed(engine) || process.env.CI) return false;
    const notice = `NOTICE: Playwright's ${engine} is not installed, so the gallery's sampled run in it was skipped. Install: pnpm --filter ${config.folder} exec playwright install ${engine}`;
    console.log(notice);
    return notice;
  }

  const screen = (name) => config.screens.find((item) => item.name === name);
  const playgroundState = (name) => {
    const state = screen('playground').states.find((item) => item.name === name);
    assert(state, `no state ${name} on the playground`);
    return state;
  };

  /** The faults of the ring of the focused control, as the keyboard guard reads them. */
  async function ringFaults(page) {
    const found = await page.evaluate(async () => {
      await new Promise((resolve) => requestAnimationFrame(() => requestAnimationFrame(resolve)));
      return window.galleryChecks.focusRing();
    });
    if (found.element === null) return { found, faults: [] };
    const faults = [];
    if (!found.focusVisible) faults.push('not :focus-visible');
    if (!found.drawn) faults.push(`no ring (${found.width} px)`);
    if (found.contrast !== null && found.contrast < 3) faults.push(`ring ${found.colour} on ${found.background} is ${found.contrast}:1`);
    if (found.clippedBy) faults.push(`ring cut by ${found.clippedBy}`);
    return { found, faults };
  }

  for (const run of RUNS) {
    const { engine, device, look } = run;
    const where = `${engine} on a ${device}`;
    const skipped = skip(engine);

    test(`${where}: at 320 px no sampled screen or state scrolls sideways or squeezes a title, at every text size`, { skip: skipped }, async () => {
      const gallery = await startGallery(config, { engine });
      const failures = [];
      try {
        const page = await gallery.page(device === 'phone' ? { ...PHONE, viewport: { width: 320, height: 700 } } : { viewport: { width: 320, height: 700 } }, look);
        const measure = async (name) => {
          for (const size of TEXT_SIZES) {
            const result = await page.evaluate(size.measure);
            if (result.overflow > 0 || result.narrowHeadings.length > 0) failures.push({ where: name, text: size.name, ...result });
          }
        };
        for (const slug of SAMPLE) {
          await visit(page, gallery.origin, look, slug);
          await measure(slug || 'overview');
        }
        await visit(page, gallery.origin, look, 'playground');
        for (const name of PLAYGROUND_SAMPLE) {
          await playgroundState(name).enter(page);
          await measure(`playground-${name}`);
        }
        await page.context().close();
      } finally {
        await gallery.close();
      }
      assert.deepEqual(failures, []);
    });

    test(`${where}: dialogs and sheets take their place${device === 'desktop' ? ', and the frame fills the viewport' : ''}`, { skip: skipped }, async () => {
      const gallery = await startGallery(config, { engine });
      const near = (a, b) => Math.abs(a - b) <= 1;
      try {
        const page = await gallery.page(device === 'phone' ? { ...PHONE, viewport: PHONE_SCREEN } : DESKTOP, look);
        await visit(page, gallery.origin, look, 'sheets');
        for (const state of screen('sheets').states) {
          await state.enter(page);
          const { viewport, pane } = await page.evaluate(() => ({
            viewport: { width: document.documentElement.clientWidth, height: innerHeight },
            pane: document.querySelector('.keanu-sheet-container').getBoundingClientRect().toJSON(),
          }));
          if (device === 'phone') {
            assert(near(pane.left, 0) && near(pane.width, viewport.width), `${state.name}: the bottom sheet is not the full width`);
            assert(near(pane.bottom, viewport.height), `${state.name}: the bottom sheet is not at the bottom`);
            assert(pane.height <= viewport.height * 0.9 + 1, `${state.name}: the bottom sheet is ${pane.height} px, more than 90 % of the screen`);
          } else if (state.name === 'side-sheet') {
            assert(near(pane.width, 480) && near(pane.right, viewport.width), `the side sheet is not 480 px at the right edge: ${JSON.stringify(pane)}`);
            assert(near(pane.top, 0) && near(pane.bottom, viewport.height), 'the side sheet does not take the full height');
          } else {
            assert(near(pane.width, 520), `${state.name}: ${pane.width} px wide, not 520`);
            assert(near(pane.left, viewport.width - pane.right), `${state.name}: not centred`);
          }
          await state.leave(page);
        }
        if (device === 'desktop') {
          for (const slug of SAMPLE) {
            await visit(page, gallery.origin, look, slug);
            const frame = await page.evaluate(() => {
              const root = document.documentElement;
              const main = document.querySelector('main');
              return { scrolls: root.scrollHeight > root.clientHeight, sideways: root.scrollWidth > root.clientWidth, bottom: Math.round(main.getBoundingClientRect().bottom), viewport: innerHeight, overflowY: getComputedStyle(main).overflowY };
            });
            assert(!frame.scrolls && !frame.sideways, `${slug || 'overview'}: the document scrolls`);
            assert.equal(frame.bottom, frame.viewport, `${slug || 'overview'}: the screen does not reach the bottom of the viewport`);
            assert.match(frame.overflowY, /^(auto|scroll)$/, `${slug || 'overview'}: the screen is not the scroll region`);
          }
        }
        await page.context().close();
      } finally {
        await gallery.close();
      }
    });

    test(`${where}: Tab reaches every control of the sampled screens with a whole ring, and dialogs hold and give back the focus`, { skip: skipped }, async () => {
      const gallery = await startGallery(config, { engine });
      const failures = [];
      try {
        const page = await gallery.page(device === 'phone' ? PHONE : DESKTOP, look);
        for (const slug of SAMPLE) {
          await visit(page, gallery.origin, look, slug);
          const expected = await page.evaluate(() => window.galleryChecks.tabbable());
          const reached = [];
          for (let i = 0; i < expected.length + 3; i++) {
            await page.keyboard.press('Tab');
            const { found, faults } = await ringFaults(page);
            if (found.element === null) break;
            if (reached.includes(found.element) && reached[0] === found.element) break;
            reached.push(found.element);
            if (faults.length) failures.push({ where: slug || 'overview', element: found.element, faults });
          }
          // Safari moves Tab through fields and buttons, and through links only with the reader's setting (Option+Tab
          // otherwise): in WebKit a link the Tab key passes over is the engine's choice, not a fault of the page.
          const required = engine === 'webkit' ? expected.filter((element) => !element.startsWith('a')) : expected;
          const missed = required.filter((element) => !reached.includes(element));
          if (missed.length) failures.push({ where: slug || 'overview', missed });
        }
        await visit(page, gallery.origin, look, 'sheets');
        for (const kind of ['dialog', 'side-sheet', 'confirmation', 'destructive']) {
          const trigger = page.locator(`[data-gallery-open="${kind}"]`);
          await trigger.focus();
          await page.keyboard.press('Enter');
          const dialog = page.locator('[role=dialog], [role=alertdialog]');
          await dialog.waitFor();
          await page.waitForFunction(() => document.querySelector('[role=dialog], [role=alertdialog]')?.contains(document.activeElement));
          for (let i = 0; i < 6; i++) {
            await page.keyboard.press(i % 2 ? 'Shift+Tab' : 'Tab');
            if (!(await dialog.evaluate((element) => element.contains(document.activeElement)))) failures.push({ where: `sheets-${kind}`, fault: 'the focus left the dialog' });
          }
          await page.keyboard.press('Escape');
          await dialog.waitFor({ state: 'detached' });
          if (!(await trigger.evaluate((element) => element === document.activeElement))) failures.push({ where: `sheets-${kind}`, fault: 'the focus did not come back' });
        }
        await page.context().close();
      } finally {
        await gallery.close();
      }
      assert.deepEqual(failures, []);
    });
  }

  test('the sample names states the playground has', () => {
    for (const name of PLAYGROUND_SAMPLE) assert(config.playground.some((state) => state.name === name), name);
  });
}
