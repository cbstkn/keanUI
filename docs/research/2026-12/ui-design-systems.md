# Design systems and component libraries with the same UI/UX in Angular and React

Research dossier, 9 December 2026. Baseline read: `design/`, `web/angular/ui/`, `web/angular/gallery/`, `web/react/` (empty) in this repository, and the React frontend of the first adopter (`apps/web`: React 19.3, `@base-ui/react` 1.9.0, Tailwind 4.3, react-hook-form, react-intl, React Compiler).

**How the facts were checked.** Versions, dates and licences were read from the npm registry on 9 December 2026 and are marked (npm). Product facts come from the official pages listed in section 7. The shared web-search budget ran out part-way through, so a few items could not be confirmed on a primary source; each is marked **(unverified)** where it appears. GitHub's API was not reachable from this session, so star counts are not quoted.

---

## 1. Executive summary

1. **No leading design system shares behaviour code between Angular and React, except through web components.** Carbon, Fluent, Spectrum, Primer and Material share tokens, CSS and a written specification, and implement behaviour once per framework. Parity is a contract that tests hold, not a shared runtime.
2. **Zag.js has no Angular adapter.** The official adapters are React, Vue, Solid, Svelte, Preact and vanilla (all 1.49.1, MIT, 7 December 2026, npm). `@zag-js/angular` and `@ark-ui/angular` do not exist on npm. The only Angular wrapper is a one-maintainer community package (`zag-angular` 0.7.0, April 2026, peer Angular 21).
3. **Zag is in the middle of a major version.** Zag 2.0 is at `2.0.0-next.4` (13 November 2026) and Ark UI 6 at `6.0.0-next.0`; the maintainers say there is no date and advise shipping on v5. Ark 6 replaces the `data-scope`/`data-part` attributes that stylesheets target. Building on Zag today means owning an Angular adapter on a moving base.
4. **Both frameworks now have a first-party-grade headless layer.** Angular: `@angular/aria` 22.3.2 (accordion, combobox, grid, listbox, menu, tabs, toolbar, tree, with test harnesses) on top of the CDK. React: Base UI 1.9.0 (MIT, stable since 11 December 2025, about 38 components), which the first adopter already uses and which shadcn/ui made its default in July 2026.
5. **Recommended strategy: contract-first parity.** Share everything that is not framework glue: tokens (`@keanui/design`), component CSS (new `@keanui/ui-css`), our own behaviour logic as plain TypeScript stores (new `@keanui/ui-core`), message catalogues, a component manifest, and the guards. Keep two thin adapters: `@keanui/ui` over Angular Aria and the CDK, `@keanui/ui-react` over Base UI.
6. **Use Zag only as a gap filler, after 2.0 is stable.** Where no equivalent primitive exists on both sides (date picker, date input, file upload, tags input, splitter, tour), one Zag machine driving both frameworks gives parity by construction. That needs a small signals adapter of our own (about 200 lines); decide it with a time-boxed spike.
7. **The gallery approach is now the mainstream one.** Playwright removed its `experimental-ct-*` packages after 1.62 and made component testing "a normal end-to-end test against a small story gallery page" with a built-in `mount` fixture. Keep our gallery; do not adopt Storybook as the test runner.
8. **Add the guard nobody else has: cross-framework parity.** Run the existing guards against a React gallery with the same addresses and states, then compare Angular against React per state: accessibility tree, geometry, computed style, pixels. This replaces most of what Chromatic would sell us.
9. **DTCG is stable but tooling lags.** The Design Tokens format 2025.10 (Format, Color, Resolver) is a stable Community Group report since 28 October 2025, not a W3C standard. Style Dictionary 5.8 says 2025.10 "does not have full support yet". Keep our TypeScript source of truth and its contrast guard; add DTCG export and import as an interchange form.
10. **PrimeNG and PrimeReact are now commercial.** Current releases (PrimeNG 22.1.6, PrimeReact 11.2.4) ship a "PrimeUI License" that needs a licence key and is free only for very small organisations. Do not depend on them; do not copy from them.
11. **Shoelace is retired** (last release 2.20.1, March 2025); Web Awesome 3.15 (MIT core, commercial Pro) replaces it. Web components stay an option for a future "any host" package (mobile web views, home-automation dashboards), not for the core set.
12. **The gap to the leaders is mostly forms, selection, navigation and data.** We have 25 parts, strong on feedback and layout; leaders have 45 to 65. A six-phase plan is in section 4.7; the first phase is the React twin of what exists, because it proves the parity machinery on a small surface.
13. **Assistant-specific components are now a category.** shadcn shipped "AI Elements", "Trace" and "Code Block" in October 2026. The first adopter needs composer, thread, streamed Markdown, citations and tool traces; these belong in a separate package that reads the message schema of `contracts/`.
14. **Licence posture is good.** Everything recommended is MIT, Apache-2.0, BSD-3 or ISC; axe-core is MPL-2.0 and stays a development dependency.

---

## 2. Landscape

### 2.1 Headless behaviour libraries

| Library | Version (npm, Dec 2026) | Licence | Frameworks | Note |
|---|---|---|---|---|
| `@angular/aria` | 22.3.2 | MIT | Angular | 12 patterns, harnesses; peer pins `@angular/cdk` to the exact same version |
| `@angular/cdk` | 22.3.2 | MIT | Angular | overlay, dialog, a11y, menu, listbox, table, virtual scroll, drag-drop, clipboard |
| Base UI (`@base-ui/react`) | 1.9.0 | MIT | React | MUI plus former Radix and Floating UI authors |
| Radix (`radix-ui`) | 1.8.4 | MIT | React | still released weekly; no longer shadcn's default |
| React Aria Components | 1.23.0 | Apache-2.0 | React | deepest accessibility and i18n; over 50 components |
| Zag (`@zag-js/*`) | 1.49.1; 2.0.0-next.4 | MIT | React, Vue, Solid, Svelte, Preact, vanilla | state machines; no Angular |
| Ark UI | 5.40.1; 6.0.0-next.0 | MIT | React, Vue, Solid, Svelte | 52 components on Zag |
| spartan (`@spartan-ng/brain`) | 1.11.3 | MIT | Angular | "brain" headless, "helm" copied Tailwind styles; 1.0 on 24 June 2026 |
| `ng-primitives` | 0.132.0 | Apache-2.0 | Angular | still 0.x |
| Ariakit, Headless UI | 0.4.44, 2.2.10 | MIT | React | smaller sets |

