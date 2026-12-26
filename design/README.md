# `@keanui/design`

![The brand file and the brands, the base tokens they extend, the token forms that must pass the contrast guard, the Sass entry point and the icon set, and the component sets that load them](docs/overview.svg)

The look of an application as data: base tokens (spacing, type scale, elevation, motion, densities, content widths, target size), light and dark themes, and the brand parameters on top of them (colours, type, logo, radius, density). One brand file becomes CSS custom properties `--keanu-*`, a Sass partial, a JSON form and an export for native platforms, and a brand ships only if every pair of colours it draws meets WCAG 2.2 AA in both themes. It also carries a neutral icon set and the few base styles every component relies on. It leaves the components to `@keanui/ui` and `@keanui/ui-react`, and the choice of loading its typeface to the application. This folder is also the `design/` domain.

**Status:** unreleased · **Version:** 0.0.0 · **Used by:** the [component gallery](../web/angular/gallery/README.md), which holds it to the layout and accessibility guards

## The parts

| Part | What it does |
|---|---|
| Base tokens (`src/tokens.ts`) | What no brand changes: spacing on a 4 px grid, the type scale, weights and line heights, three elevations, durations and easings, the three densities, three widths of page content (40, 64 and 80 rem), the 44 px target size, and the colour roles. |
| Brands (`src/brand.ts`, `src/brands.ts`) | `defineBrand()` checks a brand file and fills in what it leaves out from the default brand. `defaultBrand` is neutral; `harborBrand` and `meadowBrand` are synthetic brands for the gallery. |
| Contrast guard (`src/contrast.ts`) | `CONTRAST_RULES` lists every pair of colour roles a component draws; `contrastFailures(brand)` returns each pair that misses 4.5:1 (text) or 3:1 (control edges, focus ring), in either theme. |
| Token forms (`src/theme.ts`, `src/css.ts`, `src/native.ts`, `src/cli.ts`) | One list of tokens per brand, written as CSS, as a Sass partial, as JSON per theme and as the native export. `keanu-design build` writes all four from a brand file. |
| Sass entry point (`scss/`) | `base()`: page defaults, the focus ring, fields at least as large as the root text on a touch screen (a phone zooms into a smaller one), `.keanu-visually-hidden`, `.keanu-icon`, reduced motion. `token(name)`: `var(--keanu-name)`. |
| Icon set (`src/icons.ts`) | 71 general-purpose [Material Symbols](THIRD_PARTY_NOTICES.md) and four original drawings for the assistant, branching and feedback. Each icon inherits the text colour and works inline, as a separate SVG file or in the sprite. |

### The colour roles

Roles name what they colour, not a hue, so a brand can change every hue and a component never has to know.

| Role | Colours | Contrast asked |
|---|---|---|
| `background`, `surface`, `surface-subtle`, `surface-accent` | the page; cards and sheets; quiet fills; a selected item | they are the backgrounds below |
| `text`, `text-muted` | running and secondary text | 4.5:1 on every surface |
| `accent`, `on-accent` | links and the main button; its label | 4.5:1 on every surface; the label 4.5:1 on the accent |
| `border-control`, `focus` | the edge of an input; the focus ring | 3:1 on background, surface and surface-subtle |
| `info`, `success`, `warning`, `danger` and their `-surface` | status text and its tint | 4.5:1 on its tint, on surface and on background |
| `on-danger` | the label of a destructive button | 4.5:1 on `danger` |
| `border` | dividers | none: decoration |

## Main flows

### From a brand file to the page

![The project runs keanu-design build; the brand is checked and filled in, the contrast guard checks both themes, the four files are written, and the page loads the tokens, the base styles and the components](docs/brand.svg)

