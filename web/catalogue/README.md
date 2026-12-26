# keanUI

![How the two localized galleries and catalogue become a tested Pages artifact](docs/overview.svg)

## Run the catalogue

1. From the repository root, use the Node version from `.node-version` and the pnpm version pinned in `package.json`.
2. Build the shared libraries, the two localized galleries, the framework-free HTML demo and the static catalogue.
3. Run the tests and serve the output over HTTP. Opening the HTML directly from a file URL prevents module loading.

```sh
pnpm install --frozen-lockfile
pnpm --filter ./web/guards exec playwright install chromium
pnpm catalogue:build
pnpm catalogue:test
pnpm catalogue:serve
```

Open [the local catalogue](http://127.0.0.1:4173/). After changing just the static shell, examples in the code tab, desktop or skill, use `node web/catalogue/build.mjs --assemble-only` if the gallery and library builds still exist. The HTML demo is rebuilt during assembly. Rebuild fully for library or gallery changes.

## Choose a destination

The header on desktop and the menu on phones offer the same four destinations.

| Destination | Start here |
|---|---|
| [Getting started](http://127.0.0.1:4173/#setup?lang=en) | Install local packages, configure the provider and styles, customize appearance or try Web Components. |
| [Components](http://127.0.0.1:4173/#overview?lang=en) | Try a working example, configure it and copy its code or add it to your list. |
| [Practical guides](http://127.0.0.1:4173/#guides?lang=en) | Choose a task such as validation, async search or table pagination. Each guide has its own title, code and link. |
| [AI resources](http://127.0.0.1:4173/#ai?lang=en) | Download the UI skill, frontend refactoring instructions or the JSON guide. |

Old bookmarks such as `#button?recipe=records&mode=setup` and `#setup?recipe=records` open `#guides?recipe=records` in the same history entry. A component link with `mode=setup` and no recipe opens Getting started. Shared preferences travel with these links. List contents stay in the browser.

## Find a working example

Use Ctrl+K or Command+K to search in either language, then the arrow keys and Enter to open an example. Try a task like `send a request`, a selector like `button[kButton]` or `div[kTable]`, an import or a piece of markup. Earlier spellings such as `button[keanuButton]` and `<keanu-table>` still find the corresponding example. The side panel collapses on desktop and opens as a drawer on phones.

Use **Category** to choose a group or the 12 essentials among the 59 working examples. The grid loads the same gallery URL as the interactive detail near the viewport. Open the tile to interact, or use the list view to browse without loading the previews. **Density** changes the catalogue's card height, gaps, rows, sidebar and preview space. It also reaches the examples. Individual controls can have fixed dimensions. The framework, language, style, density, theme and view preferences travel with the link.

Open **Customize appearance** in Getting started or **Appearance** in the sidebar to choose a style and optional visual identity, then **View components**. The catalogue starts with Quiet and the default identity. Harbor and Meadow are fictional examples. **More resources** in the sidebar opens development status, the desktop demo and the privacy notice.

Open [Inputs](http://127.0.0.1:4173/#inputs?lang=en) to try 13 controls together with synthetic data. Filter clients, remove an invalid tag or select a date range and choose **Apply**. Use the [form cards](http://127.0.0.1:4173/#overview?group=forms&lang=en) for individual examples. See the [value types](../core/ui-inputs/README.md) before connecting your own data.

## Assemble a screen

1. Choose **+** on a tile or a configured example, or open **My list** and choose one of nine tasks. The list icon in the header shows the count and opens the list from any section. Stars keep a separate set of favourite IDs.
2. Duplicate controls when they serve different roles. For example, label two fields “Origin” and “Destination”. The browser stores IDs, options and role labels in `catalogue.list` and favourites in `catalogue.saved`. Use fictional labels. When storage is unavailable, the list lasts only in the open tab.
3. Pick Angular, React or HTML. **By hand** shows the selected example and keeps the configured variant. Include the matching global setup once. HTML covers 27 standalone tags. The list flags missing examples and explains built-in field errors.
4. **AI · New page** and **AI · Refactoring** produce editable instructions once copied to your agent. The catalogue makes no model requests. Review the roles and host responsibilities before applying changes.

## Explore an example

Choose a component and try it under **Preview**. Use **Add to list** to keep its configuration. Open **Choosing and using** below the example for alternatives and **Compare styles**. The phone width switch appears above 440 px.

Open **Code** for the exact binding, what the component or browser manages, and what the app supplies. Use **Properties** to inspect the available options. A relevant task such as **Data table** opens its own guide. Use Back to return to the configured example.

- **Angular** shows the template in `example.html` and its matching component in `example.ts`. Copy the two files into the same folder or choose **Copy full example** for one TypeScript file with an inline template. Practical guides support the same actions.
- **React · TSX** shows a single component including its imports.
- **Web Components** shows plain HTML for the [27 supported custom elements](../elements/README.md). Load `elements.css` and `elements.mjs` once. Select Angular or React in the header to return to framework code.

Search for a hook or injectable by name, such as `useDataTable` or `injectAutocomplete`, and press Enter to jump directly to the matching framework. Switch frameworks to see its counterpart. A demo may include more data and actions than the snippet.

| Fragment | What opens |
|---|---|
| `#overview?group=essentials` | Browse the 12 foundations in the active framework. |
| `#overview?density=compact` | Browse more cards in less space. Use `density=comfortable` for larger gaps and preview areas. |
| `#inputs` | Interact with selectors, tags, numbers, codes, calendars, time, sliders and toggles. |
| `#overview?group=forms` | Browse form controls as cards and open their code. |
| `#list?lang=en` | Add a task or review this browser's selection. |
| `#button?mode=html&disabled=true` | Copy the disabled HTML button. |
| `#login-page?framework=react&style=lucid` | Sign-in screen with local validation. Only use fictional credentials. |
| `#courtesy-page?status=503` | Switch between 403, 404, 500, 503 and offline, then copy the recovery action. |
| `#password-field` | Reveal or mask fictional input without replacing a form control. |
| `#scene` | A whole page on scenes. Its main action opens the working screen, also at `#scene?sceneLayout=screen`. |
| `#steps` | Change the picture beside a story with the arrows. |
| `#carousel?pageLayout=poster` | Compare poster, compact and featured slides using arrows and swipes. |
| `#consent` | Try optional services, reject them and reopen preferences. The example uses its own in-memory choices. |
| `#card?surface=glass&padding=none&style=lucid` | Preview a glass card with edge-to-edge content. Open Code to copy the selected settings. |
| `#styles` | Choose one of 18 styles. The catalogue starts in Quiet. Search by name or by reference, such as iPhone, Swiss, Material 3 or Windows. |
| `#sidebar?style=expressive&mode=compare&against=fluent` | Compare Expressive’s asymmetric curves with Fluent’s precise edges. |
| `#sidebar?style=spatial&mode=compare&against=editorial` | Compare Spatial’s translucent layers with Editorial Luxury’s serif type and fine rules. |
| `#assistant?style=ai-native&layout=sidecar&mode=compare&against=linear` | Compare AI-native and Linear with the same project and conversation side by side. |
| `#sidebar?style=mac&mode=compare&against=lucid` | Compare navigation, selection and typography in Mac and Lucid on any device. |
| `#assistant?style=mac&mode=compare&against=lucid` | Compare the same conversation and controls in Mac and Lucid. |
| `#sidebar?style=tide&mode=compare&against=studio` | Compare the iPhone-inspired Tide style with Studio’s Swiss typography and ruled lists. |
| `#assistant?style=tide&mode=compare&against=studio` | Compare chat controls with identical layout, language and framework on any device. |
| `#button?mode=compare&style=quiet&against=lucid` | Two live previews with the same framework and density |
| `#assistant?framework=react&style=lucid&layout=workbench` | A simulated conversation with sources and a decision |
| `#assistant?layout=sidecar&style=lucid` | Chat next to the project. Approve a reminder and check the plan. |
| `#assistant?layout=floating&framework=react` | Open or close a floating chat over the project |
| `#sidebar?collapsed=true` | Navigate with the compact project sidebar |
| `#page-header?stacked=true` | Filter and create projects from a stacked header |
| `#table?framework=angular&style=print&theme=dark&lang=en` | English Angular table in dark mode |
| `#desktop` | Vista is a standalone file browser demo with its own styling and local SVG illustrations. Favourites last until reload. |
| `#inventory` | The 116 [design inventory](../../docs/research/2026-12/ui-2026/inventory.md) entries and 74 additional patterns |
| `#inventory?category=Agent&availability=shared` | Assistant tasks with Angular and React implementations |
| `#setup` | Installation, framework configuration, appearance and the standalone HTML demo |
| `#ai` | JSON guide and downloads for [UI components](../../skills/keanu-ui/SKILL.md) and [frontend refactoring](../../skills/keanu-refactor/SKILL.md) |
| `#guides?recipe=validation` | Reactive Forms with linked validation errors. Switch to React for React Hook Form. |
| `#guides?recipe=lookup` | Cancellable, debounced search with a native list of suggestions |
| `#guides?recipe=records&framework=react` | Searchable data table with synchronised selection, pagination and sorting |
| `#guides?recipe=upload` | File selection and a caller-supplied upload handler |
| `#guides?recipe=appearance` | Local preferences with a theme toggle and keyboard shortcut |
| `#guides?recipe=reorder` | Reorder by pointer or keyboard |
| `#guides?recipe=mcp` | MCP Apps and elicitation with an application-supplied host |
| `#guides?recipe=agent` | Connected assistant using an application-provided AG-UI base URL |

The [shared manifest](../core/ui-core/src/manifest.ts) has 59 entries, including native markup and compositions. Each has an interactive preview and a compiled example in both frameworks. The broader inventory covers 190 tasks. Several tasks can use one component. Check each row's status for its current implementation. The [historical studies](../../docs/research/2026-12/ui-2026/) and their screenshots remain in the repository only.

Use the CSV or JSON buttons in the inventory to download the matching rows. CSV uses a semicolon in Italian and a comma in English. JSON has the same fields, with null for missing references. Open an `example`, `integration` or `pattern` fragment relative to the catalogue root. Resolve `evidence` from the repository root. The export never contains the typed query or browser storage.

### Choose a component by intent

Open **Choosing and using** below the component title for a selection rule, an alternative, the active framework binding and the responsibilities of the host. Search by use case, import, native binding or HTML tag. Try “custom validator” and “elicitation” to jump to the checked integrations. Use **AI resources → AI guide · JSON** for a portable index of live examples. The [builder](guide.mjs) combines the shared manifest, [selection advice](site/guidance.mjs), [bindings](site/bindings.mjs) and the very same examples and recipes used by the catalogue.

In `dist/guide.json` version 1, each key under `components` is a manifest ID. Both `it` and `en` contain the name, purpose, decision rule (`when`), automatic behaviour and application work. Follow `related` to an alternative and `recipe` to a complete integration when present. For example, `components.choice` points to `switch` for immediately applied preferences and to `recipes.validation` for form submission. Read `setup[framework]` once, then `adapters[framework].code` for each example. Use `adapters.angular.files.html` and `adapters.angular.files.ts` for separate files. The `aliases` array, when present, lists older Angular search terms. Angular and React have a relative `preview` fragment. The optional HTML subset has a `demo` URL and its own snippets. Options, status and the list of components each example contains (`holds`) come from the framework manifest. Check HTML attributes separately in the [Web Components guide](../elements/README.md). The broader inventory includes studies and proposed work and stays separate.

### Build a page from shared components

Open **Pages** and follow **Choosing and using** to the controls inside each page. Login uses Card, Field, Button, Icon, FieldError and Notice. Supply an `authenticate` callback that resolves on success, rejects on failure and handles navigation. Keep credentials out of storage, analytics and logs. A courtesy page displays a safe status and trusted recovery action. Set the actual HTTP response in the application server.

For optional analytics and media, mount a single consent controller at application scope and supply one startup function per purpose. Each function returns its cleanup. Keep third-party scripts out of the initial page and test revocation. The catalogue's [privacy notice](site/privacy.html) describes the site itself. The consent preview is a separate example.

### Connect a real app

1. Start with **Getting started**. Configure the provider, global styles and local packages for your framework. The optional [HTML example](../elements/demo/index.html) loads the separate custom element bundle without either framework.
2. Open **Practical guides**, pick a [recipe](site/recipes.mjs) and copy its component. For an assistant include `@keanui/agent-css/all.css` and provide an AG-UI server. Application code supplies authentication, a per-conversation ID, attachment storage when needed, and history persistence. Never expose private traces or secrets through the visible summary.
3. For finer control, open a component’s **Code** tab and use its public events directly. Both approaches use the same local build. Recipes are compiled examples, and the previews use local data even when a recipe mentions a server.

For an existing frontend, search for `keanu-refactor` to open **AI resources**. Use the [refactoring skill](../../skills/keanu-refactor/SKILL.md) in a local keanUI checkout. The catalogue download contains its instructions. Keep the scripts under `skills/keanu-refactor/` available. Compare the original with the proposed revision before applying changes. For an assistant, open **Choosing and using** and follow the Card and Button links to see how the same design tokens affect each part. Compare `#assistant?mode=compare&style=quiet&against=lucid` to see the whole composition.

The [design skill](../../skills/keanu-design/SKILL.md) builds a review board with real gallery examples from this catalogue. Make a separate revision for each round of feedback. The [MCP guide](../core/agent-core/README.md) explains how to supply an authenticated client and an isolated app proxy.

### Try a branch

1. Open an assistant layout. Expand the public activity summary and inspect a source excerpt. The app supplies these fields explicitly. Keep private model traces and raw tool arguments out of them.
2. Edit the initial request or retry a reply. Stop the simulated stream or let it finish. Move between alternatives, fork a response and continue on the new branch.
3. Switch back to the original branch. The [shared demo controller](../angular/gallery/src/catalogue/conversation.ts) keeps messages, feedback and approvals in memory only. Reloading or replacing the preview starts a new session. Connect the host callbacks in the code tab to implement persistence and model calls in your application.

## Deploy a static copy

The local catalogue binds to the loopback interface by default. When you choose to deploy it, upload only `web/catalogue/dist/` to a static host. Review its example code, downloadable skills and notices first. Keep the sources and Git history separate. There is no automatic deployment.

## Maintain the library

Add an entry to the shared manifest and both framework adapters, then add the isolated demos in the two gallery `src/catalogue` directories. Add the bilingual labels, group and working snippets in [components.mjs](components.mjs). Describe the behaviour, application responsibilities and exact bindings in [bindings.mjs](site/bindings.mjs). Map related studies in [inventory.mjs](site/inventory.mjs). Review availability in [availability.mjs](site/availability.mjs) and add new tasks with references and implementation evidence to [extensions.mjs](site/extensions.mjs). The [tests](test/components.test.mjs) compare the IDs to the manifest and compile Angular templates and React TSX against the built libraries. The [browser checks](test/pages.test.mjs) run the artifact below a URL prefix, with no server fallback. See the [research notes](../../docs/research/2026-12/ui-practice.md) for design and assistant references.
