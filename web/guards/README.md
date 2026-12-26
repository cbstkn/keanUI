# `@keanui/ui-guards`

![A gallery describes itself with defineGallery and shows the shared screens and states; the guards start it (its build served, or its address), install the in-page measures and drive Playwright's browsers; the trees guard records and compares](docs/overview.svg)

The guards of a component gallery, extracted from the Angular gallery and parameterised by its address and its screens, so that a gallery in any framework is held to the same checks with no guard code of its own: accessibility (axe, 44 px targets, no sideways scroll), contrast, keyboard and focus rings, layout and reflow at three text sizes, the floating messages, dialogs and sheets, interaction states, the playground, the sampled runs in WebKit and Firefox, and the accessibility tree of every state held to a recording. Private: never published.

**Status:** private, no version · **Used by:** the [Angular gallery](../angular/gallery/README.md) and the [React gallery](../react/gallery/README.md) · **Research:** [ui-design-systems, 5](../../docs/research/2026-12/ui-design-systems.md)

## The parts

| Part | What it does |
|---|---|
| `src/gallery.mjs` | `defineGallery({ build \| origin, screens, playground, screenshots, folder })`, `startGallery(gallery, { engine })`, the devices, looks and text sizes, `visit`, `settle`, `runs`, `pool`, `screenshotFolder`. |
| `src/screens.mjs` | `SCREENS` and `PLAYGROUND`: the addresses (`/en/sheets`), the `data-gallery-*` hooks and the states every gallery of the components shows. |
| `src/guards/*.mjs` | One function per guard: `accessibility`, `cascade` (the layered stylesheet computes what the unlayered one does; the gallery honours `?cascade=layered`), `catalogue` (the isolated examples for every component in the manifest, including card surfaces, spacing and assistant layouts), `contrast`, `engines`, `keyboard`, `layout`, `messages`, `playground`, `sheets`, `states`, `trees`. Each registers its tests with Node's test runner for the gallery it is given. |
| `src/in-page.mjs` | The measures taken inside the page (`window.galleryChecks`): colours as painted, contrast, targets, reflow, focus rings. The edge of a field includes a checkbox, a radio or a switch the stylesheet draws itself (`appearance: none`). |
| `src/serve.mjs` | `galleryServer(folder)`: a built gallery served as production would serve it, each locale under its path. |
| `src/record.mjs`, `src/compare.mjs`, `bin/keanu-ui-guards.mjs` | The tree of every state in the looks that change it, and the comparison of two runs: trees line for line, pictures pixel by pixel with anti-aliasing tolerated (`pixelmatch`) and a diff image for each that differs. |
| `src/parity/*.mjs` | Compares the two gallery definitions and measures their shared states side by side. |

## Main flows

### A gallery is held to the guards

1. The gallery describes itself once (`test/gallery.config.mjs`): the folder of its build or the base address it is served at, its screens and playground states (the shared `SCREENS` and `PLAYGROUND`), the folder of its pictures.
2. Each test file calls one guard with it, so the guards run in parallel: `accessibility(gallery);`.
3. A guard starts the gallery (its build on a free port, or its address), opens each screen and state in each look, and measures inside the page. A screen state that opens a modal can return its locator from `enter` and declare `dialog: { initialFocus, escape }`. The keyboard guard checks the focus selector, Tab and Shift+Tab containment, and whether Escape closes the modal (`close`) or leaves it open (`stay`).
4. The trees guard records the accessibility tree of every state and compares it with the gallery's recording; a change to what a reader meets fails until the recording is made again on purpose. On a difference it writes the trees it found to `trees.json` in the gallery's folder of pictures. Before comparing it masks one thing that changes from run to run by design: the seconds of a countdown (`steady()` turns `12 s` into `N s`); a change anywhere else in a tree, the countdown's words included, still fails. The Italian trees are kept as their SHA-256 (`kept()`), so the recording holds no interface text outside the catalogues.

### The galleries are held to parity

1. `./check parity` requires Playwright's Chromium and builds the galleries when their outputs are missing or stale.
2. The guard shards the union of the galleries' screens and states. A screen or state missing from one side fails unless `parity/differences.json` names the exact omission. A missing screen is recorded once at `rest` with the `configuration` look, the `completeness` check and the missing framework as the part.
3. Each shard compares shared states and records tree, geometry, style and key-sequence differences. It plays every key script either gallery can play, so a script one side leaves out shows as a difference. The key log includes whether an announcement's live region was outside any inert or ARIA-hidden subtree. Pictures are included in the report.
4. Entries match differences exactly. A full run also fails on stale entries. `PARITY_SHARDS` and `PARITY_LOOKS` accept comma-separated names and must select at least one shared state to compare. A filtered run still checks completeness across both gallery definitions.

### Two runs are compared

1. Before a change, the pictures of a run (`screenshots/`) are kept aside.
2. After it, `keanu-ui-guards compare-pictures <before> <after> <diffs>` lists the pictures that differ, with their pixels, and writes a diff image for each.

## Examples

```js
// web/angular/gallery/test/gallery.config.mjs
export default defineGallery({
  build: join(here, 'dist-test', 'browser'),
  screens: SCREENS,
  playground: PLAYGROUND,
  screenshots: process.env.GALLERY_SCREENSHOTS ?? join(here, 'screenshots'),
  folder: './web/angular/gallery',
});

// web/angular/gallery/test/accessibility.e2e.test.mjs
accessibility(gallery);
```

```sh
node web/guards/bin/keanu-ui-guards.mjs record-trees web/angular/gallery/test/gallery.config.mjs web/angular/gallery/recordings/trees.json
node web/guards/bin/keanu-ui-guards.mjs compare-pictures before/ web/angular/gallery/screenshots diffs/
```

## Reference

- Dependencies: `playwright` 1.63.0 (Apache-2.0), `axe-core` 4.14.1 (MPL-2.0), `pixelmatch` 8.0.0 (ISC), `pngjs` 7.0.0 (MIT).
- The guards find what they press by `data-gallery-*` hooks and the part classes of the [manifest](../core/ui-core/README.md); a few still name Angular's elements (`keanu-notice`, `keanu-pager`), which the React gallery's slice turns into part classes.
- The Angular gallery reads both selectors from compiled components for parity. A short attribute such as `div[kTable]` and its original `keanu-table` element identify the same host when matching boxes, styles and focus paths. The browser still measures the actual DOM and accessibility tree. Native buttons and links retain their own semantics.

## Working on this package

```sh
pnpm --filter ./web/guards run test   # the comparisons, in plain Node
pnpm --filter ./web/angular/gallery run test   # every guard, on the Angular gallery (about five minutes)
```
