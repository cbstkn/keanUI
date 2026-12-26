# `@keanui/ui-css`

![An application includes styles() once in its global styles; the entry point holds the shared buttons, fields, overlays and layout utilities, then one partial per component, compiled to dist as all.css, layered.css and one file per component; the components read only the custom properties of @keanui/design; the Angular adapter renders the classes, and the React adapter will render the same ones](docs/overview.svg)

Every style of the UI components, for every framework: one stylesheet by class and state attribute, reading only the custom properties of [`@keanui/design`](../../../design/README.md). It was extracted from `@keanui/ui`, whose components no longer carry styles of their own: an Angular component and its React twin load the same rules. `@keanui/ui` ships these sources as `@keanui/ui/scss`, so an application that includes `ui.styles()` today keeps doing so.

**Status:** unreleased · **Version:** 0.0.0 · **Used by:** [`@keanui/ui`](../../angular/ui/README.md) and its [gallery](../../angular/gallery/README.md) · **Research:** [ui-design-systems, 4.2](../../../docs/research/2026-12/ui-design-systems.md)

## The parts

| Part | What it holds |
|---|---|
| `scss/_buttons.scss`, `_fields.scss`, `_overlays.scss`, `_layout.scss` | What every component shares: the buttons (`keanu-button`, `-primary`, `-plain` for a lower emphasis action, `-danger`, `keanu-icon-button`, `keanu-link-button`), the field styles and the choices (`keanu-choice` with `keanu-checkbox`, `keanu-radio` or `keanu-switch`, grouped in `keanu-choices`), the panes of dialogs and sheets (`keanu-sheet`, `keanu-sheet-container`, `keanu-backdrop`), the layout utilities, and the Sass mixins an application uses in its own styles (`app-shell`, `page-content`, `scroll-row`, …). |
| `scss/_surfaces.scss` | The frame and list surfaces every style draws through the tokens of `@keanui/design`: `keanu-shell-header`, `keanu-list-panel` (rows tinted by their status in a style that asks for it), the choice and filter chips (`keanu-chip` with `keanu-button`, `keanu-chip-count`, `keanu-chip-remove`), `keanu-segmented`, and the `glass()` mixin. `_layout.scss` adds `tabs($slide)` and `page-transitions()`. Every value has the classic one as its fallback. |
| `scss/components/_card.scss` | `.keanu-card` reads `data-surface` (panel, raised, glass or floating) and `data-padding` (standard or none). Glass keeps its opaque panel when blur is unavailable or the reader prefers reduced transparency. |
| [`scss/_inputs.scss`](scss/_inputs.scss) | The [13 shared inputs](../ui-inputs/README.md) use the same field frame and the `input-choices`, `input-calendar` and `input-values` partials in Angular, React and HTML. |
| `scss/components/_<name>.scss` | One partial per component of the [manifest](../ui-core/README.md): the root class `keanu-<name>`, the parts `keanu-<name>-<part>`, the state attributes (`data-tone`, `data-surface`, `data-layout`, `data-icons`, `data-width`, `data-keanu-density`, ARIA). |
| `scss/_index.scss` | `styles($layered: false)`: the shared rules, then the components; unlayered by default, or (`$layered: true`) after the order `keanu.base, keanu.components, keanu.utilities`, with the components in `keanu.components`, the layout utilities in `keanu.utilities` and the overlay rules unlayered. |
| `dist/` | `all.css` (every rule, unlayered), `layered.css` (`styles($layered: true)`), `components/<name>.css`. |

## Main flows

### Shared inputs