**Angular Aria and the CDK.** Aria arrived as a developer preview with Angular 21 (November 2025) and ships as 22.x since June 2026. Community reports say it became stable with Angular 22; the official overview page labels it "New" and I could not confirm the word "stable" on a primary source **(unverified)**. It supplies directives that carry keyboard handling, ARIA attributes and focus management, and nothing visual:

```ts
import { Toolbar, ToolbarWidget, ToolbarWidgetGroup } from '@angular/aria/toolbar';
// <div ngToolbar aria-label="Text formatting"> <button ngToolbarWidget …>
```

The patterns are autocomplete, combobox, select, multiselect, listbox, menu, menubar, toolbar, accordion, tabs, tree and grid. There is no dialog (the CDK has it), no date picker, no slider, no toast. Recent releases are bug fixes in combobox, menu, tabs, tree and grid, which is what a young library looks like. **Emulate:** the split between a pattern layer and a directive layer, and the `/testing` harness beside each entry point. **Watch:** the exact-version peer on the CDK means Aria and the CDK always move together.

**Base UI.** Stable 1.0 on 11 December 2025 with 35 components; monthly minors since. Drawer became stable in 1.3 (March 2026), OTP Field in 1.6 (June 2026). The entry points on npm today: accordion, alert-dialog, autocomplete, avatar, button, checkbox, checkbox-group, collapsible, combobox, context-menu, dialog, drawer, field, fieldset, form, input, menu, menubar, meter, navigation-menu, number-field, otp-field, popover, preview-card, progress, radio, radio-group, scroll-area, select, separator, slider, switch, tabs, toast, toggle, toggle-group, toolbar, tooltip. Internal "temporal" modules with date-fns and Luxon adapters suggest date components are coming, but none is published. No tree, no table, no file upload.

```tsx
import { Dialog } from '@base-ui/react/dialog';
<Dialog.Root>
  <Dialog.Trigger render={<button className="keanu-button" />}>Open</Dialog.Trigger>
  <Dialog.Portal>
    <Dialog.Backdrop className="keanu-backdrop" />
    <Dialog.Popup className="keanu-dialog"><Dialog.Title>…</Dialog.Title></Dialog.Popup>
  </Dialog.Portal>
</Dialog.Root>
```

**Emulate:** compound parts, the `render` prop for composition, state as `data-*` attributes (`data-open`, `data-starting-style`), a CSP provider for nonce-carrying inline styles. Ark 6 is moving from `asChild` to `render` too, so `render` is the convention to follow in React.

**Radix.** Mature, MIT, still shipping (1.8.4 on 7 December 2026). shadcn's July 2026 note says Radix "remains supported" and "you do not need to migrate". No reason to choose it for new work when the adopter is already on Base UI.

**React Aria and Spectrum 2.** The reference for accessibility depth: behaviour hooks, a components layer, translations in over 30 languages, 13 calendar systems, touch and screen-reader testing. Apache-2.0. `@react-spectrum/s2` 1.9.0 is Adobe's styled layer. It has the best date picker, table, tree and drag-and-drop in React. **Emulate:** its interaction model (press events that unify mouse, touch and keyboard; hover only under a real pointer, which our button styles already do), and `@internationalized/date` (3.12.4, Apache-2.0, framework-free) as the date value type in both frameworks.

**Zag and Ark, evaluated seriously.** A Zag widget has three layers: a machine (`createMachine`), a framework-free `connect(service, normalizeProps)` that returns prop getters, and an adapter that supplies reactivity:

```tsx
const service = useMachine(combobox.machine, { id, collection });
const api = combobox.connect(service, normalizeProps);
<input {...api.getInputProps()} />
```

Since the 1.0 rewrite the machine asks the adapter for its primitives (bindable state, tracked effects, memoised values), so an Angular adapter maps them onto `signal`, `effect` and `computed`. The community wrapper proves the shape:

```ts
const service = useMachine(tooltip.machine, { id: createId() });
this.api = computed(() => tooltip.connect(service, normalizeProps));
// <button [zagIt]="api().getTriggerProps()">
```

What speaks for Zag: one behaviour for both frameworks, and the widest catalogue (52 Ark components including date picker, date input, file upload, tags input, tree view, splitter, tour, colour picker, signature pad, image cropper). What speaks against it as our base: (a) no official Angular adapter, and a prop-spreading directive is foreign to Angular (no template type checking of the spread, listeners added at run time, forms integration still ours); (b) the 2.0 transition is open-ended and changes the attributes stylesheets target; (c) we would give up Angular Aria's harnesses and the CDK overlay that `@keanui/ui` already relies on; (d) the first adopter would have to replace Base UI. **Verdict:** not the keanUI; a gap filler once 2.0 is stable (section 4.4).

**spartan.** The Angular answer to shadcn: `brain` is installed, `helm` is copied into the project as Tailwind classes; 65 components, signals, zoneless-ready, 1.0 in June 2026. **Emulate:** the brain and helm split, which is the split between our adapters and `@keanui/ui-css`. **Avoid as a dependency:** it requires Tailwind 4 and copied code, and our rule is that every pixel comes from `@keanui/design`.

### 2.2 Styled systems and distribution models

