/**
 * The accessibility guard a product runs on its own screens, on every screen and
 * every state of the gallery: in each look (phone and desktop, light and dark, the
 * three brands, Italian and English) axe finds no violation (WCAG 2.2 AA and its
 * best practices), every control is a 44 px target, the page does not scroll
 * sideways on a phone, and nothing is logged as an error. The playground's states,
 * every value of every variant, run with the default brand and sample the others.
 * Every state is pictured for review in screenshots/<look>/<screen>[-<state>].png,
 * with report.json beside.
 */
import assert from 'node:assert/strict';
import { readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { after, before, test } from 'node:test';

import { AXE, pool, runs, screenshotFolder, startGallery, VARIANTS, visit } from '../gallery.mjs';

/** axe, evaluated in the page as the guard's own script: a strict Content Security Policy lets no script tag in. */
const AXE_SOURCE = readFileSync(AXE, 'utf8');

/** Registers the accessibility guard of a gallery (`defineGallery`) with the test runner. */
export function accessibility(config) {
  let gallery;
  const results = [];
  const failures = [];

  before(async () => {
    gallery = await startGallery(config);
  });

  after(async () => {
    await gallery?.close();
    writeFileSync(join(screenshotFolder(config), 'report.json'), JSON.stringify({ results, failures }, null, 2) + '\n');
  });

  /** Pictures the page: a phone and an open overlay as the screen shows them, a desktop screen grown to show all its content. */
  async function picture(page, variant, file, overlay) {
    const path = join(screenshotFolder(config, variant.name), file + '.png');
    if (variant.device === 'desktop' && !overlay) {
      // The shell scrolls inside: give it the height of its content for the picture, then the desktop's again.
      const size = page.viewportSize();
      const extra = await page.evaluate(() => {
        const main = document.querySelector('main');
        return main.scrollHeight - main.clientHeight;
      });
      if (extra > 0) await page.setViewportSize({ width: size.width, height: size.height + extra });
      await page.screenshot({ path, animations: 'disabled', scale: 'css' });
      if (extra > 0) await page.setViewportSize(size);
      return;
    }
    await page.screenshot({ path, animations: 'disabled', scale: 'css', fullPage: variant.device === 'phone' && !overlay });
  }

  /** Every check of one state. */
  async function inspect(page, variant, screen, state, overlay) {
    const where = { variant: variant.name, screen: screen.name || 'overview', state: state ?? null };
    const file = where.screen + (state ? '-' + state : '');
    await picture(page, variant, file, overlay);
    if (!(await page.evaluate(() => !!window.axe))) await page.evaluate(AXE_SOURCE);
    const scan = await page.evaluate(async () => {
      const result = await window.axe.run(document, { resultTypes: ['violations', 'incomplete'] });
      return {
        violations: result.violations.map(({ id, impact, help, nodes }) => ({
          id,
          impact,
          help,
          nodes: nodes.map(({ target, failureSummary }) => ({ target, failureSummary })),
        })),
        incomplete: result.incomplete.map(({ id, nodes }) => ({ id, targets: nodes.map(({ target }) => target) })),
      };
    });
    const smallTargets = await page.evaluate(() => window.galleryChecks.smallTargets());
    const sideways = variant.device === 'phone' ? await page.evaluate(() => window.galleryChecks.sideways()) : { overflow: 0 };
    results.push({ ...where, violations: scan.violations.length, incomplete: scan.incomplete, smallTargets: smallTargets.length });
    if (scan.violations.length) failures.push({ ...where, violations: scan.violations });
    if (smallTargets.length) failures.push({ ...where, smallTargets });
    if (sideways.overflow > 0) failures.push({ ...where, sideways });
    if (page.errors.length) failures.push({ ...where, errors: page.errors.splice(0) });
  }

  test('every state of every component passes axe, has 44 px targets and fits a phone, in every look', async () => {
    await pool(VARIANTS, 4, async (variant) => {
      const page = await gallery.page(variant.device, variant);
      try {
        for (const screen of config.screens) {
          await visit(page, gallery.origin, variant, screen.slug);
          await inspect(page, variant, screen, null, false);
          for (const state of screen.states) {
            if (!runs(state, variant)) continue;
            await state.enter(page);
            await inspect(page, variant, screen, state.name, state.overlay ?? true);
            await state.leave(page);
          }
        }
      } catch (error) {
        failures.push({ variant: variant.name, error: String(error) });
      } finally {
        await page.context().close();
      }
    });
    console.log(`${results.length} states checked in ${VARIANTS.length} looks, ${failures.length} failures. ${screenshotFolder(config)}`);
    assert.deepEqual(failures, [], 'See screenshots/report.json for selectors and evidence.');
  });
}
