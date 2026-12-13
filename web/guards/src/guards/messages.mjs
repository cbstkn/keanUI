/**
 * The floating messages, measured where the other guards only picture them:
 *
 * - the stack never leaves the viewport: on a small phone and a short window, with the
 *   text at its size and at twice it (the root's size, as a phone's text setting gives
 *   it), it scrolls inside itself and every close button can be reached;
 * - on a phone two messages at most are open, the others behind a button that opens them;
 * - in a narrow column the icon of the tone sits above the words, no word is broken in
 *   the middle, and a support code moves to the next line whole;
 * - closing a message from the keyboard sends the focus to the next message, or back
 *   to where it was before the messages; never to the page's body;
 * - a message leaves with a short movement, and at once with reduced motion;
 * - what floats, and a notice that appears in a page, is said by a live region that was
 *   in the accessibility tree before it (Chromium's own tree, read through its protocol).
 */
import assert from 'node:assert/strict';
import { join } from 'node:path';
import { after, before, test } from 'node:test';

import { DESKTOP, LOCALES, PHONE, screenshotFolder, settle, startGallery, visit } from '../gallery.mjs';

/** Registers the messages guard of a gallery (`defineGallery`) with the test runner. */
export function messages(config) {
  let gallery;
  before(async () => {
    gallery = await startGallery(config);
  });
  after(async () => gallery?.close());

  const pictures = () => screenshotFolder(config, 'messages');

  /** Twice the text size, as a browser's or a phone's text setting gives it: the root's size, so `rem` grows too. */
  const largeText = (page) =>
    page.evaluate(async () => {
      document.documentElement.style.fontSize = '200%';
      await new Promise((resolve) => requestAnimationFrame(() => requestAnimationFrame(resolve)));
    });

  /** The words of these elements that a line break cuts in two: each word is one line unless it is wider than one. */
  function brokenWords(selector) {
    const broken = [];
    for (const element of document.querySelectorAll(selector)) {
      const width = element.getBoundingClientRect().width;
      const walker = document.createTreeWalker(element, NodeFilter.SHOW_TEXT);
      for (let node = walker.nextNode(); node; node = walker.nextNode()) {
        for (const match of node.data.matchAll(/\S+/g)) {
          const range = document.createRange();
          range.setStart(node, match.index);
          range.setEnd(node, match.index + match[0].length);
          const rects = [...range.getClientRects()].filter((rect) => rect.width > 0);
          const lines = new Set(rects.map((rect) => Math.round(rect.top)));
          const wide = rects.reduce((sum, rect) => sum + rect.width, 0);
          if (lines.size > 1 && wide <= width) broken.push(match[0]);
        }
      }
    }
    return broken;
  }

  /** The support codes whose visible part is cut across lines though it fits on one. */
  function splitCodes() {
    return [...document.querySelectorAll('.keanu-support-code code')]
      .filter((code) => code.checkVisibility())
      .filter((code) => {
        const range = document.createRange();
        range.selectNodeContents(code);
        const rects = [...range.getClientRects()].filter((rect) => rect.width > 1);
        const lines = new Set(rects.map((rect) => Math.round(rect.top)));
        const fits = rects.reduce((sum, rect) => sum + rect.width, 0) <= code.closest('.keanu-support-code').getBoundingClientRect().width;
        return lines.size > 1 && fits;
      })
      .map((code) => code.textContent);
  }

  const region = (page) => page.locator('aside.keanu-messages');
  const notices = (page) => region(page).locator('.keanu-notice');

  /** Every message at once: a question, a warning with its countdown, an error with its code and an outcome with undo. */
  async function everything(page) {
    await page.locator('[data-gallery-message=all]').click();
    await region(page).locator('.keanu-question .keanu-notice').waitFor();
  }

  /** Where the stack is, and whether each close button can be scrolled into view, uncovered. */
  const measure = (page) =>
    page.evaluate(async () => {
      const list = document.querySelector('aside.keanu-messages .keanu-messages-list') ?? document.querySelector('aside.keanu-messages');
      const style = getComputedStyle(list);
      const box = list.getBoundingClientRect();
      const unreachable = [];
      for (const close of document.querySelectorAll('aside.keanu-messages .keanu-notice .keanu-notice-close')) {
        close.scrollIntoView({ block: 'nearest' });
        await new Promise(requestAnimationFrame);
        const rect = close.getBoundingClientRect();
        const hit = document.elementFromPoint(rect.left + rect.width / 2, rect.top + rect.height / 2);
        if (rect.top < 0 || rect.bottom > innerHeight + 1 || !close.contains(hit)) {
          unreachable.push({ top: Math.round(rect.top), bottom: Math.round(rect.bottom), hit: hit?.tagName });
        }
      }
      list.scrollTop = 0;
      return {
        bottom: Math.round(box.bottom),
        height: Math.round(box.height),
        viewport: innerHeight,
        overflow: style.overflowY,
        overscroll: style.overscrollBehaviorY,
        unreachable,
      };
    });

  test('the stack never leaves the viewport and scrolls inside itself; on a phone two messages are open at most', async (t) => {
    const looks = [
      { name: 'phone-360', device: { ...PHONE, viewport: { width: 360, height: 640 } }, phone: true },
      { name: 'phone-320', device: { ...PHONE, viewport: { width: 320, height: 568 } }, phone: true },
      { name: 'short-window', device: { viewport: { width: 900, height: 420 } }, phone: false },
      { name: 'desktop', device: DESKTOP, phone: false },
    ];
    for (const look of looks) {
      for (const factor of [1, 2]) {
        for (const locale of LOCALES) {
          await t.test(`${look.name}, text ×${factor}, ${locale}`, async () => {
            const page = await gallery.page(look.device, { locale });
            try {
              await visit(page, gallery.origin, { locale }, 'messages');
              if (factor === 2) await largeText(page);
              await everything(page);
              const more = region(page).locator('.keanu-messages-more');
              if (look.phone) {
                await more.waitFor();
                assert.equal(await notices(page).count(), 2, 'a phone opens two messages at most');
                assert.match(await more.innerText(), /2/);
                await more.click();
                await more.waitFor({ state: 'detached' });
              } else {
                assert.equal(await more.count(), 0, 'nothing is folded on a wider screen');
              }
              assert.equal(await notices(page).count(), 4);
              const stack = await measure(page);
              await page.screenshot({ path: join(pictures(), `${look.name}-${factor}x-${locale}.png`) });
              assert(stack.bottom <= stack.viewport + 1, `the messages reach ${stack.bottom} px in a ${stack.viewport} px viewport`);
              assert.equal(stack.overflow, 'auto');
              assert.equal(stack.overscroll, 'contain');
              assert.deepEqual(stack.unreachable, [], 'a close button cannot be reached');
            } finally {
              await page.context().close();
            }
          });
        }
      }
    }
  });

  test('in a narrow column the icon sits above the words, no word breaks in the middle, a support code moves whole', async (t) => {
    for (const locale of LOCALES) {
      await t.test(locale, async () => {
        const page = await gallery.page({ ...PHONE, viewport: { width: 320, height: 640 } }, { locale });
        try {
          await visit(page, gallery.origin, { locale }, 'messages');
          await largeText(page);
          await everything(page);
          await region(page).locator('.keanu-messages-more').click();
          await region(page).locator('.keanu-notice[data-tone=success]').waitFor();
          const layout = await page.evaluate(() =>
            [...document.querySelectorAll('aside.keanu-messages .keanu-notice')].map((notice) => {
              const icon = notice.querySelector('.keanu-notice-icon').getBoundingClientRect();
              const words = notice.querySelector('.keanu-notice-message').getBoundingClientRect();
              return { tone: notice.dataset.tone, iconBottom: Math.round(icon.bottom), wordsTop: Math.round(words.top) };
            }),
          );
          for (const notice of layout) {
            assert(notice.iconBottom <= notice.wordsTop + 1, `the ${notice.tone} icon is beside its words: ${JSON.stringify(notice)}`);
          }
          const broken = await page.evaluate(brokenWords, 'aside.keanu-messages .keanu-notice-message');
          assert.deepEqual(broken, [], 'words broken in the middle');
          const codes = await page.evaluate(splitCodes);
          assert.deepEqual(codes, [], 'a support code split across lines');
          await page.screenshot({ path: join(pictures(), `narrow-320-2x-${locale}.png`) });
          // Beside its words where the column has room.
          const wide = await gallery.page({ ...PHONE, viewport: { width: 390, height: 664 } }, { locale });
          try {
            await visit(wide, gallery.origin, { locale }, 'messages');
            await wide.locator('[data-gallery-message=error]').click();
            await region(wide).locator('.keanu-notice[data-tone=error]').waitFor();
            const beside = await wide.evaluate(() => {
              const notice = document.querySelector('aside.keanu-messages .keanu-notice');
              const icon = notice.querySelector('.keanu-notice-icon').getBoundingClientRect();
              const words = notice.querySelector('.keanu-notice-message').getBoundingClientRect();
              return { iconRight: icon.right, iconTop: icon.top, wordsLeft: words.left, wordsBottom: words.bottom };
            });
            assert(
              beside.iconRight <= beside.wordsLeft + 1,
              `at 390 px with the text at its size the icon leads the words: ${JSON.stringify(beside)}`,
            );
          } finally {
            await wide.context().close();
          }
          // The support codes of the copy screen: each one on a line of its own when it does not fit beside its label.
          await visit(page, gallery.origin, { locale }, 'copy');
          await largeText(page);
          assert.deepEqual(await page.evaluate(splitCodes), [], 'a support code split across lines');
          await page.screenshot({ path: join(pictures(), `codes-320-2x-${locale}.png`), fullPage: true });
        } finally {
          await page.context().close();
        }
      });
    }
  });

  test('closing a message from the keyboard sends the focus to the next one, then back where it was', async () => {
    const page = await gallery.page('desktop', { locale: 'en' });
    try {
      await visit(page, gallery.origin, { locale: 'en' }, 'messages');
      const all = page.locator('[data-gallery-message=all]');
      await all.focus();
      await page.keyboard.press('Enter');
      await region(page).locator('.keanu-notice[data-tone=success]').waitFor();
      // From the button that showed them to the first close button.
      await region(page).locator('.keanu-notice-close').first().focus();
      const focused = () =>
        page.evaluate(() => {
          const element = document.activeElement;
          return {
            tag: element?.tagName,
            close: !!element?.matches('.keanu-notice-close'),
            tone: element?.closest('.keanu-notice')?.getAttribute('data-tone') ?? null,
            trigger: element?.getAttribute('data-gallery-message') ?? null,
          };
        });
      const steps = [];
      for (let i = 0; i < 3; i++) {
        await page.keyboard.press('Enter');
        await page.waitForFunction((count) => document.querySelectorAll('aside.keanu-messages .keanu-notice').length === count, 3 - i);
        await page.waitForFunction(() => document.activeElement !== document.body);
        steps.push(await focused());
      }
      // Warning, then error, then outcome closed: the focus went to the error, the outcome, then the question before it.
      assert.deepEqual(
        steps.map(({ close, tone }) => [close, tone]),
        [
          [true, 'error'],
          [true, 'success'],
          [false, 'info'],
        ],
      );
      // The question answered "later": back to the button that showed the messages.
      await page.keyboard.press('Tab');
      await page.keyboard.press('Enter');
      await region(page).waitFor({ state: 'detached' });
      assert.deepEqual(await focused(), { tag: 'BUTTON', close: false, tone: null, trigger: 'all' });
    } finally {
      await page.context().close();
    }
  });

  test('a message leaves with a short movement, and at once with reduced motion', async () => {
    const leave = (page) =>
      page.evaluate(
        () =>
          new Promise((resolve) => {
            const notice = document.querySelector('aside.keanu-messages .keanu-notice');
            const started = Date.now();
            notice.querySelector('.keanu-notice-close').click();
            const seen = [];
            const frame = () => {
              const aside = document.querySelector('aside.keanu-messages');
              // A movement that takes time: with reduced motion the base styles cut every animation to 0.01 ms.
              const moving = [notice, aside].some(
                (element) =>
                  element?.isConnected &&
                  element.getAnimations().some((a) => a.playState === 'running' && a.effect.getComputedTiming().duration > 1),
              );
              seen.push({ connected: notice.isConnected, moving });
              if (!notice.isConnected) resolve({ gone: Math.round(Date.now() - started), moved: seen.some((frame) => frame.moving) });
              else if (Date.now() - started > 2000) resolve({ gone: null, moved: seen.some((frame) => frame.moving) });
              else requestAnimationFrame(frame);
            };
            requestAnimationFrame(frame);
          }),
      );
    // With motion: the gallery's pages reduce it; this one does not.
    const context = await gallery.browser.newContext({ ...DESKTOP, locale: 'en-GB', reducedMotion: 'no-preference' });
    try {
      const page = await context.newPage();
      await page.goto(`${gallery.origin}/en/messages`);
      await settle(page);
      await page.locator('[data-gallery-message=success]').click();
      await notices(page).first().waitFor();
      // Let it arrive before it leaves.
      await page.waitForFunction(() => document.getAnimations().every((animation) => animation.playState !== 'running'));
      const moving = await leave(page);
      assert(moving.moved, 'the message vanished without moving');
      assert(moving.gone !== null && moving.gone >= 80 && moving.gone <= 600, `the message left in ${moving.gone} ms`);
    } finally {
      await context.close();
    }
    const page = await gallery.page('desktop', { locale: 'en' });
    try {
      await visit(page, gallery.origin, { locale: 'en' }, 'messages');
      await page.locator('[data-gallery-message=success]').click();
      await notices(page).first().waitFor();
      const still = await leave(page);
      assert(!still.moved, 'the message moved with reduced motion');
      assert(still.gone !== null && still.gone <= 100, `with reduced motion the message left in ${still.gone} ms`);
    } finally {
      await page.context().close();
    }
  });

  /** The live regions of the page, in Chromium's accessibility tree: each with its role, its politeness and its text. */
  async function liveRegions(page) {
    const cdp = await page.context().newCDPSession(page);
    try {
      await cdp.send('Accessibility.enable');
      const { nodes } = await cdp.send('Accessibility.getFullAXTree');
      const byId = new Map(nodes.map((node) => [node.nodeId, node]));
      const property = (node, name) => node.properties?.find((item) => item.name === name)?.value?.value;
      const text = (node) =>
        node.role?.value === 'StaticText'
          ? (node.name?.value ?? '')
          : (node.childIds ?? []).map((id) => (byId.has(id) ? text(byId.get(id)) : '')).join('');
      return nodes
        .filter((node) => !node.ignored && property(node, 'live') && property(node, 'live') !== 'off')
        .filter((node) => {
          // The root of a live region: its parent is not live.
          const parent = byId.get(node.parentId);
          return !parent || !property(parent, 'live') || property(parent, 'live') === 'off';
        })
        .map((node) => ({
          id: node.backendDOMNodeId,
          role: node.role?.value,
          live: property(node, 'live'),
          text: text(node).replace(/\u200B/g, '').trim(),
        }));
    } finally {
      await cdp.detach();
    }
  }

  test('what floats, and a notice that appears in a page, is said by a live region that was there before it', async () => {
    const page = await gallery.page('desktop', { locale: 'en' });
    try {
      await visit(page, gallery.origin, { locale: 'en' }, 'messages');
      const before = await liveRegions(page);
      const existed = (region) => before.some((old) => old.id === region.id);
      assert(before.some((region) => region.role === 'alert' && region.live === 'assertive' && region.text === ''), 'no assertive region waits empty');
      assert(before.some((region) => region.role === 'status' && region.live === 'polite'), 'no polite region waits');

      await page.locator('[data-gallery-message=error]').click();
      await notices(page).first().waitFor();
      await page.waitForFunction(() => document.querySelector('.keanu-messages-host > [role=alert]')?.textContent.includes('The service does not answer.'));
      const error = await liveRegions(page);
      const saying = error.find((region) => region.text.includes('The service does not answer.'));
      assert(saying, `nothing live says the error: ${JSON.stringify(error)}`);
      assert.equal(saying.role, 'alert');
      assert(existed(saying), 'the error is said by a region inserted with it');
      for (const region of error) if (region.text) assert(existed(region), `a region inserted with its text: ${JSON.stringify(region)}`);

      await page.locator('[data-gallery-message=warning]').click();
      await region(page).locator('.keanu-notice[data-tone=warning]').waitFor();
      await page.waitForFunction(() => document.querySelector('.keanu-messages-host > [role=status]')?.textContent.includes('The service is busy.'));
      const warning = await liveRegions(page);
      const polite = warning.find((region) => region.text.includes('The service is busy.'));
      assert(polite && polite.live === 'polite' && existed(polite), `the warning is not said by a polite region that was there: ${JSON.stringify(warning)}`);
      for (const region of warning) if (region.text) assert(existed(region), `a region inserted with its text: ${JSON.stringify(region)}`);

      // A notice that appears in a page: the playground's, closed and shown again.
      await visit(page, gallery.origin, { locale: 'en' }, 'playground', { component: 'notice', surface: 'toast' });
      const ready = await liveRegions(page);
      await page.locator('[data-gallery=preview] .keanu-notice-close').click();
      await page.locator('[data-gallery=preview] button.keanu-button').click();
      const notice = page.locator('[data-gallery=preview] .keanu-notice .keanu-notice-message');
      await notice.waitFor();
      const words = (await notice.innerText()).trim();
      await page.waitForFunction((said) => document.querySelector('.keanu-messages-host > [role=status]')?.textContent.includes(said), words);
      const shown = await liveRegions(page);
      const saying2 = shown.find((region) => region.text.includes(words));
      assert(saying2 && ready.some((old) => old.id === saying2.id), `the notice is not said by a region that was there: ${JSON.stringify(shown)}`);
      assert.equal(await notice.getAttribute('role'), null, 'the notice is a live region of its own too, and would be said twice');
    } finally {
      await page.context().close();
    }
  });
}