**shadcn/ui** (`shadcn` CLI 4.24.1, MIT). Not a package: a registry that copies component source into the project. 2026 milestones: unified `radix-ui` package (February), CLI v4 (March), presets (April), registry validation (May), **Base UI as the default (July)**, private GitHub registries (August), "AI Elements", "Trace" and "Code Block" for Base UI, React Aria and Radix "across all eight styles" (October). **Emulate:** the registry item as a machine-readable description of a component (files, dependencies, tokens) that people and coding agents can read; one visual style rendered over several headless bases, which is our problem in miniature. **Avoid:** copy-in distribution for our core; white-label export and upgrades need versioned packages.

**Angular Material 22.3.2** (MIT). Material 3 through one mixin that emits system tokens as CSS variables, with `light-dark()` colours:

```scss
html { color-scheme: light dark;
  @include mat.theme((color: mat.$violet-palette, typography: Roboto, density: 0)); }
```

Density runs from 0 to -5 in 4 px steps, and the guide itself warns that negative density can hurt accessibility. Overrides go through `mat.theme-overrides` and per-component mixins. The guide does not mention Material 3 Expressive **(its web status is unverified)**. Our decision to use the CDK without Material stands: Material's look cannot become a brand's look without fighting it. **Emulate:** system tokens plus a documented per-component override API; harnesses. `@material/web` (2.5.0, Apache-2.0, Lit) still releases.

**PrimeNG 22.1.6 and PrimeReact 11.2.4.** The licence file in both current packages (read from the published tarballs) is the "PrimeUI License": a Community licence only for organisations under 1 M USD revenue, fewer than 5 developers and 10 employees, renewed yearly, otherwise a paid per-developer licence; "a valid license key is required", checked offline. The MIT lines survive only as PrimeNG 17 LTS and PrimeReact 10.9.9. The idea worth keeping is the shared theme package (`@primeuix/themes`): design-token presets consumed by separately written Angular, React and Vue libraries. That is evidence for shared tokens and CSS with separate behaviour. **Do not depend on it; do not copy from it.**

**Carbon (IBM)**, Apache-2.0. `@carbon/react` 1.122.1 and `@carbon/web-components` 2.69.0 are first-party; `carbon-components-angular` 6.0.1 supports Angular 20 to 22. All three draw on `@carbon/styles` and `@carbon/themes`. This is the closest precedent to our plan: one Sass and token source, a specification, several implementations. **Emulate:** the four themes as token sets, the layer model (a surface knows its level), data-table anatomy, the public accessibility status per component. **Lesson:** the Angular library lagged React for years because parity was a goal and not a gate.

**Fluent 2 (Microsoft)**, MIT. `@fluentui/react-components` 9.75.3 lists 47 React components; `@fluentui/web-components` 3.2.6 (on FAST Element 3) covers 26 of them. No Angular library; Angular teams use the web components. **Emulate:** slots, and the alias-token layer over global tokens.

**Atlassian Design System**, Apache-2.0 on npm (`@atlaskit/button` 25.8.6, `@atlaskit/tokens` 20.15.0). React only. **Emulate:** token names that state intent (`color.background.danger.bold`), lint rules that forbid raw values, and Pragmatic drag and drop (4.0.0, Apache-2.0, framework-free), a candidate for drag and drop on both sides.

**GitHub Primer**, MIT. `@primer/react` 38.48.0, `@primer/primitives` 11.10.1 (tokens), plus server-rendered components elsewhere. **Emulate:** public accessibility acceptance criteria per component, and primitives published as CSS variables and JSON together.

### 2.3 Web components and compile-to-many

| Tool | Version (npm) | Licence | Status |
|---|---|---|---|
| Lit | 3.3.3 | BSD-3-Clause | stable; `@lit/react` 1.0.8 for typed wrappers |
| Web Awesome | 3.15.0 | MIT core, commercial Pro | 3.0 on 28 October 2025 |
| Shoelace | 2.20.1 (March 2025) | MIT | no active development |
| Stencil | 4.45.6; 5.0.0-rc.21 | MIT | v5 near release; generates Angular and React wrappers |
| Mitosis | 0.14.4 | MIT | still 0.x after five years |

**Web components** give one implementation for every host. React 19 closed the old gap: a dashed tag is a custom element, values are set as properties when the element declares them, and custom events bind with an `on` prefix (`onsay-hi`). Angular has always bound properties and events on custom elements. The costs remain: shadow DOM against global brand CSS and `axe`; form participation only through `ElementInternals`; ARIA references that cannot cross shadow roots (a label outside, an input inside); server rendering through declarative shadow DOM; overlays; and texts, which Angular extracts at build time and a custom element cannot offer. Rewriting `@keanui/ui` this way would discard what the gallery has proved. **Use later** for a small `@keanui/elements` (status chip, notice, icon, skeleton, progress: leaves with no form or overlay) when a mobile web view or a home-automation dashboard needs our look without Angular or React. Lit is the right tool for that, in light DOM where possible.

**Mitosis** compiles a static JSX subset to Angular, React, Vue, Svelte, Solid, Qwik, Lit and Stencil. It suits simple presentational components; its Angular output shown in the docs is class properties, not signals, and the plugin documentation is "coming soon". The generated code is not what an Angular or React developer would write or debug. **Avoid.**

### 2.4 Design tokens

**DTCG format 2025.10.** Published 28 October 2025 as a Final Community Group Report: "not a W3C Standard", "considered stable". Three modules. *Format*: files `.tokens` or `.tokens.json`, media type `application/design-tokens+json`; properties `$value`, `$type`, `$description`, `$extensions`, `$deprecated`, group `$extends`; aliases as `"{colors.blue}"` or JSON Pointer `$ref`; types color, dimension, fontFamily, fontWeight, duration, cubicBezier, number, strokeStyle, border, transition, shadow, gradient, typography. *Color*: colours are objects, not strings. *Resolver*: `sets`, `modifiers` with `contexts`, and a `resolutionOrder`, so a brand and a theme are two orthogonal modifiers.

