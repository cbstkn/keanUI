# React gallery · `web/react/gallery/`

![The parts of keanu-react-gallery and what it talks to](docs/overview.svg)

Shows every component of `@keanui/ui-react` in every state, on a phone and a desktop, light and dark, under the same guards as the Angular gallery, and runs the parity guard against it. Each component package adds its screens under `src/screens/<package>/` and one line in the screens index. Private: never published, so it has no version.

**Status:** complete (B7): every screen and state of the Angular gallery, under every guard and the parity guard; private and never released · **Version:** none (never released)

To preview a style, open a screen with `?style=haze&theme=light`. The style
values are `classic` (the default), `haze`, `ink`, `form`, `paper`, `quiet`, `lucid`, `mac`, `tide`, `studio`,
`print`, `orchard`, `expressive`, `fluent`, `linear`, `spatial`, `editorial` and `ai-native`. Screen and
language links carry the look forward. The style, brand and theme apply at
the document root, so overlays inherit the same look.

Open `/en/?embed=sidebar&style=mac` on any device. Change only `style` to `lucid` to compare the same navigation. Try `/en/?embed=assistant&style=tide` for the iPhone app look and switch to `style=studio` for a Swiss layout.

Open `/en/?embed=card&surface=glass&padding=standard&style=lucid` to see a single card. Try `raised` or `panel` as its surface and `none` to remove its padding.

## Interactive pages

Each example accepts the same style, theme, density and language controls as the rest of the gallery.
Change `/en/` to `/it/` for Italian.

- `/en/?embed=login-page&style=orchard` opens a simulated studio login. Enter any invented username and password. The demo discards them and opens a local print collection. Recovery explains how to try again.
- `/en/?embed=courtesy-page&style=lucid` lets you switch between 403, 404, 500, 503 and offline pages. Add `&status=503` to show a specific state without a second picker. Open the collection and return to the same preview.
- `/en/?embed=carousel&pageLayout=compact` uses thumbnails. Switch to `feature` for full-width illustrations. Use the arrow keys, Home, End, swipe or the two buttons. Both builds ship the same three original SVGs from the Angular gallery.
- `/en/?embed=consent&style=paper` starts with essential features only. Enable illustrations and a local counter independently. Change prints, reopen settings and revoke either permission to see its effect disappear. The preview uses no cookies, persistence or remote providers.

## The parts

| Part | What it does |
|---|---|
| Gallery frame (`src/app.tsx`) | The skip link, the floating messages (with the playground's width and density), the name and the language menu, the screens in a scroll row, the screen itself. |
| Screens (`src/screens/`) | Every component in every state, at the addresses of the Angular gallery: overview, playground, layout, sheets, messages, notices, lists, pager, status, formats, language, copy, icons. |
| Playground (`src/playground/`) | One component at a time with a control for each option, the preview and its code in JSX; on a phone the controls open in a bottom sheet. The address holds every choice. |
| Screens index (`src/screens.ts`) | The same slugs, order and names as the Angular gallery's. |
| Server (`serve.mjs`) | Serves the built gallery to the guards and to a reviewer. |

## Main flows

### Embedding a component

1. Open a locale root with a component name from the UI manifest, for example `/it/?embed=table&density=compact`. The gallery draws the example alone. An iframe can use that same address.
2. The example uses the playground and the gallery screens' synthetic data. Use `brand`, `theme` and `style` as on any screen. The region accepts `density=compact|standard|comfortable`, and `disabled=true` disables the form controls. A dialog or side sheet opens as a bottom sheet below 600 px.
3. Open `/en/?embed=assistant&layout=chat` and choose a suggestion. The example sends local text events to [`@keanui/agent-core`](../../core/agent-core/README.md). Stop keeps the partial answer. The activity panel lists the checks performed on the sample schedule. The source opens the relevant excerpt.
4. Edit a question, retry an answer, or fork a conversation at a specific turn. The previous and next buttons switch between siblings in the message tree and restore the replies on that path. Votes and approvals stay with the corresponding answer. Reloading resets the demo.
5. Compare `layout=inline` and `layout=workbench`, then open `layout=sidecar` or `layout=floating` to see the review plan. Mark a task complete, approve the reminder or collapse the floating panel. The page and conversation keep their state while the panel is closed.
6. Open `/en/?embed=assistant&layout=sidecar&style=ai-native`. Choose **Draft a handoff** in the project card. The local demo uses the current checklist to draft the remaining tasks and asks for approval in chat. Changing a task invalidates a pending draft. Rejecting leaves the plan untouched. Approving inserts the note in the plan until you remove it or reload. The note stays in the document when you browse other branches. No model or external service is contacted.
7. The shared catalogue guard checks reflow at 320 px and exercises the controls and assistant layouts in a real browser.

### Comparing the gallery screens

1. A guard opens an address (`/en/sheets?theme=dark`), enters a state with the same hooks as in the Angular gallery (`data-gallery-open`, `data-gallery-message`), and measures it.
2. The parity guard opens the same address in both galleries and compares the trees, the boxes, the styles and the key scripts.
3. The language menu opens the same address under the other locale's build.

## Examples

`test/gallery.config.mjs` is the whole configuration the guards need: the build, the guards' screens and playground states as they are, and the code samples in JSX the playground guard matches.

## Reference

- **Install:** None: private, never published.

## Security

Private and never published. Every text and code it shows is synthetic, and it handles no secret and no personal data. Its test build runs under a strict Content Security Policy (`script-src 'self'; style-src 'self'; require-trusted-types-for 'script'`), and every guard fails on a violation.

## Working on this package

A Vite build with the React Compiler, once per language (`scripts/build.mjs` into `dist-test/browser/<locale>`, under a strict Content Security Policy), the same addresses, screens, `data-gallery-*` hooks and texts as the Angular gallery (English from its extraction with `node scripts/texts.mjs`, Italian read from its catalogue), and every guard of `@keanui/ui-guards` in `test/`, held to its own trees recording (`recordings/trees.json`). No screen, state or guard test is left out (`test/complete.test.mjs`). The styles are the Angular gallery's (`src/_gallery.scss`, one line apart), in an unlayered sheet and, for the cascade guard's `?cascade=layered`, a layered one (`src/cascade.ts`). `./check reactgallery` runs lint, type check and `node scripts/test.mjs`; `node scripts/build.mjs && node serve.mjs` serves it on port 4291.