Include `ui.styles()` once after the brand tokens. The adapters supply the host and field markup. The input family reads `--keanu-input-*` properties such as `--keanu-input-color-focus` and `--keanu-input-control-height`. In the base look and in `quiet` these fields share the height, corner and text size of the native ones. For a dense tool set `--keanu-field-height: 36px`, `--keanu-field-corner: 10px` and `--keanu-field-text: 0.875rem` on the root; a touch screen still gets 44 px. Check [Inputs](http://127.0.0.1:4173/#inputs?lang=en) in both themes and verify that expanded menus and calendars fit the available width.

### An application workspace

Wrap the adapter's Sidebar and a content pane in `keanu-workspace`. Put the
PageHeader first in the pane. These are the same components in
[Angular](../../angular/gallery/src/catalogue/navigation.ts) and
[React](../../react/gallery/src/catalogue/navigation.tsx).

```tsx
<div className="keanu-workspace">
  <PhoneFold className="keanu-workspace-menu">
    <summary><Icon name="menu" /> Work <Icon name="chevron-down" /></summary>
    <Sidebar {...navigation} />
  </PhoneFold>
  <section className="keanu-workspace-body">
    <PageHeader title="Projects" />
    {children}
  </section>
</div>
```

With the [visual presets](../../../design/README.md#visual-style-presets) loaded,
set `data-keanu-style="mac"` on the document root to join both panes into a
window. Changing the style keeps the navigation, selection and actions intact.
The frame follows the width of a folded sidebar. Below 600 px the optional PhoneFold menu starts closed and opens on demand.
Escape returns focus to the summary. Following a sidebar link closes the menu.
The page should focus the new heading after routing. A larger viewport opens the
menu and retains the current destination. Omit the wrapper to always show the
labelled sidebar or omit the sidebar to leave one pane.

Angular uses `<details kPhoneFold class="keanu-workspace-menu">` around
the summary and `keanu-sidebar`. This behaviour works with every preset.

For project rows use `<ul class="keanu-list-panel keanu-records">`. Each list item
can contain an optional local image with class `keanu-record-cover`, a div with
the name and a small reference, and a StatusChip. Tide uses grouped rows and
square covers. Studio applies rules, wide covers and decorative row numbers.
The order, labels and identifiers stay in the application.

### Comparing visual treatments

Keep the same markup and change the root style. In the workspace compare
`expressive` with `fluent` for shape and selection, `linear` with `editorial`
for row height and type, and `spatial` with `ai-native` for layering and focus.
The same assistant can be embedded next to the records with `layout="sidecar"`.
The preset can change the radius on press, the row rhythm, the type of the
reference, the marker and the composer. The shared rules preserve keyboard
focus, the minimum hit area and the reduced motion and transparency settings.

### Selection in Quiet

With the [preset tokens](#examples) loaded, set `data-keanu-style="quiet"` on
the document root. Margine places a 4 px accent mark beside the current sidebar
item, checked table rows and enabled checked choices in a group. Keyboard focus
has its own outline. A standalone choice or switch keeps its natural width.

```html
<fieldset class="keanu-choices">
  <legend class="keanu-choices-legend">Who can read the project?</legend>
  <label class="keanu-choice"><input class="keanu-radio" type="radio" name="access" value="team" checked> My team</label>
  <label class="keanu-choice"><input class="keanu-radio" type="radio" name="access" value="all"> Everyone</label>
</fieldset>
```

In every preset, let status chips grow vertically. Long labels and unbroken
references can wrap inside the available width when the reader enlarges text.

### A component is drawn

1. The application includes the styles once, after the brand's tokens and the design's base: `@include ui.styles();` (or links `@keanui/ui-css/all.css`).
2. An adapter renders the component's root with `keanu-<name>` and its parts with `keanu-<name>-<part>`, and shows its options as state attributes on the root.
3. Where the adapter's primitive draws an element of its own (the CDK's overlay pane and dialog container), the adapter adds our class to it (`keanu-sheet`, `keanu-sheet-container`): a stylesheet never names a framework's attributes or classes, so an upstream rename touches an adapter only.
4. Every value is a `var(--keanu-*)` of the design, so a brand changes them all at once.

### Why the rules are unlayered by default, and the overlay rules always

The design's `base()` is unlayered in every application today; an unlayered rule wins over any layered one, so putting the components in a layer would let `base()` (`a { color }`, the focus ring, the size of `.keanu-icon`) win over them. An application that puts `base()` in `@layer keanu.base` may pass `$layered: true` (or link `layered.css`): the components go in `keanu.components` and the layout utilities in `keanu.utilities`, so its own unlayered rules override both.

The overlay rules (`keanu-sheet`, `keanu-sheet-container`, `keanu-backdrop`, `keanu-tooltip-pane` and the dialog parts) stay unlayered even then. The framework's overlay draws those elements with unlayered styles of its own (the CDK's `.cdk-overlay-pane { max-height: 100% }`, `.cdk-dialog-container { display: block }`, `.cdk-overlay-backdrop-showing { opacity: 1 }`), which would beat any layered rule: a bottom sheet would grow to the full height, its container lose its column, and a closing sheet keep its pointer and its backdrop. The Angular gallery's cascade guard holds the layered build to the computed styles of the unlayered one, on every screen and state, sheets also as they close.

## Scenes and stories

`.keanu-story` on the main element of a page gives each section, a direct child, the same measure and the same space around it. A `.keanu-scene` and a section that holds a `.keanu-area-chart` reach the edges of the page. `.keanu-story-row` puts a headline beside a picture from 860 px.

`.keanu-scene` reads `data-layout` (well, opening, closing or screen). Its ground is `--keanu-scene-color`, the same in both themes. Buttons, a segmented control, a sidebar, a page header and a headline that lie on the light take light ink through `@scope`; a `.keanu-card` or a `.keanu-workspace-body` ends that scope and keeps its own colours. Without the drawing of `@keanui/ui-inputs` the scene shows a still gradient.

## Pages, carousel and consent

The page composition mixins keep the task first at phone widths. A host may set `--keanu-brand-mark-content` to an empty CSS string and supply a monochrome `--keanu-brand-mark-shape` clip path. Without those properties the brand is plain text. The poster carousel aligns controls with its caption when space permits.

Include the shared styles once. The login and courtesy layouts, carousel and consent controls inherit theme and style from the same root as the assistant. They compose the shared surface, typography and control tokens. Keep the optional content behind consent in application code. See the [deployment checklist](../../../docs/research/2026-12/frontend-privacy.md).

## Examples

```scss
@use '@keanui/design/scss/brands/default' as brand;
@use '@keanui/design/scss/brands/styles' as presets;
@use '@keanui/design/scss' as design;
@use '@keanui/ui-css/scss' as ui;   // the same files as '@keanui/ui/scss'
@include brand.tokens();
@include presets.tokens();         // Optional for switching styles at runtime.
@include design.base();
@include ui.styles();
```

```scss
// In cascade layers: the application's own unlayered rules override the components and the utilities.
@include brand.tokens();
@include presets.tokens();
@layer keanu.base {
  @include design.base();
}
@include ui.styles($layered: true);
```

```css
/* From the pager's partial: a class per part, the state as an attribute. */
.keanu-pager[data-layout='minimal'] .keanu-pager-turn { flex: 0 1 auto; }
.keanu-notice[data-tone='success'] { --keanu-notice-ink: var(--keanu-color-success); }
```

## Reference

- No `ng-`, `cdk-`, `mat-` or framework data attribute in any selector; every class starts with `keanu-`; every attribute is ARIA, `data-keanu-*` or a state attribute of the set (`test/selectors.test.ts`).
- Every class a partial styles is a part of its component in the manifest; every component token is declared in its partial (`test/manifest.test.ts`).
- Size budget: `all.css` under 40 kB raw, 8 kB gzipped (today about 36 kB and 6 kB).

## Working on this package

```sh
pnpm --filter ./web/core/ui-css run test    # the selectors and the manifest
pnpm --filter ./web/core/ui-css run build   # dist/all.css, layered.css, components/
```

A new rule goes in the partial of its component, by class and state attribute; a part it needs enters the manifest of `@keanui/ui-core` first. `@keanui/ui`'s style tests (`web/angular/ui/test/*.test.ts`) and the gallery's guards hold the result.
