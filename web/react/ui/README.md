# React component set · `web/react/ui/`

![A React project renders its tree inside UiProvider, which holds the stores of @keanui/ui-core for it; the components draw with the classes of @keanui/ui-css, open sheets in an overlay laid out as the CDK's, and are held to the component manifest and, through the galleries, to the Angular set](docs/overview.svg)

The React twin of `@keanui/ui`: every component of the Angular set, under the same name without its prefix (`KeanuPager` is `Pager`), with the same options, values, defaults, states and texts, and the same elements, classes and state attributes, so that the styles of `@keanui/ui-css` draw both alike. The logic comes from the stores of `@keanui/ui-core` (feedback, timers, pager, sheets, swipe, tooltip group, variants) and the texts from its catalogues, through `Intl`. The parity guard holds the React gallery to the Angular one, state by state.

**Status:** unreleased; every entry of the component manifest is built and passes its contract · **Version:** 0.0.0 · **Built on:** [`@keanui/ui-core`](../../core/ui-core/README.md), [`@keanui/ui-css`](../../core/ui-css/README.md), [`@keanui/design`](../../../design/README.md), Base UI (menu, tooltip, `useRender`) · **Used by:** the [React gallery](../gallery/README.md)

## The parts

| Part | What it does |
|---|---|
| Provider (`src/provider`) | `UiProvider`: the options of the application, the locale and its own words, the time zone, the support-code prefix, the message times and the clock, in one element. It owns the stores of its tree (feedback, tooltip group, input modality, the voice of the messages, the open sheets), so each tree owns its state. `useText()`, `useFeedback()`. |
| Bindings (`src/bindings`) | `useStore` over any store of the core (`useSyncExternalStore`), the phone query, the connection, the input modality. |
| Variants (`src/variants`, `src/button`) | `Density`, `IconsAround`, `Tooltip` (the name of an icon-only control, timed by the core's tooltip group), `Button` with an icon. The options resolve through the core, never here. |
| Card (`src/card`) | `<Card render={<article />} surface="raised">…</Card>` keeps the supplied host and works on the server. It defaults to a `div` with `surface="panel"` and `padding="standard"`. Use `padding="none"` for edge-to-edge content or `surface="glass"` for a frosted panel where the style and browser permit it. |
| Layout, states, lists, formats | `PageHeader`, `PhoneFold`, `ScrollRow`, `EmptyState`, `Skeleton`, `Progress`, `FieldError`, `Pager`, `StatusChip`, `DateText`, `ReferenceText`, `dateFormatter`, `displayReference`. |
| Fields and choices | The application's own `<input>`, `<select>`, `<textarea>`, checkboxes, radios and switches, with the classes of `@keanui/ui-css` (`keanu-field`, `keanu-input`, `keanu-choice`, `keanu-checkbox`, `keanu-radio`, `keanu-switch`, `keanu-choices`), as in the [Angular package's examples](../../angular/ui/README.md#examples): the same markup in both frameworks, so nothing here wraps them. |
| Feedback (`src/feedback`) | `Messages` floats the messages of the application; `Notice` shows one in a page; `Question`, `Countdown`, `SupportCode`, `CopyFeedback` and `PreventClickThrough` go with them. Notices and the region leave with their animation (`leaving.tsx`). |
| Dialogs and sheets (`src/sheet`) | `useSheets()`: `openDialog`, `openSideSheet`, `open` and `confirm`; on a phone every one is a bottom sheet. `DialogHeader`, `DialogTitle`, `DialogContent`, `DialogActions`, `DialogClose`, `Confirmation`. The overlay is laid out as the CDK's (`frame.ts`), with no stylesheet. |
| Languages (`src/i18n`) | `LanguageMenu` (Base UI's menu) with `Flag`; `KEANU_LANGUAGES`, `languageOf`. |
| Testing (`@keanui/ui-react/testing`) | `onPhone` and `clearOverlays` (the verbs of the Angular helpers), and `renderWithUi` for Testing Library. |

## Main flows

### A workspace on a phone

In a [workspace](../../core/ui-css/README.md#an-application-workspace), wrap a summary and `Sidebar` in `<PhoneFold className="keanu-workspace-menu">`. On a phone the menu closes on navigation or Escape. Escape restores focus to the summary. Focus the new page heading after navigation as in the [gallery](../gallery/src/catalogue/navigation.tsx). Widening the viewport reopens the same sidebar with its current destination.

### A message of the application

1. An operation calls `useFeedback()`: `success(message, undo?)`, `report(key, incident)` or `ask(question)`.
2. `Messages`, placed once near the top of the application, reads the browser connection after mounting so the first client render matches the server. It floats messages in the core's order (`messageOrder`): the question, a lost connection, the incidents, the outcome. On a phone two are open and the others wait behind "More messages: N" (`foldedMessages`).
3. Each leaves on its own time (`messageTimers` on the provider's clock). The time stops while the pointer or the focus is on a message, or while `paused` is set.
4. Two live regions, in the page from the start, say each message once: an error at once, the rest politely, nothing while a sheet hides the page. A failure said is recorded (`markAnnounced`), so a `Notice` in its place stays quiet.
5. Escape or the close button dismisses what is on screen. From the keyboard the focus goes to the next message, or back where it was.

### A dialog or a sheet

1. A handler calls `useSheets().openDialog(Component, data, config)`, or `openSideSheet` or `confirm`.
2. The provider's outlet renders it in the overlay at the end of the body. The overlay holds a manual popover in the top layer, its backdrop, the pane `keanu-sheet keanu-dialog` and the box `keanu-sheet-container`. The pane is `keanu-side-sheet` for a side sheet and `keanu-bottom-sheet` on a phone. The box carries the role and the title's id. A shared counter keeps automatically assigned ids distinct across providers. The page behind is hidden from assistive technology and held in place when it scrolls.
3. The first tabbable control after the header takes the focus. On a phone the sheet itself takes it, and in a confirmation the cancel button takes it. Tab wraps inside, skipping disabled controls and controls hidden from assistive technology.
4. Escape, the backdrop, a `DialogClose` or a swipe down a bottom sheet's handle closes it. The pane takes `keanu-sheet-closing` and the backdrop fades. When the animation ends, `ref.closed` resolves with the first result and the focus goes back where it was. When the provider unmounts, pending sheets and confirmations resolve at once: with the result of a close already asked for, which a sheet keeps through its exit, else with `undefined`.

### A language change

1. Opening `LanguageMenu` reads the current URL under the application's HTML base, or under the locale prefix when the base has no path of its own (`/`) or there is none.
2. The link builder receives that path with its query and fragment. By default it adds the target locale prefix, and the shared stylesheet sizes the menu panel.

## Pages that tell something

Put `className="keanu-story"` on `main` and give each section one direct child: a `Scene`, a `Headline` with what it introduces, `Steps` or an `AreaChart`.

```tsx
<main className="keanu-story">
  <Scene layout="opening" live>
    <Headline size="display" align="center" level={1} heading="Every order in one place." quiet="And you always know the next." />
    <Card surface="floating"><Table label="Orders" rows={orders} columns={columns} rowKey={(order) => order.id} /></Card>
  </Scene>
  <section>
    <Headline heading="The month," quiet="without opening a spreadsheet." />
    <AreaChart label="Received in December" points={points} />
  </section>
</main>
```

For an application, `<Scene layout="screen">` goes around a `keanu-workspace`. See the whole page in the catalogue at `#scene`.

## Pages, carousel and consent

Pass a `<Carousel layout="poster" label={label} slides={slides} />` as a child of `LoginPage` to show a collection beside the task on wide screens. Omit the child for a standalone card. Pass `<SupportCode code={reference} />` inside `CourtesyPage` when a safe incident reference is available. Both pages use `PageHeader`. To offer password visibility elsewhere wrap one native password input in `PasswordField` with translated `showLabel` and `hideLabel`. Keep validation and autocomplete on the input.

Supply translated copy to `LoginPage` and handle `onSignIn` in the host authentication service. Use `CourtesyPage` for 403, 404, 500, 503 or offline recovery. Both compose the shared card and controls. `Carousel` supports manual navigation and local images. Keep one stable `createConsent` controller for `Consent` and dispose optional service gates on unmount. See the [deployment checklist](../../../docs/research/2026-12/frontend-privacy.md).

## Examples

From [`test/sheets.test.tsx`](test/sheets.test.tsx):

```tsx
function ArchiveDialog() {
  return (
    <section>
      <DialogTitle>Archive “North”?</DialogTitle>
      <DialogContent>The data stay.</DialogContent>
      <DialogActions>
        <DialogClose result={false}>Keep</DialogClose>
        <DialogClose result={true}>Archive</DialogClose>
      </DialogActions>
    </section>
  );
}

const sheets = useSheets();
const archived = await sheets.openDialog(ArchiveDialog, { name: 'North' }, { width: 'narrow' }).closed; // true, false or undefined
const sure = await sheets.confirm({ title: 'Archive the project?', message: 'It stays readable.', confirmLabel: 'Archive' });
```

From [`test/messages.test.tsx`](test/messages.test.tsx):

```tsx
<UiProvider locale="en">
  <Messages />
  <App />
</UiProvider>;

const feedback = useFeedback();
feedback.report('GET /items', { kind: 'unavailable', code: 'S-D', message: 'The service does not answer.', deadline: null });
feedback.success('Draft saved.');
```

### Shared inputs

Render the input under `UiProvider`. Pass options directly as props. Keep the project's ID in state and receive the selected value in `onValueChange`.

```tsx
import { useState } from 'react';
import { Select } from '@keanui/ui-react';

const options = [
  { value: 'ny', label: 'North Yard' },
  { value: 'hf', label: 'Harbour' },
];

export function ProjectPicker() {
  const [project, setProject] = useState('ny');
  return <Select label="Project" name="project" options={options} value={project} onValueChange={setProject} />;
}
```

The [13 shared inputs](../../core/ui-inputs/README.md) render in the browser. Pass `defaultValue` for an initial selection managed by the control, or keep `value` in the application for external updates and resets. Supply translated `label`, `hint` and `error` props. With React Hook Form, map the field's `value` and `onChange` to `value` and `onValueChange`.

### Validate a form

Install the `react-hook-form` peer (`^7.90.0`). Render this component under `UiProvider`. Supply the application's localized validation messages.

```tsx
import { SegmentedControl, useForm, useSegmentedField } from '@keanui/ui-react';

type Contact = { email: string; view: string };

function ContactForm({ save }: { save: (values: Contact) => Promise<void> }) {
  const form = useForm<Contact>({ defaultValues: { email: '', view: 'list' } });
  const choice = useSegmentedField(form, 'view');
  return (
    <form noValidate onSubmit={form.handleSubmit(save)}>
      <div className="keanu-field">
        <label>Email<input className="keanu-input" type="email"
          {...form.field('email', { required: 'Enter an email' })} /></label>
        {form.error('email')}
      </div>
      <SegmentedControl label="View" options={[{ value: 'list', label: 'List' }, { value: 'board', label: 'Board' }]} {...choice} />
      <button type="submit" disabled={form.formState.isSubmitting}>Save</button>
    </form>
  );
}
```

1. `useForm` retains React Hook Form's resolver, registration, submission, focus and reset APIs. The default `mode` is `onTouched`. Specify another mode when needed. For a required field, provide the message string as the rule value.
2. Spread `form.field(name, rules, hintId)` onto a native control. Place `form.error(name)` once below the field. The helper links any message to the field, keeps the optional hint ID and shows the message inside `FieldError`. Nested paths, asynchronous validation and `setError` use the same mechanism.
3. For a segmented choice, spread `useSegmentedField(form, name, rules)` onto `SegmentedControl`. It binds the group to the string field and supports validation, blur and focus on failed submission. Use `form.error(name)` for that group too when it has validation rules.

#### Add a custom validator

Use a built-in rule such as `minLength` directly. Put custom rules in `validate`. Each receives the field value and all form values. Return `true` for success or a localized string for an error. For a single rule, `validate: value => value !== 'root' || 'Reserved name'` is enough.

```tsx
const form = useForm({ defaultValues: { name: '' } });
const name = form.field('name', {
  required: 'Enter a name',
  minLength: { value: 3, message: 'Enter at least three characters' },
  validate: {
    reserved: value => value.toLowerCase() !== 'root' || 'Reserved name',
    available: async value => await available(value) || 'Already taken',
  },
});
return <div className="keanu-field">
  <label>Name<input className="keanu-input" {...name} /></label>
  {form.error('name')}
</div>;
```

Here `name` is a string in `defaultValues`. Supply `available(name): Promise<boolean>` from your application. For an expensive request use `mode: 'onBlur'` and handle network failures separately from a taken name. Native inputs and segmented groups expose `aria-busy` while React Hook Form reports validation in progress. Read `form.formState.isValidating` and `isSubmitting` during render to control the Save button. Call `form.reset()` to restore defaults and clear errors. Recheck the rules on the server. The [validation recipe](../../catalogue/site/recipes.mjs) has a complete example with a simulated service.

### A conversation

The [interactive example](../gallery/src/catalogue/examples.tsx) presents an array of `AssistantMessage` in five layouts.
Choose `chat` for a thread, `inline` inside a document, or `workbench` to place tools and sources beside the answer when space permits.
Use `sidecar` alongside the document or `floating` for a launcher that opens and minimizes the conversation.
The host places the panel. Closing the launcher keeps the draft.

```tsx
<Assistant layout="workbench" messages={messages} busy={busy}
  suggestions={prompts} onAction={changeMessage}
  onSend={ask} onStop={cancelReply} onSource={inspect} onDecision={review} />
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

- **Install:** `pnpm add @keanui/ui-react` from GitHub Packages once released (how a release works). The first release opens the package by removing `"private": true`. Peers: `react` and `react-dom` 19.2 or later, and `@testing-library/react` for the testing entry only.
- **Public API:** [`api/public-api.txt`](api/public-api.txt), checked by `test/dist.test.ts`.
- **Parity:** `./check parity` compares the two galleries. [`web/guards/parity/differences.json`](../../guards/parity/differences.json) lists the differences that come from the Angular side, each with its issue.

## Security

`@keanui/ui-react` is not an AI package, so the 28 items of ADR-0025 do not bind it. These apply.

| Item | Status | Proof |
|---|---|---|
| 15 Output: no raw HTML | No `dangerouslySetInnerHTML`, `innerHTML`, `outerHTML` or `insertAdjacentHTML`. Icons are path data of `@keanui/design` and texts are text nodes. The live regions of `Messages` are written with `textContent`. | lint rule, [`test/dist.test.ts`](test/dist.test.ts) |
| Content Security Policy | The gallery's test build runs under `script-src 'self'; style-src 'self'; require-trusted-types-for 'script'`. The overlay, the density and the tooltip are placed through the CSSOM, never a style attribute or a `<style>`. | the React gallery's guards |
| Links | `LanguageMenu` takes its addresses from the application's `href`; React 19 blocks `javascript:` addresses. | [`test/language-menu.test.tsx`](test/language-menu.test.tsx) |
| 18 Synthetic data | The tests and the gallery use synthetic texts and codes only. | the sources |
| 22 Supply chain | Exact pins, the `minimumReleaseAge` gate, licences in [`THIRD_PARTY_NOTICES.md`](THIRD_PARTY_NOTICES.md) and `./check repo`. | lockfile, notices |
| 1–14, 16, 17, 19–21, 23–28 | Not applicable: no model, tools, retrieval, memory, personal data, network calls or audit events. | |

## Working on this package

`./check react` installs with the frozen lockfile and builds what it needs (`scripts/deps.ts`). It then runs lint (with the React Compiler's rules), the type check, Vitest under jsdom with coverage, the build, the distribution test and the API report. Coverage must reach 90 % of lines in the provider, the bindings, the sheets and the feedback. After a meant change of the API, run `node scripts/api.ts --write`. The React gallery (`./check reactgallery`) runs every guard of `@keanui/ui-guards` on the compiled build, and `./check parity` compares it with the Angular gallery.

## Use a controller

For a standalone list use `Table` with its ordinary props. For a search box, toolbar and table that act on the same records, use one controller inside `UiProvider`.

```tsx
import { Table, useDataTable } from '@keanui/ui-react';

export function Cities() {
  const table = useDataTable({
    rows: [{ id: 'a', name: 'Turin' }, { id: 'b', name: 'Berlin' }],
    key: row => row.id,
    columns: [{ key: 'name', header: 'City', sortable: true }],
  });
  return <>
    <label>City <input type="search" value={table.state.query}
      onChange={event => table.setQuery(event.target.value)} /></label>
    <Table label="Cities" {...table.props} />
  </>;
}
```

The mount supplies defaults, including the locale from `useLocale()`. Replace records with `table.setRows(next)`. For a new schema or locale, remount the owner with a different React key. The spread binds sorting, selection and pagination. Avoid passing an already paginated set of rows. The [controller guide](../../controllers.md) lists the paired APIs, cleanup rules and integration tests.
