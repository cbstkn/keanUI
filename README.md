# keanUI

An MIT-licensed frontend workspace for Angular, React and plain HTML. The shared [manifest](web/core/ui-core/src/manifest.ts) defines the component inventory. Both framework adapters use the same [design tokens](design/README.md), [logic](web/core/ui-core/README.md) and [CSS](web/core/ui-css/README.md). The [Web Components](web/elements/README.md) cover a subset of the inventory.

## Start here

Use Node.js 24.23.0 and pnpm 11.25.0. Run these commands at the root of the checkout.

```sh
pnpm install --frozen-lockfile
pnpm catalogue:build
pnpm catalogue:serve
```

Open [the catalogue](http://127.0.0.1:4173/) or jump to [styles](http://127.0.0.1:4173/#styles), [the desktop demo](http://127.0.0.1:4173/#desktop) or [a document with an assistant](http://127.0.0.1:4173/#assistant?style=ai-native&layout=sidecar). The server binds to loopback. The catalogue includes local fonts and demo data. The build output is `web/catalogue/dist/`.

Start with the [12 essentials](http://127.0.0.1:4173/#overview?group=essentials&lang=en) or add a task in [My list](http://127.0.0.1:4173/#list?lang=en). Use **+** to collect configured controls, give repeated fields distinct roles and copy an example or instructions for an agent. The [catalogue guide](web/catalogue/README.md) covers the Angular, React and HTML options.

Try all 13 [interactive inputs](http://127.0.0.1:4173/#inputs?lang=en) together or open the [form cards](http://127.0.0.1:4173/#overview?group=forms&lang=en) for individual examples. The catalogue has 59 live examples across Angular and React. The HTML bundle registers 27 custom elements.

## Use the library

The source is available under MIT. The package manifests set `private: true` to prevent accidental registry publication. Import them from a pnpm workspace containing the packages and their dependencies. Package names in examples identify local modules. No registry account or published release is required. Use `workspace:*` for local dependencies and build dependencies before starting your application.

| Need | Entry point |
| --- | --- |
| Angular components, directives and providers | [@keanui/ui](web/angular/ui/README.md) |
| React components and hooks | [@keanui/ui-react](web/react/ui/README.md) |
| Standalone custom elements | [HTML integration](web/elements/README.md) |
| Selection, tags, numbers, codes, dates, times, sliders and toggles | [Shared inputs and value types](web/core/ui-inputs/README.md) |
| Form validation, keyboard controls, data and appearance | [Controllers](web/controllers.md) |
| Streaming, cancellation, attachments, MCP and approvals | [Client](web/core/agent-core/README.md), [Angular](web/angular/agent-ui/README.md), [React](web/react/agent-ui/README.md) |
| Home panels | [Angular](web/angular/home-ui/README.md), [React](web/react/home-ui/README.md) |
| Design, integration and refactoring skills | [Design](skills/keanu-design/SKILL.md), [Use components](skills/keanu-ui/SKILL.md), [Refactor](skills/keanu-refactor/SKILL.md) |

Use `@keanui` for packages. In Angular import `KeanuButton`, `KeanuTable` or `KeanuCard` from `@keanui/ui` and write `<button kButton variant="primary" icon="add">New project</button>`, `<div kTable …></div>` or `<article kCard>…</article>`. See the [Angular migration guide](web/angular/ui/README.md#angular-template-migration). The React card imports `Card` from `@keanui/ui-react`. Both render the `.keanu-card` class. CSS variables begin with `--keanu-`. With the style presets loaded, select a visual style with `data-keanu-style="spatial"` and the theme independently with `data-keanu-theme="dark"` on the document root.

The [catalogue guide](web/catalogue/README.md) explains how to copy a working example. Assistant demos use synthetic inputs. Production transports require your own authenticated endpoints. The [agent stream](contracts/agent-stream/README.md) and [home](contracts/home/README.md) directories contain frontend contract references and test fixtures. No backend is bundled.

## Verify a change

```sh
pnpm --filter ./web/guards exec playwright install chromium
./check repo
pnpm --workspace-concurrency=2 -r --filter '!./web/angular/gallery' --filter '!./web/react/gallery' run test
```

Run `./check gallery` and `./check reactgallery` for the longer browser suites, and `./check parity` to compare the two accessibility trees. Rebuild historical design studies with `node docs/research/2026-12/ui-2026/mockups/render.ts` followed by `node scripts/studies.mjs`. Rebuild package diagrams with `bash scripts/diagrams.sh`.

## License

The original keanUI code and documentation are available under the [MIT License](LICENSE), including for commercial use. Keep the copyright and permission notice in copies or substantial portions of the software.

Third-party material keeps its own terms. See the [Material Symbols](design/THIRD_PARTY_NOTICES.md), [flags](web/angular/ui/THIRD_PARTY_NOTICES.md), [React notices](web/react/ui/THIRD_PARTY_NOTICES.md), [Markdown dependencies](web/core/agent-markdown/THIRD_PARTY_NOTICES.md), [Devicon](docs/diagrams/icons/LICENSES.md), [AG-UI schema](contracts/agent-stream/ag-ui-1.0.LICENSE), [Geist](docs/research/2026-12/ui-2026/mockups/fonts/OFL.txt) and [Inter](docs/research/2026-12/ui-2026/mockups/fonts/OFL-inter.txt). Keep third-party notices and font licences with their assets.
This repository does not publish packages or deploy a site automatically.