1. The project writes `brand.json`: an `id`, a `name`, and only what differs from the default brand.
2. `keanu-design build brand.json --out src/brand` checks the file and reports every mistake at once (exit code 2): a colour that is not `#rrggbb`, an unknown role, a radius outside 0 to 64, a font list with `;` or `{`, a logo address with quotes.
3. The contrast guard checks every rule in both themes. With one failure nothing is written: the command prints each pair with its ratio (`light: accent on surface is 2.13:1, needs 4.5:1`) and exits with 1.
4. Otherwise it writes `tokens.css`, `_tokens.scss`, `tokens.json` and `tokens.native.json`.
5. The application loads the tokens first, then `base()`, then its components. Components read only `var(--keanu-*)`.
6. Colours are `light-dark()` pairs, so the theme follows the device. A page that lets the user choose sets `data-keanu-theme="light"` or `"dark"` on the root; the logo follows the same choice.

The same steps run in code: `defineBrand(input)`, `contrastFailures(brand)`, `brandCss(brand)`.

### Visual style presets

A brand file may set `"style": "quiet"` or use another lowercase name from the
table below. The default `"classic"` is the base look described below; naming it is the same as
leaving it out.
The resolver starts with the preset and applies explicit parameters from the base
brand and then the current brand. Light and dark still select the palette independently.
The library exports the available names as `STYLES` and the corresponding type as
`Style`. Both galleries load the `@keanui/design/scss/brands/styles` mixin once and set
`data-keanu-style` on the root so detached dialogs share the page's appearance.

A modern style also declares effect tokens that only it has: the page canvas
(`--keanu-canvas`), frosted and raised surfaces (`--keanu-surface-glass`,
`--keanu-shadow-card`, `--keanu-shadow-raised`, `--keanu-shadow-button`), the shape and
feedback of controls (`--keanu-radius-control`, `--keanu-radius-field`,
`--keanu-radius-chip`, `--keanu-control-height`, `--keanu-hover-lift`,
`--keanu-press-scale`, `--keanu-focus-glow`), tabs, chips, titles, the scrim and the
agent thread (`src/theme.ts` lists them all). The shared CSS of `@keanui/ui-css` and
`@keanui/agent-css` reads each with a plain fallback, so the same stylesheet draws
every style for both frameworks.

### The base look

A page that chooses no style gets the drawing in `src/base-look.ts`: neutral paper, one
ink action per view, fields and buttons of the same 44 px height, tabs without a track,
a status as a dot and a plain word (only `attention` is filled), rows of space and
hairlines, navigation without a box. Every value is a custom property, so an application
changes one by setting it on the root:

```css
:root {
  --keanu-segment-track: var(--keanu-color-surface-subtle);
  --keanu-table-row-height: 3.75rem;
}
```

A brand changes the most visible parts in its file. A brand that names its `accent` puts
it on the main action; `"action": "text"` keeps the ink, `"action": "accent"` asks for the
accent. The corners of buttons and fields follow `radius.small`: 10 gives pills, 2 gives
nearly square buttons.

```json
{ "id": "acme", "name": "Acme", "action": "text", "colours": { "light": { "accent": "#0b5d5d" } } }
```

The ground of a scene is one dark colour in both themes, under white words. Without `scene` it is the accent of the light theme, darkened until white has 4.5:1. `"scene": "#5b2a86"` sets another; the contrast guard refuses one that is too light.

A style replaces the whole drawing. The generated style rules first clear the base
values, so nothing of the base look shows through it. When you add a value to
`base-look.ts`, give the component CSS a fallback that keeps the other styles as they are.

### The typeface

The default brand is drawn in Geist. Load it once, before the tokens; without it the
system font takes its place:

```ts
import '@keanui/design/css/fonts.css';
```

The stylesheet names three local files (Geist Latin and Latin Extended, Geist Mono Latin),
under the SIL Open Font License. No request leaves the application's own address.

