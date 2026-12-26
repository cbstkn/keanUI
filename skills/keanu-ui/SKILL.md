---
name: keanu-ui
description: Use when designing, building or reviewing HTML, Angular or React screens with @keanui/design, @keanui/ui or @keanui/ui-react, especially catalogue examples, visual variants, responsive layouts and assistant conversations.
---

# Build with the shared UI

Use the same content and interaction in both frameworks. Change the look through tokens.

For a complete frontend migration, use `$keanu-refactor` from `skills/keanu-refactor/SKILL.md` in a local keanUI checkout. Inventory routes and behaviour, compare the current UI with a working preview, record the accepted revision and migrate in verifiable steps. Keep the skill's companion scripts available.

## Start from a working example

From a checkout, point the agent at `skills/keanu-ui/SKILL.md`. For discovery in Codex, save this file as `.agents/skills/keanu-ui/SKILL.md` in the consuming project and invoke `$keanu-ui`. This file needs no scripts. UI packages are separate.

Read `AGENTS.md` and package READMEs. Run `pnpm install --frozen-lockfile` at the keanUI root. Check `web/catalogue/components.mjs` for setup, `web/catalogue/site/extensions.mjs` for patterns and evidence. For a subset, filter the catalogue inventory and download JSON. Use `status`, verify the repository path in `evidence` when present and open the `example` fragment in the catalogue. Treat mockups and planned entries as references. Core logic or CSS alone supplies no component. Check `MANIFEST` in `web/core/ui-core/src/manifest.ts` or `@keanui/ui-core/manifest` against installed exports.

| Framework | Entry point | Application defaults | Button |
|---|---|---|---|
| Angular | `@keanui/ui` | `provideKeanuUi({})` in providers | Import `KeanuButton`, use `button[kButton]` |
| React | `@keanui/ui-react` | Wrap the tree in `UiProvider` | Import `Button` |

For Angular, read `components[id].adapters.angular.files.html` and `.files.ts` together. Save them as `example.html` and `example.ts` or adapt `templateUrl` to your file names. The `code` field still contains the complete inline example. Check the actual host and imports. Use `<button type="button" kButton variant="primary" icon="add">New project</button>` for a primary action. Other variants are `secondary` (default), `plain` and `danger`. Use `<div kTable …></div>` around `<ng-template kCell="status" let-row>…</ng-template>` and selection actions marked `kTableActions`. The responsive component builds its own table. Keep legacy selectors when editing an existing template that depends on them. Pure HTML uses `adapters.html` where available.

## Select by intent

If the user provides a selection from the catalogue's `#list`, treat quoted roles as labels. Keep repeated controls distinct, share imports and setup, and check each requested variant against `web/catalogue/dist/guide.json` and the installed exports. Use only declared HTML adapters. Validate the composed screen with its actual host callbacks.

Use the catalogue download **AI guide · JSON** or `web/catalogue/dist/guide.json` after `pnpm catalogue:build`. In version 1, search `components` by ID, group, binding or the user's task in `it` or `en`. Read `purpose`, `when` and the alternative under `related`. A submitted checkbox maps to `choice`, an immediate toggle to `switch`. For visual choices, pass those IDs to the optional `keanu-design` companion.

Read only the selected entry and setup for the current framework. Try the following from the checkout.

```sh
node -e 'const g=require("./web/catalogue/dist/guide.json"), c=g.components.field; console.log(c.en, c.adapters.react.code, g.recipes[c.recipe].react)'
```

Check `automatic` and `host` before wiring callbacks. Copy `adapters[framework].code` with its imports and use `setup[framework]` once. Open `preview` relative to the catalogue. For HTML require an explicit `adapters.html` entry, use its tag with both assets and check native attributes in the HTML guide. For validated fields inspect `recipes.validation` for required, minimum length, custom and async rules. Check server validation too.

### Shared inputs

Open `#inputs` to try the 13 interactive controls together. Use `#overview?group=forms` for individual form cards. The catalogue has 59 live examples, 12 essentials and 27 HTML tags. Historical screenshots remain in the repository as design references.

- Use `Select` for one known value, `Combobox` for local search and optional creation, `Multiselect` for a set of known values and `TagInput` for free entry. Keep option IDs stable and translate labels.
- Use `NumberInput` for precise entry, `Slider` for one bounded number and `RangeSlider` for a pair. Keep `OtpInput` values as digit strings. Use `DatePicker`, `DateRangePicker` and `TimePicker` for calendar dates, a date pair and local time. `Toggle` takes a boolean and `ToggleGroup` takes an array even in single-selection mode.
- Check `web/core/ui-inputs/README.md` for value shapes. Angular uses `<div kSelect label="Project" [config]="config" [(value)]="project"></div>` with `KeanuSelect` and `config = { options }`. React uses `<Select label="Project" options={options} value={project} onValueChange={setProject} />` under `UiProvider`. HTML uses `keanu-web-select` with JSON `config` and a bubbling `change` carrying the value in `event.detail`.

## Start with the smallest API

