/**
 * The keyboard part of the accessibility guard, on the components:
 *
 * - on every screen, in every brand and theme, on a phone and a desktop, Tab
 *   reaches every control, in turn, and each shows a focus ring: drawn, at least
 *   2 px, 3:1 against what it is drawn on, and whole (nothing clips it);
 * - the first stop is the way to skip to the content, and it shows;
 * - each dialog and sheet opens from the keyboard, focuses its first field (on a
 *   phone, the bottom sheet itself), holds the focus (Tab and Shift+Tab stay
 *   inside), closes with Escape and gives the focus back to its button;
 * - the language menu opens, moves with the arrows, closes with Escape and leads to
 *   the same screen in the other language;
 * - the floating messages are reached with Tab, undone with Enter, dismissed with
 *   Escape, and a question answered "later" with it;
 * - a pager turned from the keyboard sends the focus to the start of its list;
 * - every control that shows an icon and no words has a name, and the keyboard's
 *   focus shows it in a tooltip, whole inside the window;
 * - declared screen dialogs are checked in every registered state;
 * - on the playground, all of this holds for every value of every variant.
 */
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { after, before, test } from 'node:test';

import { AXE, BRANDS, DEVICES, pool, runs, startGallery, THEMES, visit } from '../gallery.mjs';