| Style | Look |
| --- | --- |
| Haze | Violet light on the canvas, frosted chrome, pill controls on coloured soft shadows, a gradient title from the text colour through the accent. |
| Ink | Dark-led graphite layers told apart by hairline rings, one glowing teal accent, compact density, Linear-like status chips (dot, ring, word). |
| Form | Clay and cream, serif display, generous radii, buttons on a pressed edge, a spring-like entry curve. |
| Paper | Warm paper with a fine SVG grain, white cards on wide soft shadows, a vivid blue, numbered tabs, segmented choices and list rows tinted by their state. |
| Quiet | Margine uses graphite text, indigo actions, fine dividers and a mark along the edge of selected rows. |
| Lucid | The device interface font, blue capsule tabs, grouped lists and translucent bars. The sidebar stays opaque when transparency is reduced. |
| Tide | Large system titles, sea-green active states, grouped rows with square covers, floating controls and translucent navigation. |
| Studio | Swiss typography, ink separators, numbered records with landscape covers, burnt orange actions and short transitions. |
| Expressive (`expressive`) | A Material 3 Expressive study. Tonal groups, asymmetric corners, a bold rounded title and a spring on release. |
| Fluent (`fluent`) | A productivity surface with Segoe UI where available, a short radius, restrained elevation and a selection bar. |
| Linear (`linear`) | Compact rows, tabular references and graphite surfaces. Controls keep their 44 px targets. |
| Spatial (`spatial`) | Frosted panes, circular artwork and broad soft shadows. An opaque surface replaces the frost when needed. |
| Editorial Luxury (`editorial`) | Serif display type, fine rules, wide illustrations and Roman numerals on larger screens. |
| AI-native (`ai-native`) | A plum workspace with a contrasting assistant marker, distinct user turns and a highlighted composer. |
| Mac | Compact system type, a continuous two-pane window with a tinted sidebar, filled navigation selection, raised tabs and a fine toolbar divider. |
| Print | Vermilion actions, numbered tabs, heavy headlines, square corners and crisp offset shadows in the brand's text colour. |
| Orchard | Ivory and leaf green, serif headings, generous spacing and rounded actions. |