Use the native control or ready component for simple content. For interactions read `web/controllers.md` and the checked examples in `web/catalogue/site/recipes.mjs`. Mount a controller at the feature owner. Keep its configuration stable, change data through its methods and let the framework unsubscribe on teardown.

- React uses hooks such as `useDataTable`, `useFilters`, `useAutocomplete`, `useUpload`, `usePreferences`, `useTheme`, `useHotkeys` and `useDragDrop`. For Angular replace the prefix with `inject` and call in an injection context. Read reactive state as a signal in Angular. Supply application data, validation, accessible labels and callbacks. Pass abort signals to network operations.
- For forms use React Hook Form through `useForm` and `useSegmentedField`, or Angular Reactive Forms and `[kField]`. Check blur, submit, reset, disabled state, error association and server validation.
- For HTML copy `elements.css` and `elements.mjs` from the optional Web Components build. Check `web/elements/README.md` for available tags and events. Use native form controls in the light DOM. The connected assistant needs its own adapter.

## Choose a visual direction

At 320 px, show the selected object, status and next action. Group with space, align quantities by unit and put errors beside fields. Add context alongside desktop work. Use synthetic examples, English and Italian text, English URLs.

Load brand tokens, `@keanui/design/scss/brands/styles` with its `tokens()` mixin, base and component styles once, following the framework gallery’s `src/_gallery.scss`. In Angular load `@angular/cdk/overlay-prebuilt.css` before the application styles. Set attributes on `html` so overlays inherit them.

```html
<html lang="en" data-keanu-brand="harbor" data-keanu-style="lucid" data-keanu-theme="dark">
```

Omit style for `classic`, the base look: neutral paper, one ink action, Geist (`@keanui/design/css/fonts.css`). Omit theme for device preference. Check `STYLES` in `@keanui/design`. Compare the same task in `lucid` (soft grouped controls), `mac` (frosted sidebar, compact toolbar, blue selection and raised segments), `tide` (iPhone apps, grouped glass surfaces and floating teal controls), `studio` (Swiss type, ink rules and burnt orange), `quiet` (graphite), `print` (sharp edges), `orchard` (serif), `haze` (frosted), `ink` (compact), `form` (warm) or `paper` (numbered tabs). Keep density independent. For a Mac application look, set `data-keanu-style="mac"`. Use `data-keanu-style="tide"` for an iPhone app look on any device. Keep the requested style when the viewport changes. Use the same components in Angular, React and the supported Web Components. The system font follows the device.

Use `expressive` for playful Material 3 Expressive shapes or `fluent` for precise Windows-style panels. Choose `linear` for compact project tools, `spatial` for floating translucent layers or `editorial` for Editorial Luxury’s serif headings and fine rules. For a document with a conversation alongside it, combine `data-keanu-style="ai-native"` with the assistant’s `sidecar` layout. Changing the style alone preserves the layout.

## Compose a page that tells something

For a landing page, a product introduction or the ground of an app, start from `#scene` and keep its structure. Do not draw new gradients, shadows, type scales or spacing: the parts below already hold them.

| Part | Angular | React | Use |
|---|---|---|---|
| Page rhythm | `class="keanu-story"` on `main` | same class | One direct child per section. It sets the measure and the space between sections. `keanu-story-row` puts a headline beside a picture |
| Scene | `section[kScene]` | `Scene` | `layout="opening"` first, `closing` last, `well` for one or two moments between, `screen` around a `keanu-workspace` |
| Headline | `div[kHeadline]` | `Headline` | One thought per section. `heading` states it, `quiet` answers it, `lead` adds one or two sentences |
| Steps | `div[kSteps]` | `Steps` | Two to four steps beside a scene whose content changes with the step |
| Area chart | `div[kAreaChart]` | `AreaChart` | One trend, edge to edge. Put the figure that matters in the headline |
| Floating card | `kCard surface="floating"` | `Card surface="floating"` | What lies on a scene: tables, forms, a piece of the product |

1. Write the words first. Say what changes for the reader, with facts of the product. Leave out slogans, invented numbers, testimonials and logos.
2. Show the product itself in the opening: a floating card with real components and synthetic data that works, never a drawing of an interface.
3. Give each section one job and a different shape: a row, steps, a chart, a well. Leave out rows of three identical cards with an icon, badges over titles and decorative emoji.
4. Keep scenes rare. Two scenes never touch and most of the page stays on paper. Only `opening` takes `live`. Give each scene its own `seed`.
5. Put text, forms and tables on a card or on the page. Only headlines, buttons, a segmented control, a sidebar and a page header lie on the light.
6. For another colour set `scene` in the brand file. It needs 4.5:1 against white. A brand that names its accent gets its scene from it.
7. A working screen has a `kPageHeader` or `PageHeader`, not a headline. Put it in `keanu-workspace-body` inside `layout="screen"`.

These parts have no custom element. In plain HTML use the classes `keanu-story`, `keanu-headline` and `keanu-card`. A `keanu-scene` without its script shows a still gradient.

## Pages, media and privacy

