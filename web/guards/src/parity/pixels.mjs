/**
 * The pictures of the parity guard: one state in both galleries, compared pixel by pixel with anti-aliasing
 * tolerated. A report, never a gate: a pixel that differs with an equal tree, equal geometry and equal styles is
 * for a person to look at, in the diff image written beside the two pictures.
 */
import { writeFileSync } from 'node:fs';
import { join } from 'node:path';

import { comparePictures } from '../compare.mjs';
import { MASKED } from './measure.mjs';

/** Pictures a page: the whole page, or the window when the state opens something over it. */
export function picture(page, { overlay }) {
  return page.screenshot({ fullPage: !overlay, animations: 'disabled', mask: [page.locator(MASKED)] });
}

/**
 * Compares the two pictures of a state. Returns `{ pixels, size }` as `comparePictures` does; when they differ,
 * both pictures and the diff are written under `folder` as `<name>.angular.png`, `.react.png` and `.diff.png`.
 */
export function comparePair(angular, react, folder, name) {
  const diff = join(folder, `${name}.diff.png`);
  const result = comparePictures(angular, react, { threshold: 0.1, diff });
  if (result.pixels > 0) {
    writeFileSync(join(folder, `${name}.angular.png`), angular);
    writeFileSync(join(folder, `${name}.react.png`), react);
  }
  return result;
}