/** Registers the keyboard guard of a gallery (`defineGallery`) with the test runner. */
export function keyboard(config) {
  let gallery;
  before(async () => {
    gallery = await startGallery(config);
  });
  after(async () => gallery?.close());

  const LOOKS = Object.keys(DEVICES).flatMap((device) =>
    THEMES.flatMap((theme) => BRANDS.map((brand) => ({ name: `${device}-${theme}-${brand}`, device, theme, brand, locale: 'it' }))),
  );

  /** Presses Tab until `target` has the focus. */
  async function tabTo(page, target) {
    await target.waitFor();
    for (let i = 0; i < 200; i++) {
      if (await target.evaluate((element) => element === document.activeElement)) return;
      await page.keyboard.press('Tab');
    }
    throw new Error(`Not reached with Tab: ${target}`);
  }

  const ring = (page) =>
    page.evaluate(async () => {
      // The ring is drawn on the next frames: read it once it is there.
      await new Promise((resolve) => requestAnimationFrame(() => requestAnimationFrame(resolve)));
      return window.galleryChecks.focusRing();
    });

  /** What is wrong with the focused control if it shows only an icon: a name, and a tooltip that shows it. */
  async function iconFaults(page) {
    const found = await page.evaluate(() => window.galleryChecks.iconOnly());
    if (!found) return [];
    const faults = [];
    if (!found.name) faults.push(`${found.element}: an icon with no name`);
    if (!found.tooltip) faults.push(`${found.element}: no tooltip on the keyboard's focus`);
    else if (!found.inside) faults.push(`${found.element}: its tooltip "${found.tooltip}" is cut by the window`);
    return faults;
  }

  /** Tabs through the page (or the open dialog) once: every control reached, each with its ring and, for an icon, its tooltip. */
  async function tabThrough(page, where, failures) {
    const expected = await page.evaluate(() => window.galleryChecks.tabbable());
    const reached = [];
    let stops = 0;
    for (let i = 0; i < expected.length + 3; i++) {
      await page.keyboard.press('Tab');
      const found = await ring(page);
      if (found.element === null) break;
      if (reached.includes(found.element) && reached[0] === found.element) break;
      reached.push(found.element);
      stops += 1;
      const faults = [...ringFaults(found), ...(await iconFaults(page))];
      if (faults.length) failures.push({ where, element: found.element, faults });
    }
    const missed = expected.filter((element) => !reached.includes(element));
    if (missed.length) failures.push({ where, missed });
    return stops;
  }

  /** What is wrong with the ring of the focused element, or nothing. */
  function ringFaults(found) {
    const faults = [];
    if (!found.focusVisible) faults.push('not :focus-visible');
    if (!found.drawn) faults.push(`no ring (${found.width} px)`);
    if (found.contrast !== null && found.contrast < 3) faults.push(`ring ${found.colour} on ${found.background} is ${found.contrast}:1`);
    if (found.clippedBy) faults.push(`ring cut by ${found.clippedBy}`);
    return faults;
  }

  /**
   * @param {import('playwright').Page} page
   * @param {import('playwright').Locator} dialog
   * @param {string} where
   * @param {{ native?: boolean, afterStop?: () => Promise<void> }} options
   */
  async function tabInside(page, dialog, where, { native, afterStop }) {
    for (const key of ['Tab', 'Shift+Tab']) {
      for (let i = 0; i < 8; i++) {
        await page.keyboard.press(key);
        // A native modal can hand focus to browser chrome before the next document stop.
        if (native && await page.evaluate(() => document.activeElement === document.body)) {
          await page.keyboard.press(key);
        }
        assert(await dialog.evaluate((element) => element.contains(document.activeElement)),
          `${where}: the focus left on ${key}`);
        await afterStop?.();
      }
    }
  }

  test('Tab reaches every control of every screen in turn, each with a whole focus ring of 3:1', async () => {
    const failures = [];
    let stops = 0;
    await pool(LOOKS, 4, async (look) => {
      const page = await gallery.page(look.device, look);
      try {
        for (const screen of config.screens) {
          await visit(page, gallery.origin, look, screen.slug);
          await page.bringToFront();
          const where = `${look.name} ${screen.name}`;
          const expected = await page.evaluate(() => window.galleryChecks.tabbable());
          const reached = [];
          for (let i = 0; i < expected.length + 3; i++) {
            await page.keyboard.press('Tab');
            const found = await ring(page);
            if (found.element === null) break;
            if (i === 0) {
              const shown = await page.evaluate(() => document.activeElement.getBoundingClientRect().width > 1);
              if (!found.element.includes('skip') || !shown) failures.push({ where, first: found.element, shown });
            }
            if (reached.includes(found.element) && reached[0] === found.element) break;
            reached.push(found.element);
            stops += 1;
            const faults = [...ringFaults(found), ...(await iconFaults(page))];
            if (faults.length) failures.push({ where, element: found.element, faults });
          }
          const missed = expected.filter((element) => !reached.includes(element));
          if (missed.length) failures.push({ where, missed });
        }
      } catch (error) {
        failures.push({ look: look.name, error: String(error) });
      } finally {
        await page.context().close();
      }
    });
    console.log(`${stops} focus stops in ${LOOKS.length} looks, ${failures.length} failures.`);
    assert.deepEqual(failures, []);
  });

  test('on the playground, every variant is reached with Tab, ringed, and an icon alone named in a tooltip', async () => {
    const failures = [];
    let stops = 0;
    let states = 0;
    const playground = config.screens.find((screen) => screen.name === 'playground');
    await pool(LOOKS, 4, async (look) => {
      const page = await gallery.page(look.device, look);
      try {
        await visit(page, gallery.origin, look, 'playground');
        for (const state of playground.states) {
          if (!runs(state, look)) continue;
          await state.enter(page);
          await page.bringToFront();
          // A menu is left with Escape (its own guard moves through it); a dialog holds the focus where it put it;
          // anything else is tabbed from the top of the page.
          if (state.opens === 'menu') await page.keyboard.press('Escape');
          if (state.opens !== 'dialog' && state.opens !== 'controls') {
            // Tab goes on from where the last click or focus was: start it again from the top of the page, as on arrival.
            await page.evaluate(() => {
              const start = document.createElement('span');
              start.tabIndex = -1;
              document.body.prepend(start);
              start.focus();
              start.remove();
            });
          }
          stops += await tabThrough(page, `${look.name} playground-${state.name}`, failures);
          states += 1;
          await state.leave(page);
        }
      } catch (error) {
        failures.push({ look: look.name, error: String(error) });
      } finally {
        await page.context().close();
      }
    });
    console.log(`${states} states of the playground, ${stops} focus stops, ${failures.length} failures.`);
    assert(states > 0);
    assert.deepEqual(failures, []);
  });

  for (const screen of config.screens) {
    const dialogs = screen.states.filter((state) => state.dialog);
    if (!dialogs.length) continue;
    test(`declared dialogs on ${screen.slug} focus the expected control, contain Tab and handle Escape`, async () => {
      await pool(LOOKS, 4, async (look) => {
        const page = await gallery.page(look.device, look);
        try {
          await visit(page, gallery.origin, look, screen.slug);
          await page.bringToFront();
          for (const state of dialogs) {
            if (!runs(state, look)) continue;
            const where = `${look.name} ${screen.slug} ${state.name}`;
            const dialog = await state.enter(page);
            await page.bringToFront();
            assert(await dialog.locator(state.dialog.initialFocus).evaluate(
              (control) => control === document.activeElement,
            ), `${where}: unexpected initial focus`);
            const native = await dialog.evaluate((element) => element.matches('dialog:modal'));
            await tabInside(page, dialog, where, { native });
            await page.keyboard.press('Escape');
            if (state.dialog.escape === 'close') {
              await dialog.waitFor({ state: 'hidden' });
            } else {
              // Let the cancel event and the resulting render finish before testing visibility.
              await page.evaluate(() => new Promise((resolve) => requestAnimationFrame(() => requestAnimationFrame(resolve))));
              assert(await dialog.isVisible(), `${where}: Escape closed a busy dialog`);
            }
            await state.leave(page);
          }
        } finally {
          await page.context().close();
        }
      });
    });
  }

  test('the way to skip the frame takes the focus to the screen', async () => {
    const page = await gallery.page('desktop');
    try {
      await visit(page, gallery.origin, { locale: 'en' }, 'lists');
      await page.keyboard.press('Tab');
      await page.keyboard.press('Enter');
      assert.equal(await page.evaluate(() => document.activeElement?.id), 'main');
      assert.match(page.url(), /\/en\/lists$/, 'the link left the screen');
    } finally {
      await page.context().close();
    }
  });

  for (const device of ['desktop', 'phone']) {
    test(`on a ${device} each dialog and sheet holds the focus, closes with Escape and gives the focus back`, async () => {
      const page = await gallery.page(device, { locale: 'en' });
      try {
        await visit(page, gallery.origin, { locale: 'en' }, 'sheets');
        for (const kind of ['dialog', 'side-sheet', 'confirmation', 'destructive']) {
          const trigger = page.locator(`[data-gallery-open="${kind}"]`);
          await tabTo(page, trigger);
          await page.keyboard.press('Enter');
          const dialog = page.locator('[role=dialog], [role=alertdialog]');
          await dialog.waitFor();
          await page.waitForFunction(() => document.querySelector('[role=dialog], [role=alertdialog]')?.contains(document.activeElement));
          if (kind === 'confirmation' || kind === 'destructive') {
            assert.equal(await dialog.getAttribute('role'), 'alertdialog', `${kind}: not an alert dialog`);
            assert(await page.evaluate(() => document.activeElement.hasAttribute('data-keanu-cancel')), `${kind}: the cancel button has not the focus`);
          } else if (device === 'phone') {
            // A bottom sheet takes the focus itself, so no keyboard covers it before it is read.
            assert(await page.evaluate(() => document.activeElement.matches('[role=dialog]')), `${kind}: the sheet itself has not the focus`);
          } else {
            assert.equal(await page.evaluate(() => document.activeElement.tagName), 'INPUT', `${kind}: the first field has not the focus`);
          }
          const name = await dialog.evaluate((element) => document.getElementById(element.getAttribute('aria-labelledby'))?.textContent.trim());
          assert(name, `${kind}: the dialog is not named by its title`);
          await tabInside(page, dialog, kind, {
            afterStop: async () => {
              const faults = ringFaults(await ring(page));
              assert.deepEqual(faults, [], `${kind}: ${await page.evaluate(() => document.activeElement.outerHTML.slice(0, 80))}`);
            },
          });
          await page.keyboard.press('Escape');
          await dialog.waitFor({ state: 'detached' });
          assert(await trigger.evaluate((element) => element === document.activeElement), `${kind}: the focus did not come back`);
          // The result is drawn in the turn after the dialog leaves: wait for it (up to 2 s), then require it.
          await page
            .waitForFunction(() => document.querySelector('.gallery-result')?.textContent.trim(), undefined, { timeout: 2000 })
            .catch(() => undefined);
          assert.match(await page.locator('.gallery-result').innerText(), /no result/, `${kind}: Escape closed it with a result`);
        }
      } finally {
        await page.context().close();
      }
    });
  }

  test('the language menu opens, moves with the arrows, closes with Escape and leads to the other language', async () => {
    for (const [from, to] of [
      ['it', 'en'],
      ['en', 'it'],
    ]) {
      const page = await gallery.page('desktop', { locale: from });
      try {
        await visit(page, gallery.origin, { locale: from, brand: 'harbor' }, 'language');
        const trigger = page.locator('[data-gallery=labelled] button');
        await tabTo(page, trigger);
        await page.keyboard.press('Enter');
        const menu = page.getByRole('menu');
        await menu.waitFor();
        await page.waitForFunction(() => document.activeElement?.getAttribute('role') === 'menuitemradio');
        const first = await page.evaluate(() => document.activeElement.textContent.trim());
        await page.keyboard.press('ArrowDown');
        const second = await page.evaluate(() => document.activeElement.textContent.trim());
        assert.notEqual(first, second, 'ArrowDown did not move');
        assert.deepEqual(ringFaults(await ring(page)), []);
        await page.keyboard.press('Escape');
        await menu.waitFor({ state: 'detached' });
        assert(await trigger.evaluate((element) => element === document.activeElement), 'the focus did not come back to the button');
        // The other language, chosen from the keyboard: the same screen, the same brand.
        await page.keyboard.press('Enter');
        await menu.waitFor();
        const other = menu.locator(`a[hreflang=${to}]`);
        while (!(await other.evaluate((element) => element === document.activeElement))) await page.keyboard.press('ArrowDown');
        await page.keyboard.press('Enter');
        await page.waitForURL(`**/${to}/language?brand=harbor`);
        assert.equal(await page.evaluate(() => document.documentElement.lang), to);
      } finally {
        await page.context().close();
      }
    }
  });

  test('the floating messages are reached with Tab, undone with Enter, dismissed and answered with Escape', async () => {
    const page = await gallery.page('desktop', { locale: 'en' });
    try {
      await visit(page, gallery.origin, { locale: 'en' }, 'messages');
      const region = page.locator('aside.keanu-messages');
      // An outcome with a way to undo it.
      await tabTo(page, page.locator('[data-gallery-message=undo]'));
      await page.keyboard.press('Enter');
      const undo = region.locator('.keanu-notice-actions button');
      await tabTo(page, undo);
      assert.deepEqual(ringFaults(await ring(page)), []);
      await page.keyboard.press('Enter');
      await region.waitFor({ state: 'detached' });
      assert.match(await page.locator('.gallery-result').innerText(), /back/);
      // An outcome dismissed with Escape, the focus where it was.
      const save = page.locator('[data-gallery-message=success]');
      await tabTo(page, save);
      await page.keyboard.press('Enter');
      await region.waitFor();
      await page.keyboard.press('Escape');
      await region.waitFor({ state: 'detached' });
      assert(await save.evaluate((element) => element === document.activeElement), 'Escape moved the focus');
      // A failure, closed with its button.
      await tabTo(page, page.locator('[data-gallery-message=error]'));
      await page.keyboard.press('Enter');
      await tabTo(page, region.locator('.keanu-notice-close'));
      assert.deepEqual(ringFaults(await ring(page)), []);
      await page.keyboard.press('Enter');
      await region.waitFor({ state: 'detached' });
      // A question: Escape gives it its second answer.
      await tabTo(page, page.locator('[data-gallery-message=question]'));
      await page.keyboard.press('Enter');
      await region.waitFor();
      await page.keyboard.press('Escape');
      await region.waitFor({ state: 'detached' });
      assert.match(await page.locator('.gallery-result').innerText(), /later/);
    } finally {
      await page.context().close();
    }
  });

  test('a phone fold opens from the keyboard, and a pager turned from it sends the focus to the start of its list', async () => {
    const page = await gallery.page('phone', { locale: 'it' });
    try {
      await visit(page, gallery.origin, { locale: 'it' }, 'layout');
      const summary = page.locator('[data-gallery=fold] > summary');
      await tabTo(page, summary);
      await page.keyboard.press('Enter');
      await page.locator('[data-gallery=fold][open] select').waitFor();
      await tabTo(page, page.locator('[data-gallery=fold] select'));

      await visit(page, gallery.origin, { locale: 'it' }, 'pager');
      const pager = page.locator('[data-gallery=pagers] .keanu-pager').first();
      const before = await pager.locator('.keanu-pager-range').innerText();
      await tabTo(page, pager.locator('[data-pager=next]'));
      await page.keyboard.press('Enter');
      await page.waitForFunction(() => document.activeElement?.id === 'first-heading');
      // The focus can reach the heading in the same turn as the new page, before the range is drawn again: wait for
      // the range to change (up to 2 s), then require that it did.
      await page
        .waitForFunction(
          (previous) => document.querySelector('[data-gallery=pagers] .keanu-pager .keanu-pager-range')?.textContent.trim() !== previous,
          before.trim(),
          { timeout: 2000 },
        )
        .catch(() => undefined);
      assert.notEqual(await pager.locator('.keanu-pager-range').innerText(), before, 'the page did not turn');
      assert.deepEqual(ringFaults(await ring(page)).filter((fault) => !fault.startsWith('not :focus-visible')), []);
    } finally {
      await page.context().close();
    }
  });

  test('a segmented control is one Tab stop whose arrows move the choice, past a disabled option, with its ring on the segment', async () => {
    const page = await gallery.page('desktop', { locale: 'it' });
    try {
      await visit(page, gallery.origin, { locale: 'it' }, 'lists');
      const group = page.locator('[data-gallery=segmented] .keanu-segmented-control').first();
      const chosen = () => group.evaluate((element) => element.querySelector('input:checked')?.value ?? null);
      const focused = () => page.evaluate(() => (document.activeElement?.tagName === 'INPUT' ? document.activeElement.value : null));
      await tabTo(page, group.locator('input:checked'));
      assert.equal(await chosen(), 'week');
      assert.deepEqual(ringFaults(await ring(page)), []);
      const steps = [];
      for (const key of ['ArrowRight', 'ArrowRight', 'ArrowLeft']) {
        await page.keyboard.press(key);
        steps.push([await chosen(), await focused()]);
      }
      // Week, month, then past the disabled year back to day, and back again to month.
      assert.deepEqual(steps, [['month', 'month'], ['day', 'day'], ['month', 'month']]);
      await page.keyboard.press('Tab');
      assert.equal(await group.evaluate((element) => element.contains(document.activeElement)), false, 'Tab leaves the group at once');
    } finally {
      await page.context().close();
    }
  });

  test('a table sorts from the keyboard with aria-sort on its column, and selects rows and its page with Space', async () => {
    const page = await gallery.page('desktop', { locale: 'it' });
    try {
      await visit(page, gallery.origin, { locale: 'it' }, 'lists');
      const table = page.locator('[data-gallery=table] .keanu-table').first();
      const sorts = table.locator('thead .keanu-table-sort');
      const firstCells = () => table.locator('tbody tr').evaluateAll((rows) => rows.map((row) => row.querySelectorAll('td')[1]?.textContent.trim()));
      const before = await firstCells();
      await tabTo(page, sorts.first());
      assert.deepEqual(ringFaults(await ring(page)), []);
      await page.keyboard.press('Enter');
      await table.locator('thead th[aria-sort=ascending]').waitFor();
      assert.equal(await table.locator('thead th[aria-sort]').count(), 1, 'aria-sort on the sorted column only');
      const sorted = await firstCells();
      assert.notDeepEqual(sorted, before, 'the order changed');
      assert.deepEqual([...sorted].sort((a, b) => a.localeCompare(b, 'it')), sorted, 'ascending by the language of the page');
      await page.keyboard.press('Enter');
      await table.locator('thead th[aria-sort=descending]').waitFor();

      const rowBox = table.locator('tbody .keanu-table-select input').first();
      await tabTo(page, rowBox);
      await page.keyboard.press('Space');
      await table.locator('.keanu-table-selection').waitFor();
      assert.equal(await table.locator('thead input[type=checkbox]').evaluate((box) => box.indeterminate), true, 'the page box is mixed');
      await tabTo(page, table.locator('thead input[type=checkbox]'));
      await page.keyboard.press('Space');
      assert.equal(await table.locator('thead input[type=checkbox]').evaluate((box) => box.checked && !box.indeterminate), true, 'the whole page chosen');
      await tabTo(page, table.locator('.keanu-table-clear'));
      await page.keyboard.press('Enter');
      await table.locator('.keanu-table-selection').waitFor({ state: 'detached' });
    } finally {
      await page.context().close();
    }
  });

  test('the command palette opens with Ctrl+K, passes axe, filters, moves with the arrows, chooses with Enter and gives the focus back', async () => {
    const axe = readFileSync(AXE, 'utf8');
    for (const device of ['desktop', 'phone']) {
      const page = await gallery.page(device, { locale: 'it' });
      try {
        await visit(page, gallery.origin, { locale: 'it' }, 'sheets');
        const trigger = page.locator('[data-gallery-open=commands]');
        await trigger.focus();
        await page.keyboard.press('Control+k');
        const input = page.locator('.keanu-command-palette-input');
        await input.waitFor();
        await page.waitForFunction(() => document.getAnimations().every((animation) => animation.playState !== 'running'));
        assert.equal(await input.evaluate((element) => element === document.activeElement), true, `${device}: the field takes the focus`);
        await page.evaluate(axe);
        const violations = await page.evaluate(async () => (await window.axe.run(document)).violations.map(({ id, nodes }) => ({ id, nodes: nodes.map((node) => node.target) })));
        assert.deepEqual(violations, [], `${device}: axe on the open palette`);
        assert.deepEqual(await page.evaluate(() => window.galleryChecks.smallTargets()), [], `${device}: 44 px targets`);

        // The page draws the active option on its next frame: wait for it (up to 2 s), then read it.
        const active = async (expected) => {
          await page
            .waitForFunction((id) => document.querySelector('.keanu-command-palette-input')?.getAttribute('aria-activedescendant') === id, expected, { timeout: 2000 })
            .catch(() => undefined);
          return input.evaluate((element) => document.getElementById(element.getAttribute('aria-activedescendant') ?? '')?.id ?? null);
        };
        const options = () => page.locator('.keanu-command-palette [role=option]').evaluateAll((items) => items.map((item) => item.id));
        await input.fill('prog');
        await page.waitForFunction(() => document.querySelectorAll('.keanu-command-palette [role=option]').length === 3, null, { timeout: 2000 }).catch(() => undefined);
        const found = await options();
        assert.equal(found.length, 3, `${device}: three projects match`);
        assert.equal(await active(found[0]), found[0]);
        await page.keyboard.press('ArrowDown');
        assert.equal(await active(found[1]), found[1]);
        await page.keyboard.press('ArrowDown');
        assert.equal(await active(found[0]), found[0], `${device}: past the disabled one, back to the first`);
        await page.keyboard.press('ArrowUp');
        await page.keyboard.press('Enter');
        await input.waitFor({ state: 'detached' });
        assert.equal(await trigger.evaluate((element) => element === document.activeElement), true, `${device}: the focus goes back to the button`);

        await page.keyboard.press('Meta+k');
        await input.waitFor();
        await page.keyboard.press('Escape');
        await input.waitFor({ state: 'detached' });
        assert.equal(await trigger.evaluate((element) => element === document.activeElement), true, `${device}: and back after Escape`);
      } finally {
        await page.context().close();
      }
    }
  });

  test('a sidebar folds to a rail from its toggle, keeps its links named and current, and on a phone neither folds nor offers the toggle', async () => {
    const page = await gallery.page('desktop', { locale: 'it' });
    try {
      await visit(page, gallery.origin, { locale: 'it' }, 'layout');
      const [open, folded] = [0, 1].map((n) => page.locator('[data-gallery=sidebars] nav.keanu-sidebar').nth(n));
      const width = (nav) => nav.evaluate((element) => element.getBoundingClientRect().width);
      assert.ok((await width(folded)) <= 64, 'the folded one is a rail');
      assert.ok((await width(open)) >= 200, 'the open one shows its labels');
      assert.equal(await open.locator('[aria-current=page]').count(), 1);
      const toggle = open.locator('.keanu-sidebar-toggle');
      await tabTo(page, toggle);
      assert.equal(await toggle.getAttribute('aria-pressed'), 'true');
      await page.keyboard.press('Enter');
      await page.waitForFunction(() => document.querySelector('[data-gallery=sidebars] nav')?.hasAttribute('data-collapsed'));
      assert.equal(await toggle.getAttribute('aria-pressed'), 'false');
      assert.ok((await width(open)) <= 64, 'folded from the keyboard');
      // In the rail, each link keeps its name and shows it in a tooltip on focus.
      await tabTo(page, open.locator('a.keanu-sidebar-item').first());
      assert.deepEqual(await iconFaults(page), []);
      assert.deepEqual(ringFaults(await ring(page)), []);
    } finally {
      await page.context().close();
    }
    const phone = await gallery.page('phone', { locale: 'it' });
    try {
      await visit(phone, gallery.origin, { locale: 'it' }, 'layout');
      const folded = phone.locator('[data-gallery=sidebars] nav.keanu-sidebar').nth(1);
      assert.equal(await folded.evaluate((element) => element.hasAttribute('data-collapsed')), true);
      assert.equal(await folded.locator('.keanu-sidebar-toggle').isVisible(), false, 'no toggle on a phone');
      const nav = await folded.evaluate((element) => element.getBoundingClientRect().width);
      const screen = await phone.evaluate(() => document.documentElement.clientWidth);
      assert.ok(nav > screen * 0.8, 'the whole width on a phone, folded or not');
      assert.ok(await folded.locator('.keanu-sidebar-label').first().evaluate((element) => element.getBoundingClientRect().width > 1), 'its words show');
    } finally {
      await phone.context().close();
    }
  });
}