Open `#overview?group=pages` for full screens. Inspect `holds` in the downloadable guide and reuse the listed components in extensions. Keep the same tokens, language and density across the whole page. For each new page, map the heading, fields, actions and feedback to existing components first. Compare actual rendered children in both adapters to the manifest. A replacement for a shared control needs a documented missing capability. Add reusable behaviour at the control level and test it separately.

Keep the primary task first. Project an optional child in Angular or pass children in React. Test the page with and without that child. A print collection may use a poster carousel beside sign-in. A 500 response can offer SupportCode if the backend supplies a safe reference. Avoid generic illustrations that serve no user task.

- `#login-page` uses `KeanuLoginPage` or `LoginPage`. Send the transient sign-in event to the host's authentication handler. Keep credentials out of logs, URLs, telemetry and storage. Use a generic failure message. Supply recovery only with a real callback. Use fictional credentials in previews.
- `#courtesy-page?status=404` uses `KeanuCourtesyPage` or `CourtesyPage`. Match the server's 403, 404, 500 or 503, or handle `offline` locally. Keep diagnostic traces private and provide a safe action such as returning home.
- `#password-field` wraps a native input in `KeanuPasswordField` or `PasswordField`. Supply localized show and hide labels. Keep native autocomplete, validation and refs on the input.
- `#carousel?pageLayout=compact` presents several items individually. Check arrow keys, Home, End and swipes. Use local images and meaningful alt text. For one item use Card.
- `#consent` shows `createConsent` with `KeanuConsent` or `Consent`. First inventory actual services. Configure only optional purposes in use. Start each optional integration inside its own `gate` and return cleanup for revocation. Dispose gates on teardown. Check that refusing, withdrawing and revisiting work, and that no optional requests precede permission. Supply a truthful notice and an appropriate storage policy with the application owner.

## Assistant

Start from the assistant's built-in Card and Button composition. Compare the same conversation at `#assistant?mode=compare&style=quiet&against=lucid`. Set style and theme on the document so the composer, actions and supporting panels share the application's design tokens. Keep the assistant's own controls when changing the look.

For related content outside the assistant, import `KeanuCard` and `KeanuButton` in Angular or `Card` and `Button` in React. Use `<div kCard surface="raised">` or `<Card surface="raised">` around a heading, details and a real button. Use `panel` for the default surface or `glass` for translucency. Choose `padding="none"` when the content supplies its own spacing. See `components.card` in the guide.

For a connected chat, configure a stable thread and AG-UI base URL. React imports `useAssistant` and `Assistant` from `@keanui/agent-ui-react` under `UiProvider`. Angular imports `provideAssistant` and `KeanuAgentAssistant` from `@keanui/agent-ui`.

```tsx
const assistant = useAssistant({ endpoint: '/api', threadId, branching: true });
return <Assistant controller={assistant} />;
```

In Angular set `providers: [provideAssistant({ endpoint: '/api', threadId: 'demo', branching: true })]` and render `<div kAgentAssistant></div>`. Use a real application thread ID per conversation. Load both UI and agent styles. The HTTP transport consumes ordered AG-UI events over SSE and resumes by sequence as defined in `contracts/agent-stream`. Supply a custom transport for other protocols. Keep model credentials on the server. Provide an upload adapter for attachments and protected storage through `onHistory` and `initial`. After restoring a live thread call `attach()`. Test a dropped connection, explicit stop and a failed run separately.

For host-controlled presentation use `KeanuAssistant` or `Assistant` from the base UI packages. Choose `inline` for one task, `chat` for dialogue, `workbench` for evidence, `sidecar` alongside a record or `floating` for occasional help. Wire send, stop, source and decision events. Handle edits, branches and feedback with Angular `(action)` or React `onAction`. The host owns history and transport. Check `@keanui/agent-ui` and `@keanui/agent-ui-react` exports separately.

Only supply publishable activity in `summary` and tool labels, such as “Checked two records”. Exclude private reasoning, raw traces, secrets and opaque payloads from display, accessible names and clipboard text.

For AG-UI, use `@keanui/agent-core` and its `/view` helpers. Show approvals only from an open interrupt with verified arguments. Never trust model text as authorization. Preserve scroll position and focus. Announce run transitions once.

For a visual choice before implementation, use the optional `keanu-design` skill and a real catalogue build. Show two to four options and collect feedback on the current revision. Never infer approval from a click.

For MCP Apps and elicitation use `recipes.mcp` and the optional `@keanui/agent-core/mcp` entry. One host belongs to one thread and an authenticated server. Pass the server's request params and abort signal to `mcp.elicit`. Keep credentials out of forms. Only explicitly trusted HTTPS origins can be offered for URL mode. Render verified `ui://` resources through a separate sandbox proxy using `mcp.openApp`. Elicitation cannot approve a tool call. See `web/core/agent-core/README.md`.

## Verify

For missing behaviour, test first and extend the manifest, shared logic and CSS, both adapters and galleries. Avoid app-local substitutes. Exercise loading, empty, error and success states by keyboard and touch, in light and dark. Check WCAG 2.2 AA, reduced motion, visible focus, 44 px targets and no page overflow. Run `./check gallery reactgallery parity` from the keanUI root. Report skips and uncovered states.
