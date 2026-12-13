/**
 * What the parity guard compares, and the two galleries it compares it in: the looks (a look is a device, an
 * appearance, a brand and a language), the shards the screens are shared out in, the names parts are paired by,
 * and the pair itself, both galleries served and a browser on each.
 */
import { fileURLToPath } from 'node:url';

import { runs, startGallery } from '../gallery.mjs';
import { PLAYGROUND } from '../screens.mjs';
import { OVERLAY_PARTS } from './styles.mjs';

const IN_PAGE = fileURLToPath(new URL('./in-page.mjs', import.meta.url));

const look = (device, theme, brand, locale, extra = {}) => ({ name: `${device}-${theme}-${brand}-${locale}`, device, theme, brand, locale, keys: false, pixels: false, ...extra });

/**
 * The looks of parity: a phone and a desktop in each language (light, the default brand), where the key scripts
 * run too and, in English, the pictures are compared; the dark theme in English; and the two other brands in
 * English, for the states that sample the brands.
 */
export const PARITY_LOOKS = [
  ...['phone', 'desktop'].flatMap((device) => ['en', 'it'].map((locale) => look(device, 'light', 'default', locale, { keys: true, pixels: locale === 'en' }))),
  ...['phone', 'desktop'].map((device) => look(device, 'dark', 'default', 'en')),
  ...['phone', 'desktop'].flatMap((device) => ['harbor', 'meadow'].map((brand) => look(device, 'light', brand, 'en'))),
];

/** The looks a state is compared in: its device, and the other brands only where it samples them. */
export function looksOf(state) {
  return PARITY_LOOKS.filter((candidate) => runs(state, candidate));
}

/**
 * The screens shared out in shards, which run side by side: one a screen, and the playground, which has the most
 * states, one a component after the screen at rest. `rest` says the shard compares the screen as it opens.
 */
export function shards(screens, playground = PLAYGROUND) {
  return screens.flatMap((screen) => {
    if (screen.name !== 'playground') return [{ name: screen.name, screen, rest: true, states: screen.states }];
    const component = (state) => playground.find((candidate) => candidate.name === state.name)?.query.component ?? 'other';
    const components = [...new Set(screen.states.map(component))];
    return [
      { name: screen.name, screen, rest: true, states: [] },
      ...components.map((name) => ({ name: `${screen.name}-${name}`, screen, rest: false, states: screen.states.filter((state) => component(state) === name) })),
    ];
  });
}

/** Shards over both galleries, keeping each side's screen and state definitions for navigation. */
export function galleryShards(angular, react) {
  const named = (items) => new Map(items.map((item) => [item.name, item]));
  const screens = { angular: named(angular.screens), react: named(react.screens) };
  const names = new Set([...screens.react.keys(), ...screens.angular.keys()]);
  const union = [...names].map((name) => {
    const twins = { angular: screens.angular.get(name), react: screens.react.get(name) };
    const states = { angular: named(twins.angular?.states ?? []), react: named(twins.react?.states ?? []) };
    return { ...(twins.react ?? twins.angular), twins, statesBySide: states, states: [...new Map([...states.angular, ...states.react]).values()] };
  });
  return shards(union, [...(react.playground ?? []), ...(angular.playground ?? [])]);
}

/**
 * The names parts are measured and paired by: the part classes of the manifest (`parts`, in its order) and the
 * classes of an overlay's frame, each once; `overlay` are those whose place is compared as well.
 */
export function partNames(parts) {
  return { classes: [...new Set([...parts, ...OVERLAY_PARTS])], overlay: OVERLAY_PARTS };
}

/**
 * Both galleries, served and with a browser each (`startGallery`); `pages(look)` opens the same page in the same
 * look in both, with the parity measures installed, and `close()` stops everything.
 */
export async function startPair(angular, react) {
  const galleries = { angular: await startGallery(angular), react: await startGallery(react) };
  const sides = Object.keys(galleries);
  return {
    ...galleries,
    sides,
    async pages(at) {
      const opened = await Promise.all(
        sides.map(async (side) => {
          const page = await galleries[side].page(at.device, at);
          await page.context().addInitScript({ path: IN_PAGE });
          return [side, page];
        }),
      );
      return Object.fromEntries(opened);
    },
    async close() {
      await Promise.all(sides.map((side) => galleries[side].close()));
    },
  };
}
