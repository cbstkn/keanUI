/**
 * What the parity guard measures of one state in one page: its accessibility tree (Playwright's ARIA snapshot, made
 * steady, the playground's code panel masked) and its parts, each with its names, its box and the computed styles
 * of the fixed list.
 */
import { steady } from '../record.mjs';
import { maskTree } from './compare.mjs';
import { INSET_STYLES, PARITY_STYLES } from './styles.mjs';

/**
 * What is masked in a tree, and painted over in a picture: the code sample of the playground, which is the template
 * of one framework or the JSX of the other by design. Nothing else is.
 */
export const MASKED = '[data-gallery=code] pre';

/** The page once it has drawn what the last step changed: two frames after it, as `settle` waits. */
const drawn = (page) => page.evaluate(() => new Promise((resolve) => requestAnimationFrame(() => requestAnimationFrame(resolve))));

/** The accessibility tree of a page, with what is masked replaced by one line. */
export async function tree(page) {
  const whole = await page.locator('body').ariaSnapshot();
  const masked = page.locator(MASKED);
  return steady((await masked.count()) ? maskTree(whole, await masked.first().ariaSnapshot()) : whole);
}

/** Measures the state a page is in. `names` are the part names of `partNames`. */
export async function measure(page, names) {
  await drawn(page);
  return {
    tree: await tree(page),
    parts: await page.evaluate((options) => window.parityChecks.parts(options), { ...names, styles: PARITY_STYLES, inset: INSET_STYLES }),
  };
}
