# Shared web packages · `web/core/`

![The framework-free packages that Angular and React share, who installs them and the contract they follow](docs/overview.svg)

What the Angular and React component sets have in common, written once: the stylesheet, the logic and the component manifest, the client of the agent stream, safe streaming Markdown, and the agent styles. None of them depends on a framework, so a second framework costs a thin wrapper, and "the two sets are equal" can be proved by a test.

| | |
|---|---|
| **Status** | Five shared packages implemented in the workspace, unreleased. |

See [the native controller guide](../controllers.md) for forms, data, appearance, keyboard actions and assistant integration.

## What lives here

| Folder | Package | Holds | Check |
|---|---|---|---|
| [`ui-css/`](ui-css/README.md) | `@keanui/ui-css` | Component styles in CSS layers, class and state attributes only | `./check webcore` |
| [`ui-core/`](ui-core/README.md) | `@keanui/ui-core` | Stores, feedback queue, pager and sheet models, texts, the component manifest | `./check webcore` |
| [`agent-core/`](agent-core/README.md) | `@keanui/agent-core` | SSE parser, AG-UI decoder, reducer, transports, thread controller | `./check agentcore` |
| [`agent-markdown/`](agent-markdown/README.md) | `@keanui/agent-markdown` | Streaming Markdown to a safe tree | `./check agentcore` |
| [`agent-css/`](agent-css/README.md) | `@keanui/agent-css` | Styles of the agent components | `./check agentcore` |

## How it connects

A domain uses another only through what it publishes: a package, a contract, a module output. Reading the diagram arrow by arrow:

- [`web/angular/`](../angular/ui/README.md) and [`web/react/`](../react/ui/README.md) wrap these packages and install nothing else of each other.
- `@keanui/agent-core` follows the contract [`contracts/agent-stream/`](../../contracts/agent-stream/README.md) and folds its fixtures to golden threads.
- [`@keanui/ui-guards`](../guards/README.md) reads the manifest of `@keanui/ui-core` to know what every component must show.
- The rules of these packages: no runtime dependency unless the package says so, no DOM access when a module loads, a size budget in each README, coverage of 90% (design rationale, design rationale).

Diagram source: [`docs/overview.d2`](docs/overview.d2), drawn as described in the [diagram guide](../../docs/diagrams/README.md).
