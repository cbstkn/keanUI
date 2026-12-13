/**
 * The layout guards (page length, first viewport, desktop shell, row alignment,
 * and the 320 px reflow of the accessibility guard), on the components:
 *
 * - at 320 px, with the text at its size, at twice its size element by element and
 *   with the root text at twice its size (a browser's or a phone's text setting), no
 *   screen and no state scrolls sideways, and no page header squeezes its title under
 *   8em beside its actions;
 * - on a phone (390 by 664 px) each screen stays within its budget of phone screens,
 *   and each component within its own: a page header is one line (two where its
 *   actions would squeeze its title), a pager two rows;
 * - what a screen marks for the first viewport is whole and uncovered on arrival;
 * - from 600 by 480 px up the frame fills the viewport and only the screen scrolls,
 *   and dialogs and sheets take their place: centred, at the right edge, at the bottom;
 * - what repeats in rows (a status, an icon, the arrows of a pager, a flag) keeps one column;
 *   this and the place of the bottom sheets hold with the root text at twice its size too.
 */
import assert from 'node:assert/strict';
import { after, before, test } from 'node:test';

import { BRANDS, LOCALES, PHONE, PHONE_SCREEN, runs, startGallery, TEXT_SIZES, visit } from '../gallery.mjs';

/** Registers the layout guard of a gallery (`defineGallery`) with the test runner. */
export function layout(config) {
  let gallery;
  before(async () => {
    gallery = await startGallery(config);
  });
  after(async () => gallery?.close());

  /** A phone page, 390 by 664 px: an iPhone 13 less the bars of its browser. */
  const phonePage = (locale = 'en') => gallery.page({ ...PHONE, viewport: PHONE_SCREEN }, { locale });

  test('at 320 px no screen and no state scrolls sideways and no title is squeezed, with the text at its size, at twice it and with the root at twice its own', async (t) => {
    for (const locale of LOCALES) {
      for (const brand of BRANDS) {
        await t.test(`${brand}, ${locale}`, async () => {
          const page = await gallery.page({ ...PHONE, viewport: { width: 320, height: 700 } }, { locale });
          const failures = [];
          const measure = async (where) => {
            for (const size of TEXT_SIZES) {
              const result = await page.evaluate(size.measure);
              // A title beside its actions keeps 8em of its line, or the whole line: never a column of syllables.
              if (result.overflow > 0 || result.narrowHeadings.length > 0) failures.push({ where, text: size.name, ...result });
            }
          };
          try {
            for (const screen of config.screens) {
              await visit(page, gallery.origin, { locale, brand }, screen.slug);
              await measure(screen.name);
              for (const state of screen.states) {
                if (!runs(state, { device: 'phone', brand })) continue;
                await state.enter(page);
                await measure(`${screen.name}-${state.name}`);
                await state.leave(page);
              }
            }
          } finally {
            await page.context().close();
          }
          assert.deepEqual(failures, []);
        });
      }
    }
  });

  /**
   * Budgets in phone screens of 664 px, held near the present length so that a screen cannot quietly grow. Three is
   * the ceiling; the states of a list go past it because the gallery shows four states of one list one under the
   * other, where a product shows one at a time. A screen at 1 must fit the phone without scrolling at all.
   */
  const BUDGETS = {
    // One row more for each screen the Angular gallery lists since: the agent interface (2.56 in
    // Italian), then the home panel (2.79 in Italian).
    overview: 3,
    // Two sidebars (open, and folded: the whole width on a phone) under the fold, the row and the terms: 2.61.
    layout: 2.75,
    // The command palette's section under the dialogs and sheets: 1.43 at most.
    sheets: 1.5,
    messages: 1.25,
    notices: 2.5,
    // The choices of a form (checkboxes, radios and switches in every state), three segmented controls and a table
    // (with its loading and failed states) under the states of the list.
    lists: 7.5,
    pager: 2,
    // The tones, the rows of a list and five KPI tiles one above the other: 2.42 in Italian.
    status: 2.75,
    formats: 1.25,
    language: 1,
    copy: 1.25,
    icons: 1.5,
    playground: 2,
    // The agent interface of the Angular gallery (@keanui/agent-ui): a header, the other recordings folded, one conversation.
    'agent-ui': 2,
    'home-ui': 3,
  };

  test('on a phone every screen stays within its budget of phone screens', async (t) => {
    const table = [];
    for (const locale of LOCALES) {
      for (const brand of BRANDS) {
        await t.test(`${brand}, ${locale}`, async () => {
          const page = await phonePage(locale);
          try {
            for (const screen of config.screens) {
              await visit(page, gallery.origin, { locale, brand }, screen.slug);
              const height = await page.evaluate(() => document.documentElement.scrollHeight);
              const screens = height / PHONE_SCREEN.height;
              const budget = BUDGETS[screen.name];
              table.push({ look: `${brand}-${locale}`, screen: screen.name, screens: screens.toFixed(2), budget });
              if (budget === 1) assert.equal(height, PHONE_SCREEN.height, `${screen.name} should fit the phone, but is ${height} px`);
              assert(screens <= budget, `${screen.name} is ${screens.toFixed(2)} phone screens (${height} px), budget ${budget}`);
            }
          } finally {
            await page.context().close();
          }
        });
      }
    }
    console.table(table.filter((row) => row.look === 'default-it'));
  });

  test('on a phone each component keeps its size: one line for a header, two rows for a pager', async (t) => {
    for (const locale of LOCALES) {
      await t.test(locale, async () => {
        const page = await phonePage(locale);
        const box = (locator) => locator.evaluate((element) => {
          const r = element.getBoundingClientRect();
          return { top: r.top, bottom: r.bottom, height: Math.round(r.height), centre: r.top + r.height / 2 };
        });
        try {
          // The page header: the title and the actions side by side where the title keeps 8em beside them, its context
          // and description left to a screen reader. Two worded actions (layout) leave a title less: they go to the
          // line under it, and the header is those two lines.
          for (const slug of ['layout', 'sheets', 'messages', 'icons', 'lists']) {
            await visit(page, gallery.origin, { locale }, slug);
            const header = await box(page.locator('main .keanu-page-header > header'));
            const title = await box(page.locator('main .keanu-page-header h1'));
            const actions = await box(page.locator('main .keanu-page-header .keanu-page-header-actions'));
            const [heading] = await page.evaluate(() => window.galleryChecks.headings());
            assert(!heading.narrow, `${slug}: the title is ${heading.width} px wide on a phone, ${heading.ems}em`);
            const none = (await page.locator('main .keanu-page-header .keanu-page-header-actions > *').count()) === 0;
            const beside = none || Math.abs(actions.centre - title.centre) <= 4;
            if (beside) {
              const line = Math.max(title.height, actions.height, 44);
              assert(header.height <= line + 1, `${slug}: the page header is ${header.height} px tall on a phone, its line ${line}`);
              for (const action of await page.locator('main .keanu-page-header .keanu-page-header-actions > *').all()) {
                const centre = (await box(action)).centre;
                assert(Math.abs(centre - title.centre) <= 4, `${slug}: an action of the page header is not on the title's line`);
              }
            } else {
              assert(actions.top >= title.bottom - 1, `${slug}: the actions are neither beside the title nor under it`);
              assert(header.height <= Math.max(title.height, 44) + actions.height + 8 + 1, `${slug}: the page header is ${header.height} px tall on a phone, more than two lines`);
            }
          }
          // The pager: the range and the size, then the page controls; two rows of targets.
          await visit(page, gallery.origin, { locale }, 'pager');
          for (const pager of await page.locator('[data-gallery=pagers] .keanu-pager nav').all()) {
            const height = (await box(pager)).height;
            assert(height <= 96, `a pager is ${height} px tall on a phone, two rows are at most 96`);
          }
          // An empty list leaves room for what is around it; a status is one line.
          await visit(page, gallery.origin, { locale }, 'lists');
          for (const empty of await page.locator('[data-gallery=empty] .keanu-empty-state').all()) {
            const height = (await box(empty)).height;
            assert(height <= PHONE_SCREEN.height / 2, `an empty state is ${height} px tall, more than half a phone screen`);
          }
          for (const chip of await page.locator('.keanu-status-chip').all()) {
            const height = (await box(chip)).height;
            assert(height <= 29, `a status chip is ${height} px tall: it wrapped`);
          }
          // A floating outcome with a short sentence is one row.
          await visit(page, gallery.origin, { locale }, 'messages');
          await page.locator('[data-gallery-message=success]').click();
          const toast = await box(page.locator('aside.keanu-messages .keanu-notice'));
          assert(toast.height <= 56, `a one-line outcome floats ${toast.height} px tall, one row is at most 56`);
        } finally {
          await page.context().close();
        }
      });
    }
  });

  test('what each screen marks for the first viewport is whole and uncovered on a phone, in both languages', async (t) => {
    const table = [];
    for (const locale of LOCALES) {
      for (const brand of BRANDS) {
        await t.test(`${brand}, ${locale}`, async () => {
          const page = await phonePage(locale);
          try {
            for (const screen of config.screens) {
              await visit(page, gallery.origin, { locale, brand }, screen.slug);
              const seen = await page.evaluate(() => window.galleryChecks.firstView());
              table.push({ look: `${brand}-${locale}`, screen: screen.name, marked: seen.length, inView: seen.filter((item) => item.inView).length });
              assert(seen.some((item) => item.kind === 'status'), `${screen.name} marks nothing for the first viewport`);
              assert.deepEqual(seen.filter((item) => !item.inView), [], `${screen.name}: marked for the first viewport, not in it`);
            }
          } finally {
            await page.context().close();
          }
        });
      }
    }
    console.table(table.filter((row) => row.look === 'default-it'));
  });

  /** Where the frame's parts are, and who scrolls. */
  const frame = () => {
    const root = document.documentElement;
    const main = document.querySelector('main');
    const box = (element) => {
      const r = element.getBoundingClientRect();
      return { top: Math.round(r.top), bottom: Math.round(r.bottom) };
    };
    return {
      viewport: innerHeight,
      document: { scrollHeight: root.scrollHeight, clientHeight: root.clientHeight, scrollWidth: root.scrollWidth, clientWidth: root.clientWidth },
      top: box(document.querySelector('.gallery-shell > header')),
      screens: box(document.querySelector('.gallery-screens')),
      main: { ...box(main), overflowY: getComputedStyle(main).overflowY, scrollWidth: main.scrollWidth, clientWidth: main.clientWidth },
      end: box(main.lastElementChild.lastElementChild ?? main.lastElementChild),
    };
  };

  test('from 600 by 480 px up the frame fills the viewport and only the screen scrolls', async (t) => {
    for (const size of [
      { width: 1280, height: 800 },
      { width: 1440, height: 900 },
      { width: 600, height: 480 },
    ]) {
      await t.test(`${size.width}×${size.height}`, async () => {
        const page = await gallery.page({ viewport: size });
        try {
          for (const screen of config.screens) {
            await visit(page, gallery.origin, { locale: 'it' }, screen.slug);
            const where = `${screen.name || 'overview'} at ${size.width}×${size.height}`;
            const top = await page.evaluate(frame);
            assert.equal(top.document.scrollHeight, top.document.clientHeight, `${where}: the document scrolls`);
            assert.equal(top.document.scrollWidth, top.document.clientWidth, `${where}: the document scrolls sideways`);
            assert.equal(top.top.top, 0, `${where}: the top bar is not at the top`);
            assert.equal(top.main.top, top.screens.bottom, `${where}: the screen does not start under the navigation`);
            assert.equal(top.main.bottom, top.viewport, `${where}: the screen does not reach the bottom of the viewport`);
            assert.match(top.main.overflowY, /^(auto|scroll)$/, `${where}: the screen is not the scroll region`);
            assert(top.main.scrollWidth <= top.main.clientWidth, `${where}: the screen scrolls sideways`);
            await page.evaluate(() => document.querySelector('main').scrollTo({ top: 1e6, behavior: 'instant' }));
            const end = await page.evaluate(frame);
            assert.deepEqual([end.top, end.screens], [top.top, top.screens], `${where}: the frame moved with the screen`);
            assert(end.end.bottom <= end.viewport, `${where}: the end of the screen is out of reach`);
          }
        } finally {
          await page.context().close();
        }
      });
    }
    await t.test('a phone, and a short window, scroll the document instead', async () => {
      for (const viewport of [PHONE_SCREEN, { width: 900, height: 420 }]) {
        const page = await gallery.page({ ...(viewport.width < 600 ? PHONE : {}), viewport });
        try {
          await visit(page, gallery.origin, { locale: 'it' }, 'lists');
          const state = await page.evaluate(frame);
          assert(state.document.scrollHeight > state.document.clientHeight, `${viewport.width}×${viewport.height}: the document does not scroll`);
          assert.equal(state.main.overflowY, 'visible', `${viewport.width}×${viewport.height}: the screen scrolls inside`);
        } finally {
          await page.context().close();
        }
      }
    });
  });

  /** The pane of the open dialog and the bar of its actions. */
  const pane = () => {
    const r = (element) => element.getBoundingClientRect().toJSON();
    const container = document.querySelector('.keanu-sheet-container');
    return {
      viewport: { width: document.documentElement.clientWidth, height: innerHeight },
      pane: r(container),
      actions: r(container.querySelector('.keanu-dialog-actions')),
    };
  };

  test('dialogs and sheets take their place: centred, at the right edge, at the bottom of a phone', async (t) => {
    const near = (a, b) => Math.abs(a - b) <= 1;
    await t.test('desktop', async () => {
      const page = await gallery.page({ viewport: { width: 1440, height: 900 } });
      try {
        await visit(page, gallery.origin, { locale: 'en' }, 'sheets');
        for (const kind of ['dialog', 'confirmation', 'destructive']) {
          const state = config.screens.find((screen) => screen.name === 'sheets').states.find((item) => item.name === kind);
          await state.enter(page);
          const { viewport, pane: box } = await page.evaluate(pane);
          assert(near(box.width, 520), `${kind}: ${box.width} px wide, not 520`);
          assert(near(box.left, viewport.width - box.right), `${kind}: not centred`);
          await state.leave(page);
        }
        const side = config.screens.find((screen) => screen.name === 'sheets').states.find((item) => item.name === 'side-sheet');
        await side.enter(page);
        const { viewport, pane: box, actions } = await page.evaluate(pane);
        assert(near(box.width, 480) && near(box.right, viewport.width), `the side sheet is not 480 px at the right edge: ${JSON.stringify(box)}`);
        assert(near(box.top, 0) && near(box.bottom, viewport.height), 'the side sheet does not take the full height');
        assert(near(actions.bottom, viewport.height), 'the actions of the side sheet are not at its bottom');
        // The fields keep their natural size: the free height of a tall sheet stays below them, not inside them.
        const fields = await page.evaluate(() =>
          [...document.querySelectorAll('.keanu-dialog-content :is(input, select)')].map((control) => {
            const label = control.closest('label')?.querySelector('span')?.getBoundingClientRect();
            const box = control.getBoundingClientRect();
            return { height: box.height, gap: label ? box.top - label.bottom : 0 };
          }),
        );
        assert(fields.length > 0, 'the side sheet shows no field');
        for (const field of fields) {
          assert(field.height <= 64, `a field of the side sheet is ${field.height} px tall`);
          assert(field.gap <= 16, `a field of the side sheet is ${field.gap} px below its label`);
        }
        await side.leave(page);
      } finally {
        await page.context().close();
      }
    });
    for (const [locale, rootText] of [['it', 1], ['en', 1], ['it', 2]]) {
      await t.test(`phone, ${locale}${rootText === 1 ? '' : ', the root text at twice its size'}`, async () => {
        const page = await gallery.page({ ...PHONE, viewport: PHONE_SCREEN }, { locale, rootText });
        try {
          await visit(page, gallery.origin, { locale }, 'sheets');
          for (const state of config.screens.find((screen) => screen.name === 'sheets').states) {
            await state.enter(page);
            const { viewport, pane: box, actions } = await page.evaluate(pane);
            assert(near(box.left, 0) && near(box.width, viewport.width), `${state.name}: the bottom sheet is not the full width`);
            assert(near(box.bottom, viewport.height), `${state.name}: the bottom sheet is not at the bottom`);
            assert(box.height <= viewport.height * 0.9 + 1, `${state.name}: the bottom sheet is ${box.height} px, more than 90 % of the screen`);
            assert(actions.top >= box.top && actions.bottom <= viewport.height + 1, `${state.name}: the actions are out of view`);
            await state.leave(page);
          }
        } finally {
          await page.context().close();
        }
      });
    }
  });

  /** The left (or right) edges of a part in every row; one value when they line up. */
  const column = (rows, part, edge) =>
    rows.evaluateAll(
      (all, [selector, side]) =>
        [...new Set(all.map((row) => row.querySelector(selector)).filter(Boolean).map((element) => Math.round(element.getBoundingClientRect()[side])))],
      [part, edge],
    );

  test('what repeats in rows keeps one column, whatever the length of the words beside it, with the root text at its size and at twice it', async (t) => {
    for (const [device, viewport, rootText] of [
      ['phone', PHONE_SCREEN, 1],
      ['desktop', { width: 1280, height: 800 }, 1],
      ['phone', PHONE_SCREEN, 2],
      ['desktop', { width: 1280, height: 800 }, 2],
    ]) {
      await t.test(`${device}${rootText === 1 ? '' : ', the root text at twice its size'}`, async () => {
        const page = await gallery.page(device === 'phone' ? { ...PHONE, viewport } : { viewport }, { locale: 'it', rootText });
        const look = { locale: 'it' };
        const one = async (rows, part, edge, what) => {
          const edges = await column(rows, part, edge);
          assert.equal(edges.length, 1, `${what} on a ${device}: ${edge} edges at ${edges.join(', ')}`);
        };
        try {
          // Status chips beside names of every length (the second is long).
          await visit(page, gallery.origin, look, 'status');
          await one(page.locator('[data-gallery=rows] > li'), '.keanu-status-chip', 'left', 'the statuses of a list');
          await visit(page, gallery.origin, look, 'lists');
          await one(page.locator('[data-gallery=rows] > li'), '.keanu-status-chip', 'left', 'the statuses of the projects');
          // Notices: the icon leads, the close button ends the row, whatever the message.
          await visit(page, gallery.origin, look, 'notices');
          for (const surface of ['inline', 'banner', 'toast']) {
            await one(page.locator(`[data-gallery=notices-${surface}] > .keanu-notice`), '.keanu-notice-icon', 'left', `the icons of the ${surface} notices`);
          }
          await one(page.locator('[data-gallery=notices-toast] > .keanu-notice'), '.keanu-notice-close', 'right', 'the close buttons of the floating notices');
          // The pager on the first, a middle and the last page: its arrows do not move with the range.
          await visit(page, gallery.origin, look, 'pager');
          const pagers = page.locator('[data-gallery=pagers] .keanu-pager');
          await one(pagers, '[data-pager=next]', 'right', 'the next arrows');
          await one(pagers, '[data-pager=previous]', 'left', 'the previous arrows');
          // The floating messages, one under the other.
          await visit(page, gallery.origin, look, 'messages');
          await page.locator('[data-gallery-message=all]').click();
          // A phone opens two of them: open the others too.
          if (device === 'phone') await page.locator('aside.keanu-messages .keanu-messages-more').click();
          await page.locator('aside.keanu-messages .keanu-notice[data-tone=success]').waitFor();
          const floating = page.locator('aside.keanu-messages .keanu-notice');
          await one(floating, '.keanu-notice-icon', 'left', 'the icons of the floating messages');
          await one(floating, '.keanu-notice-close', 'right', 'the close buttons of the floating messages');
          // The language menu: flags, then names, each in its column.
          await visit(page, gallery.origin, look, 'language');
          for (const which of ['compact', 'labelled']) {
            await page.locator(`[data-gallery=${which}] button`).click();
            const options = page.getByRole('menu').locator('a');
            await one(options, '.keanu-flag', 'left', `the flags of the ${which} language menu`);
            await one(options, '.keanu-language-name', 'left', `the names of the ${which} language menu`);
            await page.keyboard.press('Escape');
            await page.getByRole('menu').waitFor({ state: 'detached' });
          }
        } finally {
          await page.context().close();
        }
      });
    }
  });

  /** A state of the playground by its name. */
  const variant = (name) => config.screens.find((screen) => screen.name === 'playground').states.find((state) => state.name === name);

  test('the variants take their sizes: widths, layouts, densities and icon-only squares', async (t) => {
    const near = (a, b) => Math.abs(a - b) <= 1;
    const rect = (page, selector) => page.locator(selector).first().evaluate((element) => element.getBoundingClientRect().toJSON());
    await t.test('desktop', async () => {
      const page = await gallery.page({ viewport: { width: 1440, height: 900 } });
      try {
        await visit(page, gallery.origin, { locale: 'it' }, 'playground');
        // Dialogs 400, 520 and 720 px in the centre; side sheets 360, 480 and 720 px at the right edge, the full height.
        for (const [name, width] of [['dialog-narrow-compact', 400], ['dialog-regular-standard', 520], ['dialog-wide-comfortable', 720]]) {
          await variant(name).enter(page);
          const { viewport, pane: box } = await page.evaluate(pane);
          assert(near(box.width, width), `${name}: ${box.width} px wide, not ${width}`);
          assert(near(box.left, viewport.width - box.right), `${name}: not centred`);
        }
        for (const [name, width] of [['side-sheet-narrow-comfortable', 360], ['side-sheet-regular-standard', 480], ['side-sheet-wide-compact', 720]]) {
          await variant(name).enter(page);
          const { viewport, pane: box, actions } = await page.evaluate(pane);
          assert(near(box.width, width) && near(box.right, viewport.width), `${name}: not ${width} px at the right edge`);
          assert(near(box.top, 0) && near(box.bottom, viewport.height), `${name}: not the full height`);
          assert(near(actions.bottom, viewport.height), `${name}: the actions are not at its bottom`);
          const fields = await page.evaluate(() => [...document.querySelectorAll('.keanu-dialog-content :is(input, select, textarea)')].map((field) => field.getBoundingClientRect().height));
          assert(fields.length > 0 && fields.every((height) => height <= 120), `${name}: a field grew with the sheet: ${fields.join(', ')}`);
          assert(fields.filter((height, index) => index < fields.length - 1).every((height) => height <= 64), `${name}: a one-line field is taller than 64 px`);
        }
        // The column of the floating messages: 22, 34 and 48 rem.
        for (const [name, width] of [['messages-narrow-compact', 352], ['messages-regular-standard', 544], ['messages-wide-comfortable', 768]]) {
          await variant(name).enter(page);
          const box = await rect(page, 'aside.keanu-messages');
          assert(near(box.width, width), `${name}: the messages are ${box.width} px wide, not ${width}`);
        }
        // A page header: the actions beside the title, or under it.
        await variant('header-inline-none-comfortable-details').enter(page);
        let title = await rect(page, '[data-gallery=preview] .keanu-page-header h1');
        let actions = await rect(page, '[data-gallery=preview] .keanu-page-header .keanu-page-header-actions');
        assert(actions.top < title.bottom && actions.left >= title.right - 1, 'inline: the actions are not beside the title');
        await variant('header-stacked-only-compact').enter(page);
        title = await rect(page, '[data-gallery=preview] .keanu-page-header h1');
        actions = await rect(page, '[data-gallery=preview] .keanu-page-header .keanu-page-header-actions');
        assert(actions.top >= title.bottom, 'stacked: the actions are not under the title');
        // An icon alone is a 44 px square, in every density.
        for (const name of ['button-only-comfortable', 'header-stacked-only-compact']) {
          await variant(name).enter(page);
          const squares = await page.locator('[data-gallery=preview] .keanu-button-icon-only').evaluateAll((all) => all.map((element) => element.getBoundingClientRect().toJSON()));
          assert(squares.length > 0, `${name}: no icon-only button`);
          for (const square of squares) assert(near(square.width, 44) && near(square.height, 44), `${name}: an icon-only button is ${square.width} by ${square.height} px`);
        }
        // A density changes the room a component takes: compact, the brand's, comfortable.
        const heights = [];
        for (const density of ['compact', 'standard', 'comfortable']) {
          await page.goto(page.url().replace(/\?.*$/, `?component=empty-state&density=${density}`));
          await page.locator('[data-gallery=preview] .keanu-empty-state').waitFor();
          heights.push((await rect(page, '[data-gallery=preview] .keanu-empty-state')).height);
        }
        assert(heights[0] < heights[1] && heights[1] < heights[2], `the empty state is ${heights.join(', ')} px tall from compact to comfortable`);
      } finally {
        await page.context().close();
      }
    });
    await t.test('phone', async () => {
      const page = await phonePage('it');
      try {
        await visit(page, gallery.origin, { locale: 'it' }, 'playground');
        // A minimal pager is one row: the range and the two buttons.
        for (const name of ['pager-minimal-none-compact', 'pager-minimal-only-standard']) {
          await variant(name).enter(page);
          const nav = await rect(page, '[data-gallery=preview] .keanu-pager nav');
          assert(nav.height <= 52, `${name}: the minimal pager is ${nav.height} px tall, one row is at most 52`);
        }
        // Every width is a bottom sheet on a phone, and the messages keep the margins of the window.
        for (const name of ['dialog-wide-comfortable', 'side-sheet-narrow-comfortable']) {
          await variant(name).enter(page);
          const { viewport, pane: box } = await page.evaluate(pane);
          assert(near(box.left, 0) && near(box.width, viewport.width) && near(box.bottom, viewport.height), `${name}: not a bottom sheet`);
        }
        await variant('messages-wide-comfortable').enter(page);
        const column = await rect(page, 'aside.keanu-messages');
        assert(column.left >= 11 && column.right <= PHONE_SCREEN.width - 11, `the wide messages leave the window: ${JSON.stringify(column)}`);
        // The controls: a bottom sheet within 90 % of the phone, its fields at their natural height.
        await variant('controls').enter(page);
        const { viewport, pane: box } = await page.evaluate(pane);
        assert(near(box.bottom, viewport.height) && box.height <= viewport.height * 0.9 + 1, `the controls are not a bottom sheet: ${JSON.stringify(box)}`);
        const fields = await page.evaluate(() => [...document.querySelectorAll('.keanu-dialog-content select')].map((field) => field.getBoundingClientRect().height));
        assert(fields.length >= 4, `the controls show ${fields.length} lists`);
        assert(fields.every((height) => height <= 64), `a list of the controls is ${Math.max(...fields)} px tall`);
      } finally {
        await page.context().close();
      }
    });
  });

  test('every value of every variant is in a state of the playground', () => {
    const seen = new Map();
    for (const { query } of config.playground) {
      for (const [key, value] of Object.entries(query)) {
        const id = `${query.component}.${key}`;
        seen.set(id, new Set([...(seen.get(id) ?? []), value]));
      }
    }
    const expected = {
      'button.icons': ['none', 'leading', 'only'],
      'button.density': ['compact', 'standard', 'comfortable'],
      'page-header.layout': ['inline', 'stacked'],
      'page-header.icons': ['none', 'leading', 'only'],
      'page-header.density': ['compact', 'standard', 'comfortable'],
      'page-header.details': ['off', 'on'],
      'notice.surface': ['inline', 'banner', 'toast'],
      'notice.heading': ['on', 'off'],
      'notice.icons': ['none', 'leading'],
      'notice.density': ['compact', 'standard', 'comfortable'],
      'empty-state.icons': ['none', 'leading'],
      'empty-state.action': ['on', 'off'],
      'empty-state.density': ['compact', 'standard', 'comfortable'],
      'status-chip.icons': ['none', 'leading', 'only'],
      'status-chip.density': ['compact', 'standard', 'comfortable'],
      'pager.layout': ['full', 'minimal'],
      'pager.icons': ['none', 'leading', 'only'],
      'pager.density': ['compact', 'standard', 'comfortable'],
      'language-menu.icons': ['none', 'leading', 'only'],
      'language-menu.label': ['code', 'name'],
      'language-menu.flags': ['on', 'off'],
      'messages.width': ['narrow', 'regular', 'wide'],
      'messages.density': ['compact', 'standard', 'comfortable'],
      'dialog.width': ['narrow', 'regular', 'wide'],
      'dialog.density': ['compact', 'standard', 'comfortable'],
      'side-sheet.width': ['narrow', 'regular', 'wide'],
      'side-sheet.density': ['compact', 'standard', 'comfortable'],
    };
    for (const [id, values] of Object.entries(expected)) {
      assert.deepEqual([...(seen.get(id) ?? [])].sort(), [...values].sort(), id);
    }
    // The other brands are sampled: at least one state of each component runs in them.
    const sampled = new Set(config.playground.filter((state) => state.brands).map((state) => state.query.component));
    assert.deepEqual([...sampled].sort(), [...new Set(config.playground.map((state) => state.query.component))].sort());
  });
}
