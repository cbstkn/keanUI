/**
 * The guard of dialogs and sheets as they come and go, on the Sheets screen:
 *
 * - a dialog and a side sheet leave with their exit animation, on the exit easing,
 *   then close with their result and give the focus back; with reduced motion they
 *   close at once;
 * - a sheet's header holds its title and a close button: a 44 px icon with a name
 *   in the language of the page, shown in a tooltip on the keyboard's focus, that
 *   closes with no result;
 * - on a phone a bottom sheet takes the focus itself, so no keyboard covers it
 *   before it is read; a confirmation keeps its cancel button focused;
 * - a bottom sheet follows a finger down from its handle, goes back when let go
 *   short, and closes when dragged far enough or flicked;
 * - in the dark theme the page behind a dialog recedes: its text shows at most 3:1.
 *
 * The other guards run with reduced motion, to measure and picture what stays; this
 * one turns it off where it watches a movement.
 */
import assert from 'node:assert/strict';
import { after, before, test } from 'node:test';

import { startGallery, visit } from '../gallery.mjs';

/** Registers the sheets guard of a gallery (`defineGallery`) with the test runner. */
export function sheets(config) {
  let gallery;
  before(async () => {
    gallery = await startGallery(config);
  });
  after(async () => gallery?.close());

  const DIALOG = '[role=dialog], [role=alertdialog]';
  const EXIT_EASING = 'cubic-bezier(0.3, 0, 1, 1)';

  /** Waits until nothing moves in the page: the sheet where it stops. */
  const still = (page) => page.waitForFunction(() => document.getAnimations().every((animation) => animation.playState !== 'running'));

  /** Opens a dialog of the screen from its button, with the keyboard, and waits until it stops. */
  async function openFromKeyboard(page, kind) {
    const trigger = page.locator(`[data-gallery-open="${kind}"]`);
    await trigger.focus();
    await page.keyboard.press('Enter');
    await page.locator(DIALOG).waitFor();
    await still(page);
    return trigger;
  }

  /**
   * Watches the next close: when the pane took the closing class, what animated then, and how long after the
   * request the dialog left the page.
   */
  const watchClose = (page) =>
    page.evaluate(() => {
      const log = { asked: 0, closing: null, left: null };
      window.galleryClose = log;
      window.addEventListener('keydown', () => (log.asked ||= window.performance.now()), { capture: true, once: true });
      window.addEventListener('click', () => (log.asked ||= window.performance.now()), { capture: true, once: true });
      const pane = document.querySelector('.keanu-sheet:has([role=dialog], [role=alertdialog])');
      const container = pane.querySelector('[role=dialog], [role=alertdialog]');
      new window.MutationObserver((_, observer) => {
        if (!pane.classList.contains('keanu-sheet-closing') || log.closing) return;
        log.closing = {
          at: window.performance.now(),
          animations: container.getAnimations().map((animation) => ({
            name: animation.animationName,
            // A CSS animation's timing function is the easing of its keyframes.
            easing: animation.effect.getKeyframes()[0]?.easing,
            duration: animation.effect.getTiming().duration,
          })),
        };
        observer.disconnect();
      }).observe(pane, { attributes: true, attributeFilter: ['class'] });
      new window.MutationObserver((_, observer) => {
        if (container.isConnected) return;
        log.left = window.performance.now();
        observer.disconnect();
      }).observe(document.body, { childList: true, subtree: true });
    });
  const closeLog = (page) => page.evaluate(() => window.galleryClose);

  /** The words the screen shows for how the last dialog closed, once they are drawn. */
  async function result(page) {
    await page.waitForFunction(() => document.querySelector('.gallery-result')?.textContent.trim());
    return page.locator('.gallery-result').innerText();
  }

  test('a dialog and a side sheet leave with their exit animation, keep their result and give the focus back', async () => {
    const page = await gallery.page('desktop', { locale: 'en' });
    try {
      await page.emulateMedia({ reducedMotion: 'no-preference' });
      await visit(page, gallery.origin, { locale: 'en' }, 'sheets');
      for (const [kind, close, expected] of [
        ['dialog', 'save', /renamed/],
        ['side-sheet', 'escape', /no result/],
      ]) {
        const trigger = await openFromKeyboard(page, kind);
        await watchClose(page);
        if (close === 'escape') await page.keyboard.press('Escape');
        else await page.locator(DIALOG).locator('.keanu-button-primary').click();
        await page.locator(DIALOG).waitFor({ state: 'detached' });
        const log = await closeLog(page);
        assert(log.closing, `${kind}: the pane never took the closing class`);
        const exit = log.closing.animations.find((animation) => animation.name.endsWith('-out'));
        assert(exit, `${kind}: no exit animation (${JSON.stringify(log.closing.animations)})`);
        assert.equal(exit.easing, EXIT_EASING, `${kind}: not on the exit easing (${JSON.stringify(exit)})`);
        assert(log.left - log.asked >= exit.duration * 0.8, `${kind}: left ${Math.round(log.left - log.asked)} ms after the request`);
        assert(await trigger.evaluate((element) => element === document.activeElement), `${kind}: the focus did not come back`);
        assert.match(await result(page), expected, `${kind}: the result was lost`);
      }
    } finally {
      await page.context().close();
    }
  });

  test('with reduced motion a dialog and a sheet close at once', async () => {
    for (const device of ['desktop', 'phone']) {
      const page = await gallery.page(device, { locale: 'en' });
      try {
        await visit(page, gallery.origin, { locale: 'en' }, 'sheets');
        for (const kind of ['dialog', 'side-sheet', 'confirmation']) {
          const trigger = await openFromKeyboard(page, kind);
          await watchClose(page);
          await page.keyboard.press('Escape');
          await page.locator(DIALOG).waitFor({ state: 'detached' });
          const log = await closeLog(page);
          assert(log.left - log.asked < 50, `${device} ${kind}: left ${Math.round(log.left - log.asked)} ms after Escape`);
          assert(await trigger.evaluate((element) => element === document.activeElement), `${device} ${kind}: the focus did not come back`);
        }
      } finally {
        await page.context().close();
      }
    }
  });

  for (const [device, locale, name] of [
    ['desktop', 'en', 'Close'],
    ['desktop', 'it', 'Chiudi'],
    ['phone', 'it', 'Chiudi'],
  ]) {
    test(`on a ${device} in ${locale} a sheet's header holds its title and a close button named "${name}"`, async () => {
      const page = await gallery.page(device, { locale });
      try {
        await visit(page, gallery.origin, { locale }, 'sheets');
        const trigger = await openFromKeyboard(page, 'side-sheet');
        const sheet = page.locator(DIALOG);
        const header = sheet.locator('.keanu-dialog-header');
        const title = header.locator('.keanu-dialog-title');
        const close = header.getByRole('button', { name, exact: true });
        assert.equal(await close.count(), 1, 'no close button with its name in the header');
        assert.equal(await title.innerText(), await sheet.evaluate((element) => document.getElementById(element.getAttribute('aria-labelledby'))?.innerText));
        const [box, titleBox, sheetBox] = await Promise.all([close.boundingBox(), title.boundingBox(), sheet.boundingBox()]);
        assert(box.width >= 44 && box.height >= 44, `the close button is ${box.width} by ${box.height} px`);
        assert(box.x >= titleBox.x + titleBox.width - 1, 'the close button is not after the title');
        assert(box.x + box.width <= sheetBox.x + sheetBox.width, 'the close button leaves the sheet');
        assert(box.y < titleBox.y + titleBox.height && box.y + box.height > titleBox.y, 'the close button is not beside the title');
        if (device === 'desktop') {
          // The first focus stays on the first field; the close button is one Shift+Tab before it, with its tooltip.
          assert.equal(await page.evaluate(() => document.activeElement.tagName), 'INPUT', 'the first field has not the focus');
          await page.keyboard.press('Shift+Tab');
          assert(await close.evaluate((element) => element === document.activeElement), 'Shift+Tab did not reach the close button');
          await page.locator('.keanu-tooltip').waitFor();
          assert.equal((await page.locator('.keanu-tooltip').innerText()).trim(), name);
          await page.keyboard.press('Enter');
        } else {
          await close.click();
        }
        await sheet.waitFor({ state: 'detached' });
        assert(await trigger.evaluate((element) => element === document.activeElement), 'the focus did not come back');
        // The words of a result are the gallery's own; in English they say there was none.
        const closedWith = await result(page);
        if (locale === 'en') assert.match(closedWith, /no result/);
      } finally {
        await page.context().close();
      }
    });
  }

  test('on a phone a bottom sheet takes the focus itself; a confirmation keeps its cancel button focused', async () => {
    const page = await gallery.page('phone', { locale: 'en' });
    try {
      await visit(page, gallery.origin, { locale: 'en' }, 'sheets');
      for (const kind of ['dialog', 'side-sheet', 'confirmation']) {
        await openFromKeyboard(page, kind);
        await page.waitForFunction(() => document.querySelector('[role=dialog], [role=alertdialog]')?.contains(document.activeElement));
        const focused = await page.evaluate(() => ({
          dialog: document.activeElement?.matches('[role=dialog], [role=alertdialog]'),
          cancel: document.activeElement?.hasAttribute('data-keanu-cancel'),
        }));
        if (kind === 'confirmation') assert(focused.cancel, `${kind}: the cancel button has not the focus`);
        else assert(focused.dialog, `${kind}: the focus is not on the sheet itself`);
        await page.keyboard.press('Escape');
        await page.locator(DIALOG).waitFor({ state: 'detached' });
      }
    } finally {
      await page.context().close();
    }
  });

  /** A finger on the touch screen of the phone, through the browser's own touch input. */
  async function finger(page) {
    const cdp = await page.context().newCDPSession(page);
    const touch = (type, x, y) => cdp.send('Input.dispatchTouchEvent', { type, touchPoints: type === 'touchEnd' ? [] : [{ x, y }] });
    return {
      /** Drags from (x, y) down by `distance` in `steps` moves, resting `rest` ms before letting go. */
      async drag(x, y, distance, { steps = 8, rest = 0 } = {}) {
        await touch('touchStart', x, y);
        for (let step = 1; step <= steps; step++) await touch('touchMove', x, y + (distance * step) / steps);
        if (rest) await page.waitForTimeout(rest);
        await touch('touchEnd', x, y + distance);
      },
    };
  }

  for (const motion of ['no-preference', 'reduce']) {
    test(`on a phone a bottom sheet follows a finger down from its handle (reduced motion: ${motion})`, async () => {
      const page = await gallery.page('phone', { locale: 'en' });
      try {
        await page.emulateMedia({ reducedMotion: motion });
        await visit(page, gallery.origin, { locale: 'en' }, 'sheets');
        const touch = await finger(page);
        const sheet = page.locator(DIALOG);

        // Short of the threshold, slowly: it goes back where it rests, and stays open.
        let trigger = await openFromKeyboard(page, 'side-sheet');
        const rest = await sheet.boundingBox();
        const handle = await sheet.locator('.keanu-sheet-handle').boundingBox();
        assert(handle && handle.height >= 24, 'no handle a finger can take');
        const [x, y] = [handle.x + handle.width / 2, handle.y + handle.height / 2];
        await touch.drag(x, y, 40, { rest: 200 });
        await still(page);
        const back = await sheet.boundingBox();
        assert(Math.abs(back.y - rest.y) <= 1, `it did not go back: ${rest.y} then ${back.y}`);
        assert.equal(await sheet.count(), 1, 'a short drag closed it');

        // Past the threshold: it closes with no result and gives the focus back.
        await touch.drag(x, y, rest.height * 0.6, { rest: 200 });
        await sheet.waitFor({ state: 'detached' });
        assert(await trigger.evaluate((element) => element === document.activeElement), 'the focus did not come back');
        assert.match(await result(page), /no result/);

        // A flick: short and fast.
        trigger = await openFromKeyboard(page, 'dialog');
        await touch.drag(x, (await sheet.locator('.keanu-sheet-handle').boundingBox()).y + 12, 60, { steps: 2 });
        await sheet.waitFor({ state: 'detached' });
        assert(await trigger.evaluate((element) => element === document.activeElement), 'the focus did not come back after a flick');
      } finally {
        await page.context().close();
      }
    });
  }

  /** The highest contrast between two pixels of a region of the page, as the screen shows it. */
  async function contrastIn(page, box) {
    const png = (await page.screenshot({ clip: box })).toString('base64');
    return page.evaluate(async (data) => {
      const image = new window.Image();
      image.src = `data:image/png;base64,${data}`;
      await image.decode();
      const canvas = Object.assign(document.createElement('canvas'), { width: image.width, height: image.height });
      const context = canvas.getContext('2d');
      context.drawImage(image, 0, 0);
      const pixels = context.getImageData(0, 0, image.width, image.height).data;
      let [darkest, lightest] = [null, null];
      const linear = (v) => (v / 255 <= 0.04045 ? v / 255 / 12.92 : ((v / 255 + 0.055) / 1.055) ** 2.4);
      for (let i = 0; i < pixels.length; i += 4) {
        const l = 0.2126 * linear(pixels[i]) + 0.7152 * linear(pixels[i + 1]) + 0.0722 * linear(pixels[i + 2]);
        darkest = darkest === null ? l : Math.min(darkest, l);
        lightest = lightest === null ? l : Math.max(lightest, l);
      }
      return (lightest + 0.05) / (darkest + 0.05);
    }, png);
  }

  test('in the dark theme the page behind a dialog recedes behind a scrim; the light theme stays as it was', async () => {
    for (const theme of ['dark', 'light']) {
      const page = await gallery.page('desktop', { locale: 'en', theme });
      try {
        await visit(page, gallery.origin, { locale: 'en', theme }, 'sheets');
        // The start of the heading: the side sheet covers the end of its box.
        const box = await page.locator('main .keanu-page-header h1').boundingBox();
        const heading = { ...box, width: Math.min(box.width, 400) };
        const before = await contrastIn(page, heading);
        await openFromKeyboard(page, 'side-sheet');
        const scrim = await page.evaluate(() => {
          const [r, g, b, a] = window.galleryChecks.rgba(getComputedStyle(document.querySelector('.keanu-backdrop')).backgroundColor);
          return { colour: [r, g, b], alpha: a };
        });
        const behind = await contrastIn(page, heading);
        if (theme === 'dark') {
          assert(scrim.alpha >= 0.3, `the scrim is ${scrim.alpha} opaque`);
          assert(before >= 4.5, `the heading shows ${before.toFixed(2)}:1 before the dialog`);
          assert(behind <= 3, `the heading still shows ${behind.toFixed(2)}:1 behind the dialog`);
        } else {
          assert.equal(scrim.alpha, 0, 'the light theme has a scrim');
          assert(behind < before, 'the page behind does not dim');
        }
      } finally {
        await page.context().close();
      }
    }
  });
}
