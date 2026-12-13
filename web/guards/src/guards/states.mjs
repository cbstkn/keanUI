/**
 * The states of what a reader presses, in the engine: under a mouse every kind of button
 * has a hover tint and a deeper pressed one; on a phone a tap leaves no tint behind
 * (a touch screen keeps `:hover` on what was tapped last); a tooltip waits for a pointer
 * that rests, and does not come back with a focus a closing menu gives back after Escape;
 * a row of tabs that hides more offers a mouse a scroll button at each end that hides
 * more, and a phone, which swipes, none.
 */
import assert from 'node:assert/strict';
import { after, before, test } from 'node:test';

import { startGallery, visit } from '../gallery.mjs';

/** Registers the states guards of a gallery (`defineGallery`) with the test runner. */
export function states(config) {
  let gallery;
  before(async () => {
    gallery = await startGallery(config);
  });
  after(async () => gallery?.close());

  /** Every kind of button of the global styles, by its classes. */
  const KINDS = {
    plain: 'keanu-button',
    primary: 'keanu-button keanu-button-primary',
    danger: 'keanu-button keanu-button-danger',
    icon: 'keanu-icon-button',
    link: 'keanu-link-button',
  };

  /** A row of one button of each kind, at the top of the screen. */
  async function buttons(page) {
    await page.evaluate((kinds) => {
      const row = document.createElement('p');
      for (const [kind, classes] of Object.entries(kinds)) {
        const button = document.createElement('button');
        Object.assign(button, { type: 'button', className: classes, textContent: kind });
        button.dataset.kind = kind;
        row.append(button);
      }
      document.querySelector('main').prepend(row);
    }, KINDS);
  }

  const background = (button) => button.evaluate((element) => getComputedStyle(element).backgroundColor);

  test('under a mouse every kind of button has a hover tint and a deeper pressed one', async () => {
    const failures = [];
    for (const theme of ['light', 'dark']) {
      const page = await gallery.page('desktop', { theme });
      try {
        await visit(page, gallery.origin, { locale: 'en', theme }, 'icons');
        await buttons(page);
        for (const kind of Object.keys(KINDS)) {
          const button = page.locator(`[data-kind=${kind}]`);
          await page.mouse.move(0, 0);
          const rest = await background(button);
          await button.hover();
          const hover = await background(button);
          await page.mouse.down();
          const pressed = await background(button);
          await page.mouse.up();
          if (hover === rest) failures.push({ theme, kind, fault: `no hover tint (${rest})` });
          if (pressed === hover || pressed === rest) failures.push({ theme, kind, fault: `pressed as at rest or hovered (${pressed})` });
        }
      } finally {
        await page.context().close();
      }
    }
    assert.deepEqual(failures, []);
  });

  test('on a phone a tap leaves no tint behind on any kind of button', async () => {
    const failures = [];
    const page = await gallery.page('phone');
    try {
      await visit(page, gallery.origin, { locale: 'en' }, 'icons');
      await buttons(page);
      for (const kind of Object.keys(KINDS)) {
        const button = page.locator(`[data-kind=${kind}]`);
        const rest = await background(button);
        await button.tap();
        // The pressed state goes as the finger lifts; a hover tint would stay.
        const back = await page
          .waitForFunction(
            ([selector, colour]) => getComputedStyle(document.querySelector(selector)).backgroundColor === colour,
            [`[data-kind=${kind}]`, rest],
            { timeout: 2000 },
          )
          .then(() => true)
          .catch(() => false);
        if (!back) failures.push({ kind, rest, after: await background(button) });
      }
    } finally {
      await page.context().close();
    }
    assert.deepEqual(failures, []);
  });

  test('a tooltip waits for a mouse pointer that rests on its control', async () => {
    const page = await gallery.page('desktop');
    try {
      await visit(page, gallery.origin, { locale: 'en' }, 'icons');
      const control = page.locator('main .keanu-page-header .keanu-icon-button');
      const box = await control.boundingBox();
      await page.evaluate(() => {
        // When the pointer arrives and when the tooltip appears, both on the page's clock.
        window.tipShown = new Promise((resolve) => {
          new window.MutationObserver((_, observer) => {
            if (!document.querySelector('.keanu-tooltip')) return;
            observer.disconnect();
            resolve(window.performance.now());
          }).observe(document.body, { childList: true, subtree: true });
        });
        document.addEventListener('pointerover', () => (window.arrived ??= window.performance.now()), { once: true, capture: true });
      });
      await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2);
      const waited = await page.evaluate(async () => (await window.tipShown) - window.arrived);
      assert(waited >= 280, `the tooltip showed ${Math.round(waited)} ms after the pointer arrived`);
    } finally {
      await page.context().close();
    }
  });

  test('a tooltip does not come back with a focus given back after Escape, by a closing menu or a script', async () => {
    const page = await gallery.page('desktop');
    try {
      /** Tab onto the control from the one before it, as a reader comes to it: the tooltip shows. */
      const tabOnto = async (control) => {
        await control.focus();
        await page.keyboard.press('Shift+Tab');
        await page.keyboard.press('Tab');
        await page.locator('.keanu-tooltip').waitFor();
      };
      const noTooltip = async (where) => {
        await page.waitForTimeout(400);
        assert.equal(await page.locator('.keanu-tooltip').count(), 0, `${where}: the tooltip came back with the focus`);
      };

      // A menu closed with Escape gives the focus back to its button.
      await visit(page, gallery.origin, { locale: 'en' }, 'playground', { component: 'language-menu', icons: 'only' });
      const trigger = page.locator('[data-gallery=preview] .keanu-language-menu button');
      await tabOnto(trigger);
      await page.keyboard.press('Enter');
      await page.getByRole('menu').waitFor();
      await page.keyboard.press('Escape');
      await page.getByRole('menu').waitFor({ state: 'detached' });
      assert(await trigger.evaluate((element) => element === document.activeElement), 'the focus did not come back to the menu button');
      await noTooltip('menu');

      // A dialog gives it back a moment later, once it has gone: a script's focus after Escape.
      await visit(page, gallery.origin, { locale: 'en' }, 'playground', { component: 'button', icons: 'only' });
      const control = page.locator('[data-gallery=preview] .keanu-button-icon-only').first();
      await tabOnto(control);
      await page.keyboard.press('Escape');
      await page.locator('.keanu-tooltip').waitFor({ state: 'detached' });
      await control.evaluate((element) => {
        element.blur();
        window.setTimeout(() => element.focus(), 50);
      });
      await page.waitForFunction(() => document.activeElement?.classList.contains('keanu-button-icon-only'));
      await noTooltip('script');
      // The reader's own move brings it back.
      await tabOnto(control);
    } finally {
      await page.context().close();
    }
  });

  /** The scroll buttons of the layout screen's row of tabs: whether each is shown, and where. */
  const scrollButtons = (page) =>
    page.locator('[data-gallery=tabs]').evaluate((row) => {
      const shown = (button) => button.checkVisibility({ visibilityProperty: true });
      const part = (direction) => {
        const button = row.querySelector(`.keanu-scroll-row-button[data-direction=${direction}]`);
        const box = button.getBoundingClientRect();
        const centre = document.elementFromPoint(box.left + box.width / 2, box.top + box.height / 2);
        return {
          shown: shown(button),
          width: box.width,
          height: box.height,
          hit: button.contains(centre),
          hidden: button.getAttribute('aria-hidden'),
          tabIndex: button.tabIndex,
        };
      };
      const edge = row.getBoundingClientRect();
      return { start: part('start'), end: part('end'), left: row.scrollLeft, max: row.scrollWidth - row.clientWidth, row: { left: edge.left, right: edge.right } };
    });

  test('a row of tabs that hides more offers a mouse a scroll button at each end that hides more, and a phone none', async () => {
    const page = await gallery.page('desktop', { locale: 'en' });
    try {
      await visit(page, gallery.origin, { locale: 'en' }, 'layout');
      const row = page.locator('[data-gallery=tabs]');
      // From the start: only the end hides more.
      await row.evaluate((element) => element.scrollTo({ left: 0, behavior: 'instant' }));
      await page.waitForFunction(() => !document.querySelector('[data-gallery=tabs]').hasAttribute('data-more-start'));
      let state = await scrollButtons(page);
      assert(state.max > 0, 'the row of tabs does not hide more on a desktop: nothing to try the buttons on');
      assert.equal(state.start.shown, false, 'the start button shows at the start');
      assert.equal(state.end.shown, true, 'the end button does not show where the row hides more');
      for (const button of [state.start, state.end]) {
        assert.equal(button.hidden, 'true', 'a scroll button is not hidden from assistive technology');
        assert.equal(button.tabIndex, -1, 'a scroll button is a stop of the Tab key');
      }
      assert(state.end.width >= 44 && state.end.height >= 44, `the end button is ${state.end.width} by ${state.end.height} px`);
      assert(state.end.hit, 'the end button is covered');
      // A press scrolls the row towards its end and leaves the focus where it was.
      const before = await page.evaluate(() => document.activeElement?.tagName);
      await page.locator('[data-gallery=tabs] .keanu-scroll-row-button[data-direction=end]').click();
      // The row scrolls first, then the directive marks what it hides and shows the start button: wait for the mark.
      await page.waitForFunction(() => document.querySelector('[data-gallery=tabs]').hasAttribute('data-more-start'));
      assert.equal(await page.evaluate(() => document.activeElement?.tagName), before, 'the press moved the focus');
      state = await scrollButtons(page);
      assert.equal(state.start.shown, true, 'the start button does not show once the row hides tabs before');
      assert(state.start.hit, 'the start button is covered');
    } finally {
      await page.context().close();
    }
    const phone = await gallery.page('phone', { locale: 'en' });
    try {
      await visit(phone, gallery.origin, { locale: 'en' }, 'layout');
      const state = await scrollButtons(phone);
      assert(state.max > 0, 'the row of tabs does not hide more on a phone');
      assert.deepEqual([state.start.shown, state.end.shown], [false, false], 'a phone, which swipes, shows a scroll button');
    } finally {
      await phone.context().close();
    }
  });
}
