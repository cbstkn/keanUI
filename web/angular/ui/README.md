# `@keanui/ui`

![The application reports to the feedback service, opens dialogs with the sheets service and translates with the catalogues; the parts of the package read the tokens and icons of @keanui/design and open their overlays with the Angular CDK](docs/overview.svg)

The core Angular components of an application, mobile first and brandable: page header and phone fold, scroll row, field styles and page widths, dialogs, side sheets and bottom sheets, confirmation and question, floating messages and notices, empty states, skeleton and progress, field error, copy feedback and support code, pager, status chip, date and reference formats, and the language menu. They are designed for a 320 px phone first, with 44 px targets and WCAG 2.2 AA. Every colour, size and font comes from the custom properties of [`@keanui/design`](../../../design/README.md), so a brand changes them all at once. Every text a reader sees is an Angular i18n message, shipped in Italian and English. The package leaves out the shell around the pages (`@keanui/shell`, later), the sign-in screens (`@keanui/auth-ui`, phase 3) and everything about a project's own domain.

**Status:** unreleased · **Version:** 0.0.0 · **Built on:** [`@keanui/ui-core`](../../core/ui-core/README.md) (the feedback store, the messages' timers, the pager, the sheets, the swipe, the tooltip group, the variants; the component manifest it is checked against) and [`@keanui/ui-css`](../../core/ui-css/README.md) (every style) · **Used by:** the [component gallery](../gallery/README.md), which shows every component in every state and holds them to the layout and accessibility guards

## Angular template migration

Keep your existing imports from `@keanui/ui`. Use the short attribute on a native host and close the host explicitly. Legacy selectors still work, so you can migrate one template at a time. If your application styles or tests target a custom tag, switch those selectors to a shared class such as `.keanu-table` or an application-owned hook when changing the tag.

| Import | Previous template | Preferred template |
| --- | --- | --- |
| `KeanuButton` | `<button keanuButton class="keanu-button-primary">Save</button>` | `<button kButton variant="primary">Save</button>` |
| `KeanuCard` | `<article keanuCard>…</article>` | `<article kCard>…</article>` |
| `KeanuTable` | `<keanu-table … />` | `<div kTable …></div>` |
| `KeanuCell` | `<ng-template keanuCell="status" let-row>…</ng-template>` | `<ng-template kCell="status" let-row>…</ng-template>` |
| `KeanuStatusChip` | `<keanu-status-chip tone="positive">Active</keanu-status-chip>` | `<span kStatusChip tone="positive">Active</span>` |
| `KeanuSelect` | `<keanu-select … />` | `<div kSelect …></div>` |
| `KeanuField` | `[keanuField]="messages"` | `[kField]="messages"` |

Use `kButton` on a native button or link. Native submit, disabled and navigation semantics stay with the host. Set `type="button"` for a non-submit action in a form. The exported `ButtonVariant` type accepts `secondary` (default), `primary`, `danger` and `plain`. Replace old colour classes with `variant` when migrating. Keep `icons` and `density` independent.

```html
<button type="button" kButton variant="primary" icon="add">New project</button>
<a kButton href="/projects" variant="plain">All projects</a>
```

A responsive table renders a grid, mobile cards and a pager. Use a `div` so they can be siblings. The table owns the native `table` and its accessible caption. Set `phone: 'detail'` on columns whose custom cells should also appear in cards. Project selection actions with `kTableActions`. The selection bar also accepts `keanuTableActions`.

```html
<div kTable label="Projects" [rows]="rows" [columns]="columns" [rowKey]="key">
  <ng-template kCell="status" let-row>{{ row.status }}</ng-template>
  <button type="button" kButton kTableActions (click)="archive()">Archive</button>
</div>
```

The [table spec](src/table/table.spec.ts) exercises both forms. The catalogue guide lists the exact host for every example in `components[id].adapters.angular.files.html`. Use the corresponding `files.ts` for imports and state. Pure HTML uses the separate [Web Components subset](../../elements/README.md). React and the shared CSS class names are unchanged.

## The parts

| Part | What it does |
|---|---|
| Card (`src/card`) | Import `KeanuCard` and use `<article kCard surface="raised">…</article>`. The directive preserves its host and its semantics. The default `panel` has standard padding. Use `padding="none"` for edge-to-edge content or `surface="glass"` for a frosted panel where the style and browser permit it. |
| Layout (`src/layout`, `@keanui/ui-css`'s `_layout.scss`) | `kPageHeader`: the title of a screen and its actions, one line on a phone where the title keeps 8em beside them, the actions under it otherwise. `details[kPhoneFold]`: a disclosure only a phone folds. `[kScrollRow]`: a row of tabs that fades only the ends that hide more, with scroll buttons at those ends for a mouse. Sass mixins for the application's own styles: `app-shell`, `page-content`, `scroll-area`, `visually-hidden`, `phone-fold`, `scroll-row`, `term-list`. |
| Fields (`@keanui/ui-css`'s `_fields.scss`) | The field styles of an application's forms, in `styles()`: `.keanu-field` (a label, its control, a hint `.keanu-field-hint` or an error `[kFieldError]`), `.keanu-input`, `.keanu-select` (its own chevron), `.keanu-textarea` (grows with its text where the browser has `field-sizing`); an edge of 3:1, a 44 px target, the whole width of the field, a thicker danger edge with `aria-invalid="true"`, a quieter look when disabled, the focus ring, and at least the root text size on a touch screen. The choices: `.keanu-checkbox`, `.keanu-radio` and `.keanu-switch` (`role="switch"`, a setting that applies at once) on the application's own inputs, drawn from tokens (an edge of 3:1, the accent when chosen, a bar when mixed), inside a `<label class="keanu-choice">` that is the 44 px target, and grouped under their question in `<fieldset class="keanu-choices">` with a `.keanu-choices-legend`. |
| Dialogs and sheets (`src/sheet`) | `KeanuSheets` opens components with the CDK dialog: a centred dialog, a side sheet, and on a phone always a bottom sheet; `confirm()` asks before an operation with lasting effects. `kDialogHeader` (the title and a close button), `kDialogTitle`, `kDialogContent`, `kDialogActions` and `kDialogClose` lay them out. Each leaves with an exit animation; a bottom sheet is swiped down by its handle. |
| Feedback (`src/feedback`) | `KeanuFeedback` holds the messages of the application across navigation: outcomes, incidents, a question. `kMessages` floats them over the page, each on its own time; `kNotice` shows one in a page; `kQuestion`, `kCountdown`, `kSupportCode`, `kCopyFeedback` and `button[kPreventClickThrough]` go with them. |
| States of a region (`src/states`) | `kEmptyState` (why a list is empty; its heading at the level of its place, `headingLevel` 2 to 4), `kSkeleton`, `kProgress` (drawn alike in every engine, with its percentage where asked), `[kFieldError]`. |
| Lists and formats (`src/pagination`, `src/status`, `src/format`) | `kPager`, `kStatusChip`, the `keanuDate` and `keanuReference` pipes with `dateFormatter()` and `displayReference()`. |
| Languages (`src/i18n`) | `kLanguageMenu` with `kFlag`, for the languages the package ships (`KEANU_LANGUAGES`: Italian, English). |
| Icon (`src/icon`) | `kIcon`: an icon of the `@keanui/design` set, inline, in the colour of the text. |
| Variants (`src/variants`, `src/button`) | The options of the components, with one vocabulary (width, density, icons, layout): `[kDensity]` for a region, `button[kButton]` with an icon, `[kTooltip]` for the name of an icon-only control, `provideKeanuUi()` for the defaults of an application. [Variants](#variants). |
| Catalogues (`i18n/`, from [`@keanui/ui-core`](../../core/ui-core/README.md)) | `messages.en.json` (the source texts) and `messages.it.json`, ids `keanu.<part>.<text>`, kept in `@keanui/ui-core` and shipped here. A test holds both to what the Angular extractor finds in the code. |
| Styles (`@keanui/ui/scss`, `css/ui.css`: the sources of [`@keanui/ui-css`](../../core/ui-css/README.md), shipped with the package) | Angular and React load the same visual rules. Only Angular-specific layout rules live in the component SCSS. Each component's element has its class (`keanu-pager`, `keanu-notice`, …) and its parts `keanu-<component>-<part>`, its options as state attributes. Besides the components: the buttons (`keanu-button` with `-primary` or `-danger`, `keanu-icon-button`, `keanu-link-button`: a hover tint only under a pointer that can rest, `@media (hover: hover)`, so a tap leaves none, and a deeper pressed state, `:active`, for every kind), the panes of dialogs and sheets, which render in the CDK overlay, and the layout utilities. |

## Main flows

### A message of the application

![An operation reports to KeanuFeedback; keanu-messages reads it, starts a time for each message, shows it and says it once through its two live regions, records it as said; the place that failed asks whether it was said, and asks the messages to say it; the reader closes, undoes or answers](docs/messages.svg)

1. An operation calls `KeanuFeedback`: `success(message, undo?)` for its outcome, `report(key, incident)` for a failure, `ask(question)` for a question that waits.
2. `kMessages`, placed once near the top of the application, floats them under `--keanu-messages-top`: the question first, then the incidents (one per kind), then the outcome on screen (one at a time, in order). Nothing moves the layout. The stack never leaves the viewport: past its height (twice the text size, a short window) it scrolls inside itself, and a scroll that reaches its end does not move the page. On a phone two messages are open at most; the others wait behind "More messages: N", which opens them. In a narrow column (large text on a phone) a message puts its icon above its words.
3. Each message has its own time: 6 seconds for an outcome, 10 with a way to undo it, 8 for a warning, 10 for an error (`KEANU_MESSAGE_TIMES`). A warning with a retry time stays until its countdown ends. The time stops while the pointer or the focus is on a message, and while the application sets `paused`; a message a phone folds starts its time when it shows.
4. Everything is said by two live regions of `kMessages` that are in the page from the start (a region inserted with its words is often not said): an error at once, an outcome, a warning, the question and a lost connection politely. Each is said once, when it arrives, and only while no modal sheet hides the page; the same words again are said again. An incident said is recorded as said (`markAnnounced`).
5. The close button or Escape dismisses what is on screen and answers an open question with its second answer; a dialog or a menu that is open keeps Escape for itself (a tooltip does not). A message leaves with a short movement, at once with reduced motion. Closed, undone or answered from the keyboard, it gives the focus to the message that takes its place (or the one before), else back to where the focus was before the messages; never to the page's body.
6. In the page, `kNotice` with the incident's support code shows only its actions while the message floats, then the failure itself, without saying it a second time. A notice that appears in a page where `kMessages` is placed asks its regions to say it (`KeanuVoice`), and has no live region of its own, so it is said when it appears, on a page that loads with it too (`[announce]="false"` keeps a notice that is part of the page quiet); in a dialog, or without `kMessages`, it is a live region itself.

When the connection drops, the messages say so (unless `connection` is off); back online, the notice and the incidents of kind `network` go.

### A dialog or a sheet

1. A click handler calls `KeanuSheets`: `openDialog(component, data)`, `openSideSheet(component, data)`, `confirm(options)` or `open(component, config)`.
2. From 600 px up it opens as asked: a 520 px centred dialog, or a sheet at the right edge (480 px, the full height), and its first control takes the focus (past the close button of a `kDialogHeader`). On a phone (`isPhone()`) every one opens as a bottom sheet with the same data and result; the sheet itself takes the focus, so the keyboard covers nothing before it is read. A caller's `autoFocus` wins on both.
3. The CDK dialog traps the focus, closes on Escape, on the backdrop and on the header's close button (with no result), hides the page from assistive technology, and labels the dialog with its `kDialogTitle`. A bottom sheet also closes with a swipe down its handle or its title, past a third of its height or flicked; short of that it goes back.
4. Closing, the pane takes the class `keanu-sheet-closing`: it slides or fades out on `--keanu-easing-exit` while the backdrop fades, and the CDK closes it when the animation ends, with the result and the focus return of the first request (anything asked meanwhile is ignored). With reduced motion it closes at once.
5. The caller reads the result from `ref.closed`. A confirmation closes with `true`, `false` or nothing; its cancel button has the focus, and `kPreventClickThrough` keeps a repeated tap from reaching the page below.

## Variants

Options on the same component, which a project chooses and can try in the [gallery's playground](../gallery/README.md). The names and values are a proposal, not yet a decision, and may change before the first release. Each is an input whose default keeps the component as it was; a component's own input wins over the one around it (a page header for its buttons, a region for the density), which wins over the application's (`provideKeanuUi`).

| Variant | Values (default first) | Components |
|---|---|---|
| `width` | `regular`, `narrow`, `wide` | dialog (520, 400, 720 px), side sheet (480, 360, 720 px), the column of the floating messages (34, 22, 48 rem); never wider than the window |
| `variant` | `secondary` (default), `primary`, `plain`, `danger` | `kButton` on a button or link |
| `density` | the brand's, `compact`, `standard`, `comfortable` (the densities of `@keanui/design`) | page header, notice, floating messages, empty state, status chip, pager, `kButton`, any region (`[kDensity]`), dialogs and sheets (`density` in the configuration). It sets the paddings of the buttons and fields inside and the component's own spacing; no density makes a target smaller than 44 px |
| `icons` | per component: `none`, `leading`, `only` | `kButton` and the actions of a page header (`leading`), status chip (`none`), pager (`only`: arrows; `leading`: arrows and words; `none`: words), language menu (`leading`), notice and empty state (`leading`, or `none`; they keep their words, so `only` draws the icon before them) |
| `layout` | page header `inline`, `stacked`; pager `full`, `minimal` | `stacked` puts the actions under the title; `minimal` keeps previous and next only, beside the range |
| with or without | notice `heading`; empty state icon (`icons`) and action (what goes inside); language menu `flags` (on by default) | |

**A density never changes the type scale**: it sets paddings, gaps and row heights, never a font size. The text a reader needs does not shrink because a screen is denser; a denser screen shows more by taking less room around the words, and a reader who needs larger text sets it once, in the browser or the phone, where every density follows it.

**Icon only** always keeps a name: the words stay in the control for assistive technology, and `KeanuTooltip` shows them under it while a mouse pointer rests on it or the keyboard focuses it (WCAG 1.4.13: it stays while the pointer moves onto it, Escape dismisses it, a tap shows nothing). A pointer rests 300 ms before it shows, so one passing over shows nothing; while a tooltip shows, or a moment after, the next shows at once, one at a time. The keyboard's focus shows it at once, after a key that moves the focus (Tab, the arrows): a focus a script gives back after Escape or Enter, as a closing menu or dialog does, shows nothing. The tooltip is hidden from assistive technology, so the name is never read twice. The pager's arrows, a notice's close button and a status chip with `icons="only"` (which only then takes the focus) show it too.

**Width:**

```ts
sheets.openDialog(ArchiveDialog, { name: 'North' }, { width: 'narrow' });   // 400 px from 600 px up; a bottom sheet on a phone
sheets.openSideSheet(PlaceSheet, { id: 's-1' }, { width: 'wide' });         // 720 px at the right edge
```

```html
<div kMessages width="narrow"></div>
```

**Density** ([spec](src/variants/density.spec.ts)):

```html
<div kPageHeader title="Projects" density="compact">…</div>
<form kDensity="comfortable">…</form>
```

```ts
sheets.openSideSheet(PlaceSheet, { id: 's-1' }, { density: 'compact' });
```

**Icons:**

```html
<button type="button" kButton icon="add">New project</button>                         <!-- icon and words -->
<button type="button" kButton icon="add" icons="only">New project</button>            <!-- icon, the words in a tooltip -->
<div kPageHeader title="Projects" icons="only">
  <button type="button" kButton icon="filter">Filters</button>
  <button type="button" kButton variant="primary" icon="add">New project</button>
</div>
<span kStatusChip tone="positive" icons="leading">Approved</span>
<div kPager label="Pages of the items" [(page)]="page" [(size)]="size" [total]="total" icons="none"></div>
<span kLanguageMenu icons="only"></span>
<span kLanguageMenu [flags]="false"></span>                                                  <!-- the names without flags -->
<div kNotice tone="info" message="The list is up to date." icons="none"></div>
<div kEmptyState kind="no-data" icons="none"></div>
<button type="button" class="keanu-icon-button" aria-label="Search" kTooltip><span kIcon name="search"></span></button>
```

**Layout, with or without:**

```html
<div kPageHeader title="Projects" description="Every project of the team." layout="stacked">…</div>
<div kPageHeader title="Projects" context="North / Sample" description="Every project of the team." phoneDetails>…</div>
<div kPager label="Pages of the items" [(page)]="page" [(size)]="size" [total]="total" layout="minimal"></div>
<div kNotice tone="warning" heading="Import incomplete" message="Two rows were not saved."></div>
<div kEmptyState kind="first-use" icons="none"></div>   <!-- no icon, no action: nothing inside -->
```

**The defaults of an application:**

```ts
bootstrapApplication(App, { providers: [provideKeanuUi({ density: 'compact', icons: 'only', width: 'wide' })] });
```

## Pages that tell something

Put `class="keanu-story"` on `main` and give each section one direct child: a `kScene`, a `kHeadline` with what it introduces, `kSteps` or a `kAreaChart`.

```html
<main class="keanu-story">
  <section kScene layout="opening" live>
    <div kHeadline size="display" align="center" [level]="1" heading="Every order in one place." quiet="And you always know the next."></div>
    <article kCard surface="floating"><div kTable label="Orders" [rows]="orders" [columns]="columns" [rowKey]="key"></div></article>
  </section>
  <section>
    <div kHeadline heading="The month," quiet="without opening a spreadsheet."></div>
    <div kAreaChart label="Received in December" [points]="points"></div>
  </section>
</main>
```

For an application, `<section kScene layout="screen">` goes around a `keanu-workspace`. See the whole page in the catalogue at `#scene`.

## Pages, carousel and consent

Project a `kCarousel` with `layout="poster"` inside `kLoginPage` for a collection beside the task on wide screens. Omit the child for a standalone card. Project `kSupportCode` inside `kCourtesyPage` when a safe incident reference is available. Both pages use `KeanuPageHeader`. For a password elsewhere, project one native password input into `kPasswordField` and supply translated `showLabel` and `hideLabel`. Put validation and autocomplete on the input.

Import `KeanuLoginPage` and bind `(signIn)` to the host authentication service. Supply translated copy. Use `KeanuCourtesyPage` for 403, 404, 500, 503 or offline recovery. Both compose the shared card and controls. `KeanuCarousel` supports manual navigation and local images. Pass one `createConsent` controller to `KeanuConsent` and register optional services with its gates. See the [deployment checklist](../../../docs/research/2026-12/frontend-privacy.md).

## Examples

Import the standalone components used in each template. The catalogue provides matching `example.html` and `example.ts` files.

Set-up, in the application's global Sass:

```scss
@use '@keanui/design/scss/brands/harbor' as brand;
@use '@keanui/design/scss' as design;
@use '@keanui/ui/scss' as ui;
@include brand.tokens();
@include design.base();
@include ui.styles();
```

Add `@angular/cdk/overlay-prebuilt.css` to the styles. Without Sass: `"styles": ["@angular/cdk/overlay-prebuilt.css", "@keanui/design/css/harbor.css", "@keanui/design/css/base.css", "@keanui/ui/css/ui.css"]`. Translations: list `node_modules/@keanui/ui/i18n/messages.<locale>.json` in `i18n.locales.<locale>.translation` of `angular.json`, beside the application's own files, or load them at run time with `loadTranslations()` of `@angular/localize`, as [the Italian spec](src/i18n/italian.spec.ts) does.

**Page header** ([spec](src/layout/page-header.spec.ts)):

```html
<div kPageHeader title="Projects" context="North / Sample" description="Every project of the team.">
  <button type="button" kButton variant="primary">New project</button>
</div>
```

The title and the actions share a line while the title keeps at least 8em of it (about fifteen of its letters, at its size); with less room (a phone, two worded actions, large text) the actions go to the line under it, at its end, so a title never breaks into syllables. A word longer than the whole line still breaks, where it must. On a phone the context and the description are left to a screen reader, unless `phoneDetails` keeps them shown.

**Page content** ([test](test/layout.test.ts)): a screen's content takes the width it is given up to one of three widths of `@keanui/design`, in rem, so a reader who enlarges the text keeps as many words on a line:

```scss
.settings { @include ui.page-content(narrow); }               // a form, a text to read: 40rem
.projects { @include ui.page-content(); }                     // most screens: 64rem
.report { @include ui.page-content(wide, $centred: true); }   // tables and dashboards: 80rem, in the middle
```

**Fields** ([test](test/layout.test.ts)):

```html
<div class="keanu-field">
  <label class="keanu-field-label" for="name">Name of the project</label>
  <input id="name" class="keanu-input" aria-invalid="true" aria-describedby="name-error" />
  <p id="name-error" kFieldError>Write a name of at least three letters.</p>
</div>
<label class="keanu-field">
  <span class="keanu-field-label">Kind</span>
  <select class="keanu-select"><option>Office</option><option>Depot</option></select>
  <span class="keanu-field-hint">Where the team works from.</span>
</label>
<label class="keanu-field"><span class="keanu-field-label">Notes</span><textarea class="keanu-textarea" rows="3"></textarea></label>
```

**Choices** ([test](../../core/ui-css/test/choices.test.ts)): a checkbox, a radio and a switch in the label that is their target; a group under its question.

```html
<fieldset class="keanu-choices">
  <legend class="keanu-choices-legend">Who can read the project</legend>
  <label class="keanu-choice"><input type="radio" name="readers" class="keanu-radio" checked /><span>Only me</span></label>
  <label class="keanu-choice"><input type="radio" name="readers" class="keanu-radio" /><span>My team</span></label>
</fieldset>
<label class="keanu-choice"><input type="checkbox" class="keanu-checkbox" /><span>Email</span></label>
<label class="keanu-choice"><input type="checkbox" role="switch" class="keanu-switch" /><span>Read the answers aloud</span></label>
```

**Phone fold** ([spec](src/layout/phone-fold.spec.ts)): `<details kPhoneFold><summary>Filters</summary>…</details>`, with `@include ui.phone-fold();` where a wider screen should hide the summary.

For a [workspace](../../core/ui-css/README.md#an-application-workspace), wrap `kSidebar` and its summary in `<details kPhoneFold class="keanu-workspace-menu">`. On phones, Escape closes the menu and focuses its summary. Selecting a link closes it so the page can focus its new heading. The [gallery example](../gallery/src/catalogue/navigation.ts) uses the same sidebar for all styles.

**Scroll row** ([spec](src/layout/scroll-row.spec.ts)): `<nav kScrollRow><a href="#a">First</a><a aria-current="page" href="#c">Third</a></nav>`, styled with `@include ui.scroll-row();` (`scroll-row($background: var(--keanu-color-surface))` on a surface). A mouse cannot swipe the row: under a pointer that can rest, a button at each end that hides more scrolls it by most of its width. The buttons are out of the tab order and hidden from assistive technology, since Tab reaches every tab and scrolls the row itself.

**Side sheet and bottom sheet** ([spec](src/sheet/side-sheet.spec.ts), [header spec](src/sheet/dialog-header.spec.ts), [swipe spec](src/sheet/swipe.spec.ts), [exit spec](src/sheet/exit.spec.ts)):

```ts
@Component({
  imports: [KeanuButton, KeanuDialogHeader, KeanuDialogTitle, KeanuDialogContent, KeanuDialogActions, KeanuDialogClose],
  template: `
    <header kDialogHeader><h2 kDialogTitle>New place</h2></header>
    <div kDialogContent><input aria-label="Name" /></div>
    <div kDialogActions><button type="button" kButton [kDialogClose]="'saved'">Create</button></div>
  `,
})
class PlaceSheet {
  readonly data = inject<{ id: string }>(DIALOG_DATA);
}

inject(KeanuSheets).openSideSheet<string, { id: string }, PlaceSheet>(PlaceSheet, { id: 's-1' }).closed.subscribe(save);
```

The header's close button is named "Close" ("Chiudi") and shows it in a tooltip; a dialog opened with `disableClose` has none. A centred dialog takes a header the same way.

**Dialog** ([spec](src/sheet/dialog.spec.ts)): `sheets.openDialog<boolean, { name: string }, ArchiveDialog>(ArchiveDialog, { name: 'North' })`.

**Confirmation** ([spec](src/sheet/confirmation.spec.ts)):

```ts
const ref = inject(KeanuSheets).confirm({
  title: 'Remove the item?',
  message: 'The item will be removed from the draft.',
  confirmLabel: 'Remove',
  destructive: true,
});
ref.closed.subscribe((confirmed) => confirmed && remove());
```

**Floating messages and the question** ([spec](src/feedback/messages.spec.ts)):

```html
<div kMessages [paused]="signingInAgain()"></div>
```

```ts
const feedback = inject(KeanuFeedback);
feedback.success('Item removed.', () => restore());
feedback.report('GET /items', { kind: 'unavailable', code: 'S-D', message: 'The service does not answer.', deadline: null });
feedback.report('PUT /draft', { kind: 'retryable', tone: 'warning', code: 'S-B', message: 'Try again shortly.', deadline: Date.now() + 30_000 });
const reload = await feedback.ask({ message: 'A new version is ready.', accept: 'Reload', decline: 'Later' });
```

**Notice in a page** ([spec](src/feedback/notice.spec.ts)):

```html
<div kNotice tone="error" [message]="failure.message" [code]="failure.code">
  <button type="button" kButton (click)="retry()">Try again</button>
</div>
```

**Question alone** ([spec](src/feedback/question.spec.ts)): `<div kQuestion></div>` shows what `KeanuFeedback.ask()` holds, for a page that hosts its own messages; `(answered)` gives the answer, and `[announce]="false"` leaves the saying to a host that says it itself.

**Countdown** ([spec](src/feedback/countdown.spec.ts)): `<span kCountdown [deadline]="retryAt" (elapsed)="retry()"></span>`.

**Copy feedback and support code** ([spec](src/feedback/copy-feedback.spec.ts), [spec](src/feedback/support-code.spec.ts)):

```html
<span kCopyFeedback [value]="reference" label="Copy reference" copiedMessage="Reference copied"
  manualMessage="Select and copy the whole reference."></span>
<span kSupportCode code="S-0123"></span>
```

A copy that worked shows its check and "copied" for two seconds, then the button is ready for the next (`[resetAfter]` in milliseconds; `0` keeps it until the next copy or a new value). The value offered to copy by hand stays.

A support code moves to the next line whole where it does not fit beside its label, and breaks only where it is wider than a line. One longer than 20 characters shows its first and last four on screen and gives the whole code to assistive technology and to the copy.

**Click-through guard** ([spec](src/feedback/prevent-click-through.spec.ts)): `<button type="button" kPreventClickThrough (click)="close()">Confirm</button>` on a button that removes its overlay.

**Empty state, skeleton, progress, field error** ([spec](src/states/empty-state.spec.ts)):

```html
<div kEmptyState kind="filtered-empty"><button type="button" kButton>Clear filters</button></div>
<div kEmptyState kind="no-data" headingLevel="3"></div>   <!-- under a section's h2 -->
<div kSkeleton label="Loading the list" [rows]="4"></div>
<div kProgress label="Uploading" [value]="40" percentage></div>   <!-- "40%" at the end of its label -->
<input aria-label="Name" aria-describedby="name-error" /><p id="name-error" kFieldError>Write a name.</p>
```

**Pager** ([spec](src/pagination/pager.spec.ts)):

```html
<h2 #top tabindex="-1">Items</h2>
<div kPager label="Pages of the items" [(page)]="page" [(size)]="size" [total]="result.total" [sizes]="[10, 25, 50, 100]" [top]="top"></div>
```

**Status chip** ([spec](src/status/status-chip.spec.ts)): `<span kStatusChip tone="attention">Waiting</span>`; tones `positive`, `attention`, `critical`, `info`, `neutral`.

**Dates and references** ([date spec](src/format/date.spec.ts), [reference spec](src/format/reference.spec.ts)):

```html
{{ '2026-10-05T22:30:00Z' | keanuDate: true }}      <!-- "6 ott 2026, 00:30" with LOCALE_ID it and KEANU_TIME_ZONE Europe/Rome -->
{{ order.createdBy | keanuReference: currentUser }} <!-- the name, a readable reference, or "A user" -->
```

**Language menu** ([spec](src/i18n/language-menu.spec.ts)): `<span kLanguageMenu labelled></span>`, `[flags]="false"` for the names without flags; on `/en/projects?page=2` the Italian item links `/it/projects?page=2`. Give `[href]` a function for another address scheme. The menu opens at the end of the page, inside a navigation named "Language", so it is in a landmark.

**Icon** ([spec](src/icon/icon.spec.ts)): `<span kIcon name="close"></span>`, or `<span kIcon name="close" label="Close"></span>` when it is the only label.

### Shared inputs

Import the standalone component and bind its typed value. This example keeps the project's ID in a signal.

```ts
import { Component, signal } from '@angular/core';
import { KeanuSelect } from '@keanui/ui';

@Component({
  selector: 'app-project-picker',
  imports: [KeanuSelect],
  template: `<div kSelect label="Project" name="project" [config]="config" [(value)]="project"></div>`,
})
export class ProjectPicker {
  readonly project = signal('ny');
  readonly config = {
    options: [
      { value: 'ny', label: 'North Yard' },
      { value: 'hf', label: 'Harbour' },
    ],
  };
}
```

Pass `label`, `name` and `disabled` directly. Put options such as `hint`, `error` and `min` in `[config]`. The [13 shared inputs](../../core/ui-inputs/README.md) render in the browser and expose `[(value)]`. For a reactive form, pass the control's current value to `[value]` and update it from `(valueChange)`. These components have no built-in `ControlValueAccessor`.

### Validate a form

Add `@angular/forms` at the same Angular 22 version as the application. Import `ReactiveFormsModule`, `KeanuField` and `KeanuSegmentedControl` into the standalone component. Keep the form and submit handler in the application.

```ts
readonly form = new FormGroup({
  email: new FormControl('', { nonNullable: true, validators: [Validators.required, Validators.email] }),
  view: new FormControl('list', { nonNullable: true }),
});
readonly views = [{ value: 'list', label: 'List' }, { value: 'board', label: 'Board' }];
```

```html
<form [formGroup]="form" (ngSubmit)="form.valid && save(form.getRawValue())">
  <div class="keanu-field">
    <label for="email">Email</label>
    <input id="email" type="email" class="keanu-input" formControlName="email"
      [kField]="{ required: 'Enter an email', email: 'Check the address' }" />
  </div>
  <div kSegmentedControl label="View" [options]="views" formControlName="view"></div>
  <button type="submit" [disabled]="form.pending">Save</button>
</form>
```

1. Angular runs the synchronous and asynchronous validators. After touch or a form group submission, `[kField]` displays the first matching localized message with `KeanuFieldError`, sets `aria-invalid` and adds the error ID to any static `aria-describedby` hints. Include an entry for each validation code, including server errors set with `setErrors`.
2. Native inputs keep Angular's built-in value accessors. The segmented control supplies its own `ControlValueAccessor`. Bind either a form control or `[(value)]` to it. Moving between its radios keeps the focus inside one field.
3. `[formControl]` also works outside a group. The directive tracks control replacements and releases subscriptions on destruction. To clear submission state as well as the values, use the form directive's `resetForm()`.

#### Add a custom validator

Mix built-in and custom functions in `validators`. Return `null` on success or an object keyed by your error code. Put a Promise or Observable rule in `asyncValidators`. Angular starts those checks only when the synchronous rules pass.

```ts
readonly name = new FormControl('', {
  nonNullable: true,
  validators: [
    Validators.required, Validators.minLength(3),
    field => String(field.value).toLowerCase() === 'root' ? { reserved: true } : null,
  ],
  asyncValidators: [async field => await available(field.value) ? null : { taken: true }],
});
readonly messages = {
  required: 'Enter a name', minlength: 'Enter at least three characters',
  reserved: 'Reserved name', taken: 'Already taken',
};
```

```html
<label for="name">Name</label>
<input id="name" class="keanu-input" [formControl]="name" [kField]="messages" />
```

Supply `available(name): Promise<boolean>` from your application. For an expensive request add `updateOn: 'blur'` and handle network failures separately from a taken name. Both native inputs and segmented groups expose `aria-busy` during validation. Wait for a valid form before saving and recheck the rules on the server. The [validation recipe](../../catalogue/site/recipes.mjs) has a complete example with a simulated service.

### A conversation

The [interactive example](../gallery/src/catalogue/examples.ts) presents an array of `AssistantMessage` in five layouts.
Choose `chat` for a thread, `inline` inside a document, or `workbench` to place tools and sources beside the answer when space permits.
Use `sidecar` alongside the document or `floating` for a launcher that opens and minimizes the conversation.
The host places the panel. Closing the launcher keeps the draft.

```html
<div kAssistant layout="workbench" [messages]="messages" [busy]="busy"
  [suggestions]="prompts" (action)="changeMessage($event)"
  (send)="ask($event)" (stop)="cancelReply()"
  (source)="inspect($event)" (decision)="review($event)"></div>
```

The host appends the messages and sets `busy` during a reply. Updates keep the same message ID and preserve the reader's draft.
Enter sends on desktop. Shift+Enter and touch keyboards insert a line break. The button stops a pending reply.
The host can supply starter prompts and follow-ups in `suggestions`. Selecting one sends its text immediately and preserves the draft.

Place uploads and approval controls inside the assistant above the composer. Pass `sendDisabled` while an upload or decision is pending, `hasAttachments` when a file can be sent alone, and `statusText` for the live status. Drafts remain editable during a wait.

Copy uses the shared clipboard control. Bind the action handler to receive `AssistantAction` commands by message ID.
An edit returns the new text on Save. Escape cancels. Retry, fork, previous and next request changes to the host's history.
Pass `branch: { position: 1, total: 2 }` to navigate alternatives. A rating returns `up`, `down` or `null` to clear the current vote.

Pass only reader-facing text to `summary` and `tools`. The summary expands when there are steps to show.
A source reveals its optional `detail` locally and passes its reference to the host when a handler is present.
A decision returns `{ id, approved }` for the host to validate.
Remove the message's `approval` once handled. The component displays plain text and makes no network requests.

## Reference

- **Install:** `pnpm add @keanui/ui @keanui/design @angular/cdk @angular/localize` (workspace dependency, private). Peers: Angular, the CDK and localize 22.
- **Entry points:** `@keanui/ui` (components, services, pipes, tokens), `@keanui/ui/scss` (`styles()` and the layout mixins: `app-shell`, `page-content($width, $centred)`, `scroll-area`, `visually-hidden`, `phone-fold`, `scroll-row($fade, $background)`, `term-list`), `@keanui/ui/css/ui.css`, `@keanui/ui/i18n/messages.<locale>.json`.
- **Providers:** `provideKeanuUi({ density, icons, width })` (the defaults of every component; `KEANU_UI_OPTIONS` holds them), `KEANU_SUPPORT_CODE_PREFIX` (default empty: a support code is 16 hexadecimal digits), `KEANU_MESSAGE_TIMES` (6000, 10000, 8000, 10000 ms), `KEANU_TIME_ZONE` (default: the reader's device).
- **Settings in CSS:** `--keanu-messages-top` (default `var(--keanu-space-2)`): where the floating messages start, under a fixed top bar.
- **Attributes the variants set, for an application's own styles:** `data-keanu-density` (with the density's `--keanu-control-padding-block`, `-inline`, `--keanu-gap`, `--keanu-row-height`), `data-layout` (page header, pager), `data-icons` (status chip), `data-width` (floating messages); the classes `keanu-button-icon-only` and `keanu-tooltip`.
- **Classes for an application's forms:** `keanu-field`, `keanu-field-label`, `keanu-field-hint`, `keanu-input`, `keanu-select`, `keanu-textarea`, and for the choices `keanu-choice`, `keanu-checkbox`, `keanu-radio`, `keanu-switch`, `keanu-choices`, `keanu-choices-legend`; the scroll buttons of a row are `keanu-scroll-row-button` (`data-direction` `start` or `end`).
- **Classes of the panes, for an application's own styles:** `keanu-sheet` on every pane and `keanu-sheet-container` on the box inside it (in place of the CDK's own classes, which no style names), `keanu-dialog`, `keanu-side-sheet`, `keanu-bottom-sheet`; `keanu-sheet-closing` while one leaves, `keanu-sheet-dragging` while a finger drags a bottom sheet, whose handle is `keanu-sheet-handle`; `keanu-backdrop` (in the dark theme a scrim of `--keanu-color-background` over the dimmed page).
- **Changed defaults:** a page header puts its actions under the title where the title would keep less than 8em beside them (it was always one line, the title squeezed); on a phone the lists of the pager show a bottom edge. On a phone a bottom sheet focuses itself, no longer its first control (set `autoFocus: 'first-tabbable'` for the old behaviour); every dialog and sheet leaves with an exit animation, so `ref.closed` emits when it ends.
- **Needs from `@keanui/design`:** the tokens of a brand, `base()` (for `.keanu-visually-hidden`, `.keanu-icon` and the focus ring) and the icon set, which the package draws with `iconPath()`.
- Angular names follow `KeanuPager` for a component, `kPager` for its attribute, `KEANU_TIME_ZONE` for an injection token, `--keanu-…` for CSS properties and `keanu.…` for message IDs.
- **Limits and known gaps:** `page-content()` sets the width of a screen's content, and where it sits in the frame waits for the shell. A density changes the paddings of the buttons and fields inside and the component's own spacing, not the type scale (a decision, above). One entry point, so an application takes the whole package (tree-shaking drops what it does not use). A dialog closed while it leaves keeps its first result: `ref.closed` emits when the exit animation ends (up to 200 ms later), not at the request. The language menu knows only the two languages the package has texts for. Not yet a piece of the white-label export: it needs `@keanui/design` exported with it. `@angular/build:ng-packagr` is deprecated in favour of `@angular/build:library`, which reads entry points from `exports`; the switch waits for that builder to settle.
- **Changelog:** `CHANGELOG.md` in this folder, written at the first release. **Third-party notices:** [THIRD_PARTY_NOTICES.md](THIRD_PARTY_NOTICES.md).

## Working on this package

```sh
./check angular                          # builds @keanui/design, then lint, types, tests and build of @keanui/ui
pnpm --filter ./web/angular/ui test      # the specs (Vitest in jsdom), the catalogue and the style tests
pnpm --filter ./web/angular/ui build     # dist/: ng-packagr, then css/ui.css; published from dist/
./check gallery                          # every component in every state, under the layout and accessibility guards
```

The specs run in English, the source language; [`src/i18n/italian.spec.ts`](src/i18n/italian.spec.ts) loads the Italian catalogue in a file of its own. A new text gets an id `keanu.<part>.<text>` and a line in both catalogues: [`test/catalogue.test.ts`](test/catalogue.test.ts) compares them with `ng extract-i18n catalogue`. [`test/styles.test.ts`](test/styles.test.ts) refuses a colour written in the styles, a custom property that is neither a token of `@keanui/design` nor declared in them, and visual overrides in component layout files. [`src/manifest.spec.ts`](src/manifest.spec.ts) and [`test/manifest.test.ts`](test/manifest.test.ts) hold every component to the manifest of `@keanui/ui-core`: its options, values, defaults, parts and texts. `pnpm build` holds the public API to [`api/public-api.txt`](api/public-api.txt) (`node scripts/api.ts --write` after a change that is meant).

Diagram sources: [`docs/overview.d2`](docs/overview.d2), [`docs/messages.d2`](docs/messages.d2), drawn as described in the [diagram guide](../../../docs/diagrams/README.md).

## Use a controller

Initialize a controller in a component field so Angular releases its subscriptions on destruction. For a custom cell template or toolbar keep using `KeanuTable` directly.

```ts
import { Component } from '@angular/core';
import { injectDataTable, KeanuDataTable } from '@keanui/ui';

@Component({
  selector: 'app-cities',
  imports: [KeanuDataTable],
  template: `
    <label>City <input #query type="search" [value]="table.state().query"
      (input)="table.setQuery(query.value)" /></label>
    <div kDataTable label="Cities" [controller]="table"></div>
  `,
})
export class Cities {
  readonly table = injectDataTable({
    rows: [{ id: 'a', name: 'Turin' }, { id: 'b', name: 'Berlin' }],
    key: row => row.id,
    columns: [{ key: 'name', header: 'City', sortable: true }],
  });
}
```

The component binds sorting, selection and pagination to the same controller. Replace the dataset with `table.setRows(next)`. See the [controller guide](../../controllers.md) for all shared bindings.
