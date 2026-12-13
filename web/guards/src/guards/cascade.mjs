/**
 * The guard of the layered stylesheet: the gallery opened with `?cascade=layered` draws with the design's `base()` in
 * the layer `keanu.base` and the component styles in theirs (`styles($layered: true)`), and must compute every style
 * the unlayered gallery computes: every element, its `::before` and `::after` when drawn, on every screen and state,
 * on a phone and a desktop. The dialogs and sheets are held to it also as they close (their closing classes set by
 * hand, so the state they end in is compared, not a frame of their animation): their pane and backdrop belong to the
 * overlay of a framework, whose own styles are unlayered and win over any layered rule.
 */
import assert from 'node:assert/strict';
import { after, before, test } from 'node:test';

import { runs, startGallery, visit } from '../gallery.mjs';

const LAYERED = { cascade: 'layered' };
/** At most this many differences are named in a failure. */
const NAMED = 12;

/**
 * Inside the page: a digest of the computed style of each element (and of its two pseudo-elements), in document
 * order, with a name to find it by; `detail` instead returns the full styles of the elements at the indices given.
 */
function computedStyles(detail) {
  const elements = [document.documentElement, ...document.querySelectorAll('body, body *')];
  const styleOf = (element, pseudo) => {
    const style = getComputedStyle(element, pseudo);
    // Sorted: the browser lists the custom properties in no fixed order.
    const names = Array.from({ length: style.length }, (_, index) => style[index]).sort();
    return Object.fromEntries(names.map((name) => [name, style.getPropertyValue(name)]));
  };
  const describe = (element) => {
    const classes = [...element.classList].filter((name) => name.startsWith('keanu-')).slice(0, 3);
    return element.localName + (element.id ? `#${element.id}` : '') + classes.map((name) => `.${name}`).join('');
  };
  // A pseudo-element is drawn only with a content.
  const drawn = (element, pseudo) => !['none', 'normal'].includes(getComputedStyle(element, pseudo).content);
  const full = (element) =>
    Object.fromEntries(
      ['', '::before', '::after'].filter((pseudo) => !pseudo || drawn(element, pseudo)).map((pseudo) => [pseudo, styleOf(element, pseudo || null)]),
    );
  if (detail) return detail.map((index) => ({ name: describe(elements[index]), styles: full(elements[index]) }));
  // FNV-1a over the text of every value: one number per element.
  const digest = (text) => {
    let hash = 0x811c9dc5;
    for (let index = 0; index < text.length; index++) hash = Math.imul(hash ^ text.charCodeAt(index), 0x01000193) >>> 0;
    return hash;
  };
  return elements.map((element) => [describe(element), digest(JSON.stringify(full(element)))]);
}

/** Sets the closing classes the adapter gives a sheet's pane and backdrop as they leave. */
function markClosing() {
  for (const pane of document.querySelectorAll('.keanu-sheet')) pane.classList.add('keanu-sheet-closing');
  for (const backdrop of document.querySelectorAll('.keanu-backdrop')) backdrop.classList.add('keanu-backdrop-closing');
}

/** The differences between the styles of two pages in the same state: each element and property that differs. */
async function differences(unlayered, layered) {
  const [plain, layer] = await Promise.all([unlayered.evaluate(computedStyles, null), layered.evaluate(computedStyles, null)]);
  if (plain.length !== layer.length) return [`the pages hold ${plain.length} and ${layer.length} elements`];
  const differing = plain.flatMap(([, hash], index) => (hash === layer[index][1] ? [] : [index])).slice(0, NAMED);
  if (differing.length === 0) return [];
  const [plainStyles, layerStyles] = await Promise.all([unlayered.evaluate(computedStyles, differing), layered.evaluate(computedStyles, differing)]);
  return plainStyles.flatMap(({ name, styles }, index) =>
    Object.entries(styles).flatMap(([pseudo, values]) =>
      Object.entries(values)
        .filter(([property, value]) => layerStyles[index].styles[pseudo]?.[property] !== value)
        .map(([property, value]) => `${name}${pseudo} ${property}: ${value} unlayered, ${layerStyles[index].styles[pseudo]?.[property]} layered`),
    ),
  );
}

/** Registers the cascade guard of a gallery (`defineGallery`) with the test runner. */
export function cascade(config) {
  let gallery;
  before(async () => {
    gallery = await startGallery(config);
  });
  after(async () => gallery?.close());

  for (const device of ['phone', 'desktop']) {
    test(`on a ${device} the layered styles compute what the unlayered ones do, on every screen and state`, async () => {
      const look = { device, locale: 'en', theme: 'light', brand: 'default' };
      const [unlayered, layered] = await Promise.all([gallery.page(device, look), gallery.page(device, look)]);
      const found = [];
      const compare = async (name) => {
        for (const difference of await differences(unlayered, layered)) found.push(`${name}: ${difference}`);
      };
      try {
        for (const screen of config.screens) {
          await Promise.all([visit(unlayered, gallery.origin, look, screen.slug), visit(layered, gallery.origin, look, screen.slug, LAYERED)]);
          assert.equal(
            await layered.evaluate(() => [...document.styleSheets].some((sheet) => [...sheet.cssRules].some((rule) => rule instanceof window.CSSLayerBlockRule))),
            true,
            `${screen.name}: the layered page has no cascade layer`,
          );
          await compare(screen.name);
          for (const state of screen.states) {
            if (!runs(state, look)) continue;
            await Promise.all([state.enter(unlayered), state.enter(layered)]);
            await compare(`${screen.name}-${state.name}`);
            if (await unlayered.locator('.keanu-sheet').count()) {
              await Promise.all([unlayered.evaluate(markClosing), layered.evaluate(markClosing)]);
              await compare(`${screen.name}-${state.name}-closing`);
              // The pages are reloaded: a pane marked by hand would never leave.
              await Promise.all([visit(unlayered, gallery.origin, look, screen.slug), visit(layered, gallery.origin, look, screen.slug, LAYERED)]);
            } else await Promise.all([state.leave(unlayered), state.leave(layered)]);
          }
        }
      } finally {
        await Promise.all([unlayered.context().close(), layered.context().close()]);
      }
      assert.deepEqual(found, []);
    });
  }
}
