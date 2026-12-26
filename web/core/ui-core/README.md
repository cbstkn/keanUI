# `@keanui/ui-core`

![The Angular adapter wraps the stores as signals and the React adapter reads them with useSyncExternalStore. Both use the shared formatters and are checked against the manifest.](docs/overview.svg)

The framework-free part of the UI components: what `@keanui/ui` (Angular) and `@keanui/ui-react` (wave 2b) share besides their styles. Plain TypeScript stores and functions, no framework import, no DOM at module load and no runtime dependency, so the same logic runs under Angular, under React and on a server. Its tests run in plain Node with a manual clock and replace the Angular copies of the same logic.

**Status:** unreleased · **Version:** 0.0.0 · **Used by:** [`@keanui/ui`](../../angular/ui/README.md) · **Research:** [ui-design-systems, 4.3](../../../docs/research/2026-12/ui-design-systems.md)

## The parts

| Part | What it does |
|---|---|
| [`data.ts`](docs/data.md) | Search a data table, change typed filters, debounce autocomplete and validate, cancel or retry uploads. |
| `interactions.ts` | Use `createPreferences(key, initial, valid)` with a storage factory, `createTheme(initial)` with an attribute target, and `createDragDrop(items)` for reordering. Both `connect` calls return cleanup functions. Validate stored JSON and store only non-sensitive preferences. `hotkeyOf` translates Ctrl or Command combinations outside editors. |
| `store.ts` | `createStore(initial)` and `mapStore(source, select)`: `get()` and `subscribe(listener)`, the contract of React's `useSyncExternalStore`; a value equal to the current one (`Object.is`) changes nothing. |
| `clock.ts` | `Clock` (`now`, `setTimeout` returning its cancel), `systemClock`, and `manualClock()` for tests (`advance(ms)` runs what falls due, in order). |
| `feedback.ts` | `createFeedback()`: the messages of the application as one store (`FeedbackState`): outcomes in order, one incident per kind, a question that waits; `success`, `report`, `ask`, `answer`, `postpone`, `markAnnounced`, `recovered`, `clear`… and the selectors `currentOutcome`, `shownIncidents`, `currentQuestion`, `isReported`, `isAnnounced`. |
| `messages.ts` | How the floating messages behave without a page: `messageOrder`, `foldedMessages` (two open on a phone), `timedMessages` with `MESSAGE_TIMES`, `messageTimers(clock)` (each from when it first showed, stopped while a reader is on one), `nextWords` for a live region that must say the same words again. |
| `pager.ts` | `pagerModel({ page, pageSize, total, sizes })`: the range, the count, the pages to list (up to `LISTED_PAGES`), whether it shows; `pageAfterResize`, `typedPage`. |
| `sheets.ts` | `sheetPresentation(kind, viewport)` (a bottom sheet below 600 px), `DIALOG_WIDTHS`, `SIDE_SHEET_WIDTHS`, `sheetWidth`, `PHONE_QUERY`; `releaseSpeed` and `swipeOutcome` for the swipe that closes a bottom sheet. |
| `tooltip.ts` | `tooltipGroup()`: one tooltip at a time, the next at once while warm, only a key that moves the focus counts as the keyboard's; `TOOLTIP_TIMES`. |
| `variants.ts` | `CARD_SURFACES` and `CARD_PADDINGS` supply the card options to the manifest and the gallery. `WIDTHS`, `ICONS`, `DENSITIES`, `UiOptions`, and the order a choice is made in: `chosenIcons`, `chosenDensity`. |
| `format.ts` | `dateFormatter` and `formatDate` for dates and instants, and `formatReference` and `isUuid` for readable references. The adapters provide the locale, time zone and localized labels. |
| `catalogue.ts`, `i18n/` | The Italian and English catalogues (`keanu.<part>.<text>`), `CATALOGUES`, `MESSAGE_IDS`, and `message(id, values, locale, overrides)`, through `Intl` only. Angular compiles the same texts through `$localize`. |
| `manifest.ts` (`@keanui/ui-core/manifest`) | `MANIFEST`: each component's parts (and those no rule styles, `unstyled`), options with their values, default and the attribute that shows them (`data-tone`), the classes and attributes of its states (`keanu-sheet-closing`, `data-more-start`), the looks an application gives it (`keanu-button-primary`), the components it holds, who writes its classes (the adapter, or the application's markup for the fields), the gallery states the guards open, its tokens, texts, APG pattern and status per framework; `SHARED_CLASSES`, `FRAME_SCREENS`, `partClass`, `manifestOf`. |

## Main flows

### A message of the application

![An operation calls the store; the adapter is told of the new state; the order and the folding say what shows; each message gets its time on the clock; when the time is up the store dismisses it; a reader on a message stops the time](docs/feedback.svg)

