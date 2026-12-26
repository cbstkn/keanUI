import { createHash } from 'node:crypto';

/**
 * Records the accessibility tree of every screen and state of a gallery, in the looks that change it (the device
 * and the language; the theme and the brand change the pictures only), so that a later run can be held to it.
 * The tree is Playwright's ARIA snapshot of the page: roles, names, states and the text a reader meets.
 */

/** The looks of a recording: a phone and a desktop, in each language, the default brand and the light theme. */
export function treeLooks(locales) {
  return ['phone', 'desktop'].flatMap((device) => locales.map((locale) => ({ name: `${device}-${locale}`, device, locale, theme: 'light', brand: 'default' })));
}

/**
 * What changes from one run to the next by design, and is replaced before trees are compared: the seconds of a
 * countdown, which run while the page is read. It masks any number followed by `s` as a word (`12 s`, `12s`), so
 * another such number in a tree is masked too; every other change, the countdown's words included, still counts.
 */
export function steady(tree) {
  return tree.replace(/(\d+)(\s?s\b)/g, 'N$2');
}

/**
 * How a tree is kept: in full in English, and as its SHA-256 in any other language, so that the recording holds no
 * interface text outside the catalogues (the repository's paths and sources are English) and still fails on any change.
 */
export function kept(tree, look) {
  return look.locale === 'en' ? tree : `sha256:${createHash('sha256').update(tree).digest('hex')}`;
}

/** The tree once the page has drawn what the last step changed: two frames after it, as `settle` waits. */
async function tree(page, look) {
  await page.evaluate(() => new Promise((resolve) => requestAnimationFrame(() => requestAnimationFrame(resolve))));
  return kept(steady(await page.locator('body').ariaSnapshot()), look);
}

/**
 * Visits every screen and state in every look and returns `{ [look]: { [screen or screen-state]: tree } }`.
 * `gallery` is a started gallery (`startGallery`), `screens` its screens with their states, `visit` and `runs` the
 * functions of the same names.
 */
export async function recordTrees({ gallery, screens, looks, visit, runs }) {
  const recording = {};
  for (const look of looks) {
    const trees = {};
    // Recorded approval deadlines and home activity use UTC on every contributor's machine.
    const page = await gallery.page(look.device, { ...look, timezoneId: 'UTC' });
    try {
      for (const screen of screens) {
        const name = screen.name || 'overview';
        await visit(page, gallery.origin, look, screen.slug);
        trees[name] = await tree(page, look);
        for (const state of screen.states) {
          if (!runs(state, look)) continue;
          await state.enter(page);
          trees[`${name}-${state.name}`] = await tree(page, look);
          await state.leave(page);
        }
      }
    } finally {
      await page.context().close();
    }
    recording[look.name] = trees;
  }
  return recording;
}