```json
{ "accent": { "$type": "color", "$value": { "colorSpace": "srgb", "components": [0.114, 0.357, 0.247] } },
  "space-4": { "$type": "dimension", "$value": { "value": 16, "unit": "px" } } }
```

Older drafts wrote `"#1d5b3f"` and `"16px"`; many examples online still do.

**Style Dictionary 5.8.0** (Apache-2.0; 4.0 June 2024, 5.0 May 2025). Its own page: first-class DTCG since v4, but "the latest format 2025.10 does not have full support yet", work in progress in v5. **Tokens Studio**: Figma plugin plus a paid platform; Git sync; a setting for "W3C DTCG vs Legacy"; themes are a Pro feature; `@tokens-studio/sd-transforms` 2.0.3 (MIT) bridges to Style Dictionary 5. **Terrazzo** (`@terrazzo/cli` 2.11.0, MIT; successor of the deprecated Cobalt) is DTCG-native. Other useful pieces: `culori` (MIT) for colour maths, `@material/material-color-utilities` and Adobe Leonardo (both Apache-2.0) for generating palettes to a target contrast. `apca-w3` has a restrictive licence and APCA is not part of WCAG 2.2; do not ship it.

### 2.5 Tooling

- **Storybook 11.0** (1 December 2026, MIT): "the shared UI workshop for humans and agents". Agent skills (`write-stories`, `test-stories`, `ui-review`), a headless CLI, typed CSF 4 stories, docgen for React, Vue, Angular, Web Components and Svelte, 29% smaller than v10. One Storybook hosts one framework; two are joined by composition.
- **Chromatic** (SaaS): Free 5,000 snapshots a month, Chrome only; Starter 179 USD for 35,000; Pro 399 USD for 85,000; 0.008 USD per extra snapshot. Our accessibility guard alone visits 1,120 states per run.
- **Playwright 1.65** (Apache-2.0): gallery-based component testing with the built-in `mount` fixture; the page calls it stable. Open-source image comparison: `pixelmatch` 8 (ISC), `odiff-bin` 4.5 (MIT), `@argos-ci/cli` 7.2 (MIT client for a hosted service).
- **axe-core 4.14.1** (MPL-2.0) and `@axe-core/playwright`. Automated rules find a minority of accessibility failures; our contrast, keyboard, target-size and reflow guards already go beyond them.
- **WCAG 2.2**: Recommendation of 5 October 2023, updated 12 December 2024; ISO/IEC 40500:2025 matches it; EN 301 549 (2026) uses it. WCAG 3 is an early draft. **APG** lists 30 patterns.

---

## 3. Concepts and patterns

**Headless and styled.** A headless component owns behaviour (keys, focus, ARIA, open and closed) and draws nothing; a styled one also owns the look. We want headless underneath, because the look must come from a brand.

**Anatomy.** The named parts of a component (a dialog has backdrop, popup, title, description, close). If both frameworks render the same parts with the same class names and state attributes, one stylesheet draws both. Anatomy is the real cross-framework interface.

**State as attributes.** Components expose state in the DOM (`data-state="open"`, `aria-expanded`, `aria-invalid`), and CSS selects on it. No framework-specific styling logic is then needed, and a guard can read the state from outside.

**State machine.** A widget described as named states and the events that move between them. It makes illegal states unrepresentable and can run without a framework. Zag is a library of such machines. A simple observable store is enough for most of our own logic; a machine pays off for widgets with many modes, such as a combobox or date picker.

**Adapter.** The thin layer that connects framework-free logic to a framework: Angular signals and directives, or React hooks.

**Token tiers.** Base tokens (a 4 px grid, a type scale), semantic roles (`accent`, `surface`, `danger`), and component tokens (`--keanu-button-radius`). `@keanui/design` has the first two. The third is the public override surface, to add sparingly.

**Theme, brand, density.** Three independent axes. Theme is light or dark; brand is the client's colours, type, radius and logo; density is spacing. Ours already keep them apart, and a density never changes the type scale, which is stricter than Material.

**Cascade layers.** `@layer` lets a library put all its CSS in a named layer so that an application's own rule wins without specificity fights. Tailwind 4, which the first adopter uses, is built on layers.

**Controlled and uncontrolled.** A component whose value the parent owns, or one that keeps its own. React needs both; Angular expresses the same with `model()` inputs and form integration (`ControlValueAccessor`, and the signal-forms control interface).

**Roving tabindex and active descendant.** The two ways a composite widget (tabs, menu, grid) handles arrow keys: move real focus between items, or keep focus on the container and point at the active item with `aria-activedescendant`. The choice changes what a screen reader says, so both frameworks must make the same one.

**Parity.** Four levels, each needing its own check: the same tokens; the same pixels; the same behaviour (keys, focus, announcements, timing); the same API vocabulary (option names and values).

**Visual regression.** Comparing screenshots against a baseline. Baselines over time catch drift; comparing Angular against React in the same run catches divergence and needs no stored baseline.

---

## 4. Recommended design

### 4.1 Strategy and why

"Same UI/UX" is delivered by five shared things and two thin ones.