1. An operation calls the store: `success(message, undo?)`, `report(key, incident)` or `ask(question)`. Each change makes a new `FeedbackState`, so `Object.is` tells an adapter whether anything changed.
2. The adapter is told (`subscribe`) and reads each part on its own (outcomes, reports, questions), so marking a failure as said leaves the readers of the others alone.
3. `messageOrder` and `foldedMessages` say what floats, in which order, and what a phone folds.
4. `timedMessages` gives each message its time (`MESSAGE_TIMES`: 6, 10, 8 and 10 seconds); `messageTimers(clock).update(timed, stopped)` sets the timers, each counted from when the message first showed.
5. When a time is up the message leaves through the store (`dismiss`, `dismissOutcome`); while the pointer or the focus is on a message, or the application pauses, no timer runs and each message has its whole time again afterwards.

### The manifest checks an adapter

The manifest includes the 13 [shared inputs](../ui-inputs/README.md). Their DOM and keyboard handling live in `@keanui/ui-inputs`. For local option filtering use `Combobox`. For asynchronous lookups use [`createAutocomplete`](docs/data.md) in the application and supply a loader that respects cancellation.

1. A component enters `MANIFEST` with its parts, options and states before either adapter builds it.
2. `@keanui/ui`'s tests render each component, set each option to each value and read the attribute the manifest names (`src/manifest.spec.ts`), and read its sources for every part class, state class, state attribute and text (`test/manifest.test.ts`).
3. `@keanui/ui-css`'s tests hold the stylesheet to the manifest both ways: every class it styles is a part, a state class, a look or a shared class, and each of those has a rule (but the `unstyled` parts); every attribute it reads is ARIA, an option's or a state's; every token is declared.
4. `@keanui/ui-guards`' tests hold the states the manifest names to the screens and states the guards open, and every one of those to a component or to `FRAME_SCREENS`.

## Steps and area charts

`stepIndex` and `stepKey` hold the choice and the keyboard of `keanu-steps`. `areaChart(points, shape)` gives the paths of a `keanu-area-chart` and at most four labels for its axis. `SCENE_LAYOUTS`, `HEADLINE_SIZES`, `HEADLINE_ALIGNS`, `HEADLINE_LEVELS` and `AREA_SHAPES` list the options of the new parts.

## Pages, carousel and consent

The manifest records the shared page header and password field. The carousel layouts are `compact` for thumbnails, `feature` for a landscape and `poster` for taller artwork. All share the same index, gestures and local path policy.

Both adapters share login credentials, page copy, recovery statuses and carousel image checks. `createConsent` initially enables no optional services. Configure a policy version and supported purposes, then use `gate` with a cleanup function for each service. Only an injected storage adapter can persist decisions. See the [deployment checklist](../../../docs/research/2026-12/frontend-privacy.md).

## Examples

From the tests (`test/*.test.ts`):

```ts
const model = pagerModel({ page: 1, pageSize: 25, total: 143, sizes: [10, 25, 50, 100] });
model.range;   // { kind: 'range', first: 26, last: 50, total: 143 }
model.count;   // 6
pageAfterResize(2, 25, 10);   // 5: the first result stays in view
typedPage('99', 0, 6);        // 5: past the end, the last page

sheetPresentation('side', { width: 320 });                 // 'bottom'
swipeOutcome({ distance: 16, velocity: 0.5, height: 600 });  // 'close': a flick

const clock = manualClock();
const timers = messageTimers(clock);
timers.update([{ key: outcome, time: 6000, leave }], false);
clock.advance(6000);   // leave() has run

message('keanu.pager.of', { COUNT: 1234 }, 'en-GB');   // 'of 1,234'
```

## Reference

- No runtime dependency. Size budget: under 8 kB minified and gzipped for the whole entry point (today about 4 kB), the catalogues included.
- Every store follows the `useSyncExternalStore` contract: `get()` returns the same value until a change.
- Option defaults in the manifest: `''` means none of its own (the region's, the application's, then the brand's or the component's).
- The adapters supply their localization to the shared formatters. They also handle the live regions that say a failure once (which region speaks is read from the page; whether it was said is `markAnnounced`/`isAnnounced` here), the wiring of the framework's overlay and dialog, focus and click-through, the clipboard, and the scroll row's measuring.
- `createFeedback({ supportCodePrefix })` differs from the plan's sketch (`times`, `clock`, `online`): the store holds only what was reported, so it stays the same under any timing. How long each message stays belongs to whoever shows the messages (`timedMessages` with `MESSAGE_TIMES`, `messageTimers(clock)`), and the connection is an adapter's input (`connection` of `messages`), read from the browser where the framework runs.
- The selectors `isReported(state, code, message)` and `isAnnounced(state, code)` answer from a snapshot of the state, so an adapter reads them through its own reactivity (Angular's signals) and a component that asks re-renders when the answer changes.

## Working on this package

```sh
pnpm --filter ./web/core/ui-core run test        # Node's test runner, coverage at least 90 % (100 % of lines today)
pnpm --filter ./web/core/ui-core run typecheck
pnpm --filter ./web/core/ui-core run build       # dist/, read by @keanui/ui
```

A text is added to `i18n/messages.en.json` and `messages.it.json` together, and to the component in `MANIFEST`. A component enters `MANIFEST` first; then both adapters.