Set `data-keanu-style="quiet"` on the root for Margine. The preset keeps the
Quiet identifier and compact density. It uses Geist when available, titles from
1.6875 to 2 rem and a 48 px minimum height for buttons and text inputs.
The [selection mark](../web/core/ui-css/README.md#selection-in-quiet) uses the
brand accent in both themes. When customising focus, keep at least 3:1 contrast
against `surface-accent` too. A checked choice puts the focus ring on that tint.

Use `"style": "mac"` in the brand, or set `data-keanu-style="mac"` on the root
when the application includes the style presets. The choice is independent of
the operating system. The [workspace](../web/core/ui-css/README.md#an-application-workspace)
stacks its panes on a phone. Choose Lucid for capsule tabs and separate groups.
Both use local system fonts and honour the application's accent.

Use `tide` for a collection or inbox with an iPhone-inspired hierarchy and
`studio` for an editorial index. Either works with a full sidebar or a
[collapsible menu](../web/core/ui-css/README.md#an-application-workspace).
The style controls the materials and type. The available space controls how
navigation opens. There is no user-agent check.

Choose the style and the interaction independently. For a document review, set
`data-keanu-style="ai-native"` and choose the assistant's `sidecar` layout. A chat
without a document can use the same style. A review can keep its sidecar while
switching to any other style. The interactive examples use synthetic data.
These are original web interpretations. They load no proprietary system code,
remote fonts or analytics.

The new definitions live in `src/directions.ts`. A preset sets the basic palette,
type, shape, elevation and motion. Its optional `details` refine named properties
of the shared components. Keep the existing fallbacks when adding a property.
Verify all brand and theme combinations and keep style names out of component CSS.

Load brand mixins before `styles.tokens()`. This combined sheet writes the shared
values once per preset. Each brand adds its differences and theme-specific logo,
with reduced motion preserved for every combination. A single brand build still
emits the full set of tokens.

The contrast guard checks every combination of style, built-in brand and theme.
It measures text and controls across canvas lights, grain, title and button
gradients, glass over both black and white, tinted rows, page context labels and
message bubbles. Frosted surfaces stay opaque where blur is unsupported or the
reader prefers reduced transparency. With reduced motion, buttons stay still.

All styles work with system fonts. Quiet also recognises Geist and Geist Mono
when available, and Lucid lists Inter as a fallback. Applications provide any web
font other than Geist. The native format keeps its existing shape and exports the resolved colours,
sizes, radii, density, elevation and durations.

## What a brand may change

Colours (any role, per theme), type (the `sans`, `display` and `mono` font lists and the title weight), logo (`light`, and `dark` when it differs), radius (`small`, `medium`, `large`), density (`compact`, `standard`, `comfortable`) the fill of the main action (`action`: `text` or `accent`) and the ground of a scene (`scene`). Nothing else: spacing, the type scale, elevation, motion and the 44 px target are the same for every brand, and a test holds every built-in brand to it. A brand may extend another: `defineBrand(input, harborBrand)`.

## Examples

A brand file (the one [the command's test](test/cli.test.ts) builds):

```json
{
  "id": "sample",
  "name": "Sample",
  "colours": { "light": { "accent": "#1d5b3f" } },
  "density": "compact"
}
```

```sh
pnpm add @keanui/design
pnpm exec keanu-design build brand.json --out src/brand
```

In the application's global Sass (as [the Sass test](test/css.test.ts) compiles it):

```scss
@use 'brand/tokens' as brand; // written by keanu-design build
@use '@keanui/design/scss' as keanu;
@include brand.tokens();
@include keanu.base();

.card {
  padding: keanu.token(space-4);
  border-radius: keanu.token(radius-medium);
}
```

Without Sass, a built-in brand as plain CSS: `@import '@keanui/design/css/harbor.css'; @import '@keanui/design/css/base.css';`.

Several brands in one application, chosen by an attribute on the root, as the [component gallery](../web/angular/gallery/README.md) switches them (the root, so that dialogs and menus, which open outside the page's elements, take the brand too):

```scss
@use '@keanui/design/scss/brands/default';
@use '@keanui/design/scss/brands/harbor';
@use '@keanui/design/scss/brands/meadow';
@include default.tokens();
@include harbor.tokens($selector: ":root[data-keanu-brand='harbor']");
@include meadow.tokens($selector: ":root[data-keanu-brand='meadow']");
```

The same mixin scopes a brand to part of a page (`$selector: "[data-keanu-brand='harbor']"`), for content that opens no overlay.

In TypeScript (from the [brand](test/brand.test.ts), [contrast](test/contrast.test.ts), [token](test/tokens.test.ts) and [icon](test/icons.test.ts) tests):

```ts
import { contrastFailures, defineBrand, iconSvg, resolveTheme } from '@keanui/design';

const brand = defineBrand({ id: 'teal', name: 'Teal', colours: { light: { accent: '#0b5d5d' } } });
contrastFailures(brand); // [] when it may ship
resolveTheme(brand, 'light')['space-4']; // '16px'
iconSvg('close'); // decorative: aria-hidden
iconSvg('search', { title: 'Search' }); // an image named "Search"
```

An icon as a file or from the sprite: `<img src="…/icons/close.svg" alt="">`, or `<svg class="keanu-icon"><use href="…/icons/sprite.svg#keanu-icon-close"/></svg>`.

## Reference

- **Install:** `pnpm add @keanui/design` (workspace dependency, private).
- **Entry points:** `@keanui/design` (TypeScript), `@keanui/design/scss` (Sass, also under the `sass` condition), `@keanui/design/scss/brands/<id>`, `@keanui/design/css/<id>.css` `css/base.css` and `css/fonts.css` (with `fonts/`), `@keanui/design/json/<id>.json`, `@keanui/design/native/<id>.json`, `@keanui/design/icons/<name>.svg` and `icons/sprite.svg`. Built-in ids: `default`, `harbor`, `meadow`.
- **Custom properties:** `--keanu-color-<role>`; `--keanu-font-sans`, `-display`, `-mono`; `--keanu-font-size-small`, `-body`, `-large`, `-section`, `-title` (grows from 320 to 1280 px wide); `--keanu-font-weight-regular`, `-medium`, `-strong`, `-bold`, `-display`; `--keanu-line-height-tight`, `-body`; `--keanu-space-1` to `-16` (4 to 64 px); `--keanu-radius-small`, `-medium`, `-large`, `-full`; `--keanu-content-narrow`, `-regular`, `-wide` (40, 64 and 80 rem: the widest a page's content grows, in rem so that enlarged text keeps its words per line; the `page-content()` mixin of `@keanui/ui` reads them); `--keanu-target-size`; `--keanu-control-padding-block`, `-inline`, `--keanu-gap`, `--keanu-row-height` (from the density); `--keanu-shadow-1` to `-3`; `--keanu-duration-short`, `-medium`, `-long` (0 with reduced motion); `--keanu-easing-standard`, `-enter`, `-exit`; `--keanu-logo`.
- **Attributes:** `data-keanu-theme` (`light` or `dark`) on the element that carries the brand: `:root`, or the selector a scoped brand was built with (one selector, not a list).
- **Command:** `keanu-design build <brand.json> --out <folder>`; exit codes 0 written, 1 contrast failures, 2 a wrong command or brand file.
- **Native export:** per theme, colours `#rrggbb` and sizes in points (one CSS pixel each), with `format: 1`. Prepared for `mobile/` and read by nothing yet; its shape is a proposal until that work starts.
- **Icons:** `add`, `arrow-back`, `arrow-forward`, `assistant`, `attachment`, `calendar`, `call`, `camera`, `check`, `check-circle`, `chevron-down`, `chevron-left`, `chevron-right`, `chevron-up`, `close`, `contacts`, `copy`, `dark-mode`, `delete`, `document`, `download`, `drag-handle`, `edit`, `error`, `filter`, `first-page`, `help`, `home`, `image`, `inbox`, `info`, `keyboard`, `language`, `last-page`, `light-mode`, `location`, `lock`, `mail`, `meal`, `menu`, `mic`, `mic-off`, `more-horizontal`, `more-vertical`, `music`, `notifications`, `offline`, `open-in-new`, `pause`, `people`, `person`, `play`, `receipt`, `refresh`, `remove`, `search`, `search-off`, `send`, `settings`, `shopping-cart`, `sign-in`, `sign-out`, `sort`, `stock`, `stop`, `time`, `tune`, `upload`, `visibility`, `visibility-off`, `volume`, `warning`.
- **Limits and known gaps:** `light-dark()` needs a 2024 browser (Chrome 123, Firefox 120, Safari 17.5). Geist and Geist Mono are the only fonts shipped; a brand that names another face loads it itself. The native export holds the shared type scale and weights, not the base look. Contrast is checked for opaque colours only. The guard checks the roles, not what a component paints with them: a component that puts `text-muted` on `accent` is outside it.
- **Spelling:** CSS names follow CSS (`--keanu-color-*`); TypeScript names follow the repository's prose (`colours`, `ColourRole`).
- **Changelog:** `CHANGELOG.md` in this folder, written at the first release. **Third-party notices:** [THIRD_PARTY_NOTICES.md](THIRD_PARTY_NOTICES.md).

## Working on this package

```sh
./check design                # lint, types, tests and build
pnpm --filter ./design test   # the tests alone
pnpm --filter ./design build  # dist/: the code, then the CSS, Sass, JSON, native and icon files
```

Diagram sources: [`docs/overview.d2`](docs/overview.d2), [`docs/brand.d2`](docs/brand.d2), drawn as the [diagram conventions](../docs/diagrams/README.md) say.