| Layer | Shared or per framework | Package |
|---|---|---|
| Tokens, brands, themes, contrast guard, icons | shared | `@keanui/design` (exists) |
| Component CSS, by class and state attribute | shared | `@keanui/ui-css` (new; extracted from `web/angular/ui/scss` and component styles) |
| Our own behaviour: message queue, pager maths, sheet decisions, tooltip timing, formats, variant resolution | shared, plain TypeScript | `@keanui/ui-core` (new) |
| Texts | shared catalogues, ids `keanu.<part>.<text>` | in `@keanui/ui-core` |
| Component manifest: names, options, values, parts, tokens, states | shared | `@keanui/ui-core/manifest` |
| APG widget behaviour | per framework, first-party headless | Angular Aria and CDK; Base UI |
| Components | thin adapters | `@keanui/ui`, `@keanui/ui-react` |
| Guards and parity checks | shared | `@keanui/ui-guards` (extracted from the gallery's `test/`) |
| Galleries | one per framework, same addresses and states | `web/angular/gallery`, `web/react/gallery` |

Why not one shared behaviour runtime for everything: it would mean either Zag (no Angular adapter, mid-rewrite) or web components (forms, ARIA across shadow roots, texts, overlays), and in both cases discarding first-party primitives that each framework team maintains. The APG fixes the behaviour of the standard widgets well enough that two conforming implementations differ only in details, and the parity guard finds those details.

Why not "just wrap two libraries": without shared CSS, a shared manifest and a parity gate, the React side drifts. That is Carbon's Angular history.

### 4.2 `@keanui/ui-css`

Plain CSS built from Sass, in one cascade layer, reading only `var(--keanu-*)`.

```css
@layer keanu.base, keanu.components, keanu.utilities;
@layer keanu.components {
  .keanu-tabs-tab { min-block-size: var(--keanu-target-size); padding-inline: var(--keanu-control-padding-inline); }
  .keanu-tabs-tab[aria-selected='true'] { color: var(--keanu-color-accent); }
  .keanu-dialog[data-keanu-state='closing'] { animation: keanu-fade-out var(--keanu-duration-exit) var(--keanu-easing-exit); }
}
```

Rules:

1. Selectors use `keanu-<component>[-<part>]` classes, ARIA attributes for semantic state, and `data-keanu-*` for the rest. Never a framework's own attributes (`data-open` from Base UI, `ng-*`, `cdk-*`). Each adapter maps its primitive's state onto ours. This also keeps the white-label rename (one name token) working.
2. No Angular view encapsulation for shared styles: Angular components load the same file the React ones do. Entry points: `@keanui/ui-css/all.css`, one file per component, and the Sass mixins that exist today.
3. `@keanui/design/tailwind.css`: a Tailwind 4 `@theme` block that maps our tokens to Tailwind's variables, so an application written in Tailwind uses our spacing and colours. The library itself uses no Tailwind.
4. Component tokens are added only where a brand has asked for the override, and each is listed in the manifest.

### 4.3 `@keanui/ui-core`

No framework imports, no DOM at module load (safe on a server). One reactive primitive that both frameworks read natively:

```ts
export interface Store<T> {
  get(): T;
  subscribe(listener: () => void): () => void;   // useSyncExternalStore-compatible
}
export function createStore<T>(initial: T): Store<T> & { set(next: T | ((v: T) => T)): void };

// Feedback: today's KeanuFeedback and KeanuMessages logic, moved out of Angular
export interface FeedbackState {
  question: FeedbackQuestion | null;
  incidents: readonly FeedbackIncident[];
  outcome: FeedbackOutcome | null;
  folded: number;                                 // messages waiting behind "More messages: N"
}
export interface Feedback extends Store<FeedbackState> {
  success(message: string, undo?: () => void): void;
  report(key: string, incident: FeedbackIncident): void;
  ask(question: FeedbackQuestion): Promise<boolean>;
  dismiss(id: string): void;
  pause(on: boolean): void;
  markAnnounced(id: string): void;
}
export function createFeedback(options?: {
  times?: Partial<MessageTimes>;
  clock?: Clock;                                  // injected, so tests need no real timers
  online?: Store<boolean>;
}): Feedback;

export function pagerModel(input: { page: number; pageSize: number; total: number }): PagerModel;
export function sheetPresentation(kind: 'dialog' | 'side', viewport: { width: number }): 'dialog' | 'side' | 'bottom';
export function swipeOutcome(drag: { distance: number; velocity: number; height: number }): 'close' | 'return';
export function tooltipGroup(options?: { restMs?: number; clock?: Clock }): TooltipGroup;
export function resolveOptions<K extends ComponentName>(
  component: K, own: Partial<OptionsOf<K>>, region: Partial<UiOptions>, app: Partial<UiOptions>): OptionsOf<K>;
export function message(id: MessageId, values?: Record<string, string | number>, locale?: string): string;
```

The manifest is data that both adapters are checked against:

```ts
export interface ComponentManifest {
  name: 'pager' | 'notice' | 'dialog' | /* … */ string;
  parts: readonly string[];                                   // 'root', 'title', 'close'
  options: Record<string, { values: readonly string[]; default: string }>;
  states: readonly string[];                                  // gallery states the guards open
  tokens: readonly string[];                                  // component tokens it reads
  messages: readonly MessageId[];
  apg?: string;                                               // the pattern it follows
  status: { angular: 'stable' | 'preview' | 'missing'; react: 'stable' | 'preview' | 'missing' };
}
export const MANIFEST: readonly ComponentManifest[];
```

The manifest also feeds the gallery playground, the documentation tables and an `llms.txt` for coding agents.

### 4.4 The adapters

**Angular (`@keanui/ui`).** Keep the public API. Internally, services wrap core stores as signals:

```ts
export function toSignal<T>(store: Store<T>): Signal<T>;          // subscribes in an injection context

@Injectable({ providedIn: 'root' })
export class KeanuFeedback {
  private readonly core = createFeedback({ times: inject(KEANU_MESSAGE_TIMES) });
  readonly state = toSignal(this.core);
  success(message: string, undo?: () => void) { this.core.success(message, undo); }
}

@Component({ selector: 'keanu-tabs', hostDirectives: [{ directive: Tabs, inputs: ['selectedTab'] }],
  host: { class: 'keanu-tabs' }, template: '<ng-content />' })
export class KeanuTabs { readonly density = input<Density>(); }
```

Form controls implement `ControlValueAccessor` and the signal-forms control interface, so both form styles work.

**React (`@keanui/ui-react`).** Same names without the selector prefix, same option names and values, compound parts where Base UI has them, `render` for composition, `ref` as a prop (React 19), safe under the React Compiler, and `'use client'` only on interactive entry points.

```tsx
export function useStore<T>(store: Store<T>): T;                  // useSyncExternalStore
export function UiProvider(props: {
  options?: Partial<UiOptions>; locale?: string;
  messages?: Record<MessageId, string>; children: ReactNode }): JSX.Element;

export function Tabs(props: {
  value?: string; defaultValue?: string; onValueChange?: (v: string) => void;
  density?: Density; children: ReactNode }): JSX.Element;         // Base UI Tabs with keanu classes and states
export function useFeedback(): Feedback;
export function Messages(props: { width?: Width; density?: Density; paused?: boolean }): JSX.Element;
export const sheets: {
  openDialog<D, R>(component: ComponentType<SheetProps<D, R>>, data: D, config?: SheetConfig): SheetRef<R>;
  confirm(options: ConfirmationOptions): Promise<boolean | undefined>;
};
```

Texts: Angular keeps `$localize` and the JSON catalogues. React reads the same catalogues through `UiProvider`, formatted with `Intl` only, so the package does not force react-intl on an application. The existing catalogue test (both languages match what the code uses) runs for both adapters.

**The Zag gap filler.** For a widget with no equivalent primitive on both sides, share the machine:

```ts
// web/angular/zag (internal): about 200 lines
export function useMachine<S extends MachineSchema>(machine: Machine<S>, props: Signal<S['props']>): Service<S>;
export const normalizeProps: NormalizeProps<AngularPropTypes>;
@Directive({ selector: '[keanuSpread]' })
export class KeanuSpread { readonly keanuSpread = input.required<Record<string, unknown>>(); }
```

Spike before committing, on the date picker: (1) wait for Zag 2.0 stable; (2) build `keanu-date-picker` in both frameworks on `@zag-js/date-picker` and `@internationalized/date`; (3) accept only if it passes every guard including parity, works zoneless, integrates with both Angular form styles, and the adapter stays under about 300 lines; (4) otherwise write our own date machine in `@keanui/ui-core`, since date maths is framework-free anyway, and render it with per-framework grids. The spread directive stays internal and never becomes public API.

### 4.5 Tokens

Keep `defineBrand()`, the role names and the contrast guard as the source of truth; no translation tool has the guard. Add:

- `keanu-design export --format dtcg`: one `.tokens.json` for base tokens, one per brand and theme, and a `.resolver.json` whose modifiers are `brand` and `theme` (and `density`). Colours as 2025.10 objects.
- `keanu-design import <tokens.json>`: read a DTCG file from Figma or Tokens Studio into a brand file, then run the same validation and contrast guard. A designer's file never reaches production unchecked.
- A third tier of component tokens, each declared in the manifest.
- Later: derive a full role set from one accent colour to a target contrast (the Leonardo approach), so a white-label brand starts from one colour and passes the guard by construction.

### 4.6 Data, forms, dates, charts

- **Tables.** A simple `keanu-table` (semantic table, sort buttons, row selection, a card layout on a phone) as our own component. For the data grid, TanStack Table 9 (`@tanstack/table-core` 9.3.1, MIT, adapters for Angular 19+ and React 18+) with TanStack Virtual: the same column model on both sides, our CSS, APG grid keys from Angular Aria's grid on one side and ours on the other. AG Grid Community (36.3.0, MIT) is the escape hatch for spreadsheet-like screens; its Enterprise edition is commercial and stays a project's own decision.
- **Forms.** Shared: field anatomy and CSS (exists), error-text ids, the rule that an error is announced once. Angular: reactive and signal forms. React: native forms and react-hook-form with zod, as the adopter has. Validation rules shared across frameworks should come from `contracts/` (JSON Schema), not from the UI library.
- **Dates.** `@internationalized/date` as the value type in both; display through `Intl`, as `dateFormatter()` already does.
- **Charts.** Not in the core. A `@keanui/charts` with a framework-free core and two wrappers; ECharts 6.1 (Apache-2.0) with a theme generated from tokens is the default candidate, Unovis 1.8 (Apache-2.0, ships Angular and React wrappers and themes with CSS variables) the alternative. Both need a data-table fallback for accessibility.
- **Rich text, drag and drop, upload.** Tiptap 3 (MIT) for editing; Pragmatic drag and drop for both frameworks; file upload as a Zag gap filler or our own drop zone over native inputs, with Uppy 6 (MIT) only when resumable uploads are needed.

### 4.7 What we are missing, and the phased plan

Today (25 parts): page header, phone fold, scroll row, field styles, dialog, side sheet, bottom sheet, confirmation, question, floating messages, notice, empty state, skeleton, progress, field error, copy feedback, support code, countdown, pager, status chip, date and reference formats, language menu, flag, icon, button, tooltip, density. Leaders: Base UI about 38, Fluent 47, Ark 52, spartan 65.

| Phase | Content | Built on (Angular / React) | Exit |
|---|---|---|---|
| **0. Parity machinery** | `@keanui/ui-core`, `@keanui/ui-css`, manifest, `@keanui/ui-guards`, React gallery shell, parity guard | | Angular gallery passes unchanged after the extraction |
| **1. React twin** | every existing part in React; first adopter's Button, Modal, ConfirmDialog, Toast, Tooltip replaced | CDK / Base UI dialog, drawer, tooltip, toast | every existing state passes all guards and parity in both |
| **2. Forms and selection** | text field (label, hint and error wired), checkbox, radio group, switch, number field, search field, password field, select, combobox and autocomplete, multiselect, slider, toggle group and segmented control, fieldset, form | Aria combobox, listbox; native inputs / Base UI | a sample form passes in both form styles of each framework |
| **3. Navigation and disclosure** | tabs (scroll row becomes its overflow), accordion, collapsible, menu and context menu, popover, breadcrumb, toolbar, stepper, link, avatar, card, command palette | Aria tabs, accordion, menu, toolbar; CDK overlay / Base UI | first adopter's Base UI tabs, menu and search dialog replaced |
| **4. Data** | table, data grid, list with selection, virtual list, tree, filter bar, bulk-action bar, tags and chips, description list | TanStack Table and Virtual; Aria grid, tree / ours | 10,000 rows scroll at 60 fps; grid keyboard guard |
| **5. Dates and files** | calendar, date field, date picker, range picker, time field, file upload and drop zone | Zag spike or our own machine | 13 calendars not required; Gregorian, week start and locale from `Intl` |
| **6. Assistant and extras** | `@keanui/assistant-ui`: composer, thread, streamed Markdown, citation chips, code block, tool trace, attachment previews for image and audio, feedback; then charts, splitter, carousel, tour | ours, on phase 2 to 4 parts | renders the message schema of `contracts/`; passes the sanitisation tests |

Each component enters the manifest first, with its parts, options and states. The work is not done until both frameworks are `stable` there.

### 4.8 How it composes with the other areas

- **Agents and retrieval (Python):** the assistant components render typed message parts (text, citation, tool call, image, audio) defined once in `contracts/` and generated for TypeScript. A new modality is a new part type and a new renderer, not a redesign.
- **Auth UI and shell:** `@keanui/auth-ui` and `@keanui/shell` are built from these parts and get React twins the same way.
- **PWA:** the update prompt and notification settings take tokens from `@keanui/design` and may show through the notice of either adapter.
- **Mobile:** the native token export exists; `@keanui/elements` in Lit is the route for web views.
- **White-label export:** shared CSS with one name token makes the rename simpler than today, because styles stop living inside Angular components.

---

## 5. Testing and evaluation

**How the best projects test.** React Aria: unit tests for every interaction, manual screen-reader passes on a published matrix, and test utilities shipped for users. Angular CDK, Material and Aria: component harnesses (`/testing` entry points). Base UI: jsdom and real-browser tests plus a regression suite of screenshots. Carbon and Primer: Storybook with axe, visual regression, and published accessibility status per component. Playwright itself now documents the gallery pattern we already use.

**Our suite.**

1. **Unit, per package.** `@keanui/ui-core` in plain Node with a fake clock: message ordering and times, pause on focus, announce-once, pager edges, swipe thresholds. These tests replace two framework-specific copies. Adapters: Vitest with the Angular TestBed (exists) and Testing Library for React.
2. **Contract tests.** The manifest against each adapter: every option and value exists, defaults match, every part class is rendered, every message id is used, every component token is read. A missing React option fails the build.
3. **The gallery guards, twice.** Extract `test/gallery.mjs`, `in-page.mjs` and the guard files to `@keanui/ui-guards`, parameterised by base URL. The React gallery (Vite) exposes the same addresses (`/it/sheets`), the same `data-gallery-*` hooks and states, read from one shared screens file. Accessibility (axe, 44 px targets), contrast, keyboard, layout and reflow at three text sizes, interaction states, messages, sheets and sampled engines then hold for React with no new guard code.
4. **The parity guard (new).** For each screen, state and look, open Angular and React side by side and compare: (a) the accessibility tree (roles, names, states), which must be equal; (b) bounding boxes of elements paired by `data-keanu-part`, within 1 px; (c) a fixed list of computed properties (colour, font, padding, radius, shadow), equal; (d) pixels with `odiff` or `pixelmatch`, anti-aliasing tolerated, a diff image written on failure; (e) a scripted key sequence per component, comparing focus order and the announcement log of the live regions. No stored baseline is needed, so it is stable across machines.
5. **Drift over time.** A small committed baseline (one look per screen) from a pinned browser image, updated by a labelled commit. Not Chromatic: the matrix would cost a paid tier, and screenshots would leave our infrastructure.
6. **Harnesses for adopters.** `@keanui/ui/testing` (CDK harness style) and `@keanui/ui-react/testing` (Testing Library helpers) with the same verbs (`dialog.confirm()`, `messages.latest()`), so project tests do not depend on our DOM.
7. **Manual passes** per release: VoiceOver on iOS and macOS, NVDA with Firefox, TalkBack. Record results per component in the manifest. Automated checks cannot hear a double announcement.
8. **Budgets.** Bundle size per component in both frameworks, and interaction latency for the data grid and virtual list.

**Offline CI.** Everything above runs with no network: the galleries are static builds served locally, texts are synthetic, time is the injected clock. For the assistant components, record real streamed responses once as fixture files (chunks with delays) and replay them, so streaming, citations and tool traces are tested without a model.

**Storybook.** Not needed for testing. Worth a later look only as a documentation front end, since version 11's agent skills and docgen target what our manifest also serves. The cheaper path is to publish the gallery and generate `llms.txt` and API tables from the manifest.

---

## 6. Risks, pitfalls, security

- **Licence contamination.** PrimeNG and PrimeReact current lines are commercial with a licence key; Web Awesome Pro, AG Grid Enterprise and Tokens Studio Pro are commercial. Emulate published behaviour (APG) and API shape; never paste source. Record every third-party piece in `THIRD_PARTY_NOTICES.md`, as `design/` already does. Add a CI check that fails on a dependency whose licence field is not on an allow list; "SEE LICENSE IN LICENSE.md" must fail it.
- **Copied-code registries.** shadcn-style registries and agent "skills" put third-party code into a repository without a lockfile entry. Treat a registry as untrusted input: review, pin, no install scripts.
- **Supply chain.** Pin exact versions (the repository already does), allow only reviewed post-install scripts, publish with provenance. `@angular/aria` forces the exact CDK version; upgrade the three Angular packages together.
- **Upstream churn.** Zag 2 and Ark 6 are unreleased; Angular Aria is one year old and still fixing core patterns; Base UI ships a minor a month. Our own class and attribute names (section 4.2) are the firewall: an upstream rename touches an adapter, never a stylesheet or an application.
- **Drift between frameworks.** The main product risk. Mitigation is structural: manifest-first, and a component is released only when parity passes.
- **Untrusted content in the UI.** Assistant output is attacker-influenced text. Render Markdown through an allow-list sanitiser; never `innerHTML` or `dangerouslySetInnerHTML` with model output. Block remote images and auto-loaded links in answers by default, because an image URL can carry data out. Show a link's real host. Render tool arguments and results as text. Citations must come from retrieval metadata, not from URLs the model wrote.
- **Content Security Policy.** Positioning libraries write inline styles; support a nonce (Base UI has a CSP provider, Angular has `CSP_NONCE`) and test both galleries under a strict policy with Trusted Types.
- **Brand files as input.** Already validated (colour syntax, font lists, logo addresses). Apply the same validation to DTCG imports, and keep the contrast guard as the gate. SVG logos and icons must be sanitised or loaded as images, since inline SVG can carry script.
- **Privacy.** Storybook and several CLIs send telemetry by default; visual-testing services receive screenshots. Keep gallery texts synthetic, as they are, and disable telemetry in CI.
- **Accessibility claims.** "WCAG 2.2 AA" holds for the states the guards open. A client-facing statement should name the scope and the manual passes done. EN 301 549 now references WCAG 2.2, so public-sector clients in Europe will ask.
- **Cost.** The guard matrix doubles with React and the parity guard adds a third pass. Shard by screen, run parity on changed components in pull requests and the full matrix nightly, within the Actions budget.
- **Scope.** Sixty components in two frameworks is years of work if each is bespoke. The phases are ordered by what the two real adopters need; a component without an adopter stays a manifest entry marked `missing`.

---

## 7. Sources

Accessed 9 December 2026 unless noted.

1. npm registry metadata (versions, dates, licences, peer dependencies, entry points) for every package cited — https://registry.npmjs.org/
2. PrimeNG 22.1.6 and PrimeReact 11.2.4 `LICENSE.md` from the published packages — https://unpkg.com/primeng@22.1.6/LICENSE.md
3. Zag, introduction (1.49) — https://zagjs.com/overview/introduction
4. Zag, "What is a machine" — https://zagjs.com/overview/whats-a-machine
5. Zag changelog (1.49.1, 7 December 2026) — https://github.com/chakra-ui/zag/blob/main/CHANGELOG.md
6. Ark UI v6 discussion (3 September to 25 November 2026) — https://github.com/chakra-ui/ark/discussions/3997
7. Ark UI component index — https://ark-ui.com/llms.txt
8. `zag-angular` community wrapper — https://github.com/makuko/zag-angular
9. Angular Aria overview — https://angular.dev/guide/aria/overview
10. Angular components releases (22.2.5 to 22.4.0-next.1) — https://github.com/angular/components/releases
11. Angular Material theming guide — https://github.com/angular/components/blob/main/guides/theming.md
12. Base UI releases (1.0.0, 11 December 2025, to 1.9.0, 9 October 2026) — https://base-ui.com/react/overview/releases
13. InfoQ, "MUI releases Base UI 1 with 35 accessible components" (February 2026) — https://www.infoq.com/news/2026/02/baseui-v1-accessible/
14. shadcn/ui changelog — https://ui.shadcn.com/docs/changelog
15. shadcn/ui, "Base UI as the default" (July 2026) — https://ui.shadcn.com/docs/changelog/2026-07-base-ui-default
16. React Aria — https://react-aria.adobe.com/
17. spartan introduction — https://spartan.ng/documentation/introduction
18. Fluent 2 React components — https://fluent2.microsoft.design/components/web/react/
19. Web Awesome documentation (3.15.0) — https://webawesome.com/docs/
20. Font Awesome blog, Web Awesome and Shoelace — https://blog.fontawesome.com/how-does-web-awesome-stack-up-against-shoelace/
21. React, custom HTML elements — https://react.dev/reference/react-dom/components#custom-html-elements
22. Mitosis overview — https://mitosis.builder.io/docs/overview/
23. Stencil introduction (v4.43 docs, v5 preview) — https://stenciljs.com/docs/introduction
24. Design Tokens specification 2025.10 (28 October 2025) — https://www.designtokens.org/tr/2025.10/
25. Design Tokens Format module — https://www.designtokens.org/tr/2025.10/format/
26. Design Tokens Resolver module — https://www.designtokens.org/tr/2025.10/resolver/
27. W3C community group announcement (28 October 2025) — https://www.w3.org/community/design-tokens/2025/10/28/design-tokens-specification-reaches-first-stable-version/
28. Style Dictionary, DTCG support — https://styledictionary.com/info/dtcg/
29. Tokens Studio documentation — https://docs.tokens.studio/
30. Storybook 11 announcement (1 December 2026) — https://storybook.js.org/blog/storybook-11/
31. Playwright, component testing (gallery and `mount`) — https://playwright.dev/docs/test-components
32. Chromatic pricing — https://www.chromatic.com/pricing
33. W3C WAI, WCAG overview (updated 17 September 2026) — https://www.w3.org/WAI/standards-guidelines/wcag/
34. WAI-ARIA Authoring Practices, patterns — https://www.w3.org/WAI/ARIA/apg/patterns/
35. Secondary, used only for the Angular Aria stability claim (unverified on a primary source): https://angular.love/angular-aria-a-new-standard-for-building-accessible-components and https://github.com/angular-schule/website-articles/blob/main/blog/2026-06-angular22/README.md

**Not verified on a primary source** (search budget exhausted): whether Angular officially labels `@angular/aria` stable; the web status of Material 3 Expressive; TanStack Table 9's feature list beyond its npm metadata; the current state of React Aria's 2026 releases; star counts and commit activity for any repository. Carbon, Atlassian and Primer details beyond npm metadata are from general knowledge up to mid-2026.
