# Streaming Markdown · `@keanui/agent-markdown`

![The block scanner, parser, policy and closed tree of a Markdown stream](docs/overview.svg)

## Main flows

1. `createMarkdownStream(policy).update(text, { streaming })` splits the accumulated text into blocks. While an answer streams, the scanner repairs the open tail so incomplete markers stay out of the rendered answer. Closed blocks retain their identity across updates unless a new definition changes their references.
2. `parseBlock` uses micromark and mdast to read Markdown, then builds a closed tree of `SafeNode` values. The policy filters addresses, drops HTML nodes and bounds depth and node count. A block over budget becomes literal text.
3. `applyCitations` uses half-open UTF-16 offsets in the source to mark cited text and add numbered markers. A consumer renders the tree with its own templates.

## Examples

```ts
import { createMarkdownStream, renderPolicy } from '@keanui/agent-markdown';

const stream = createMarkdownStream(renderPolicy({ links: { protocols: ['https:'] } }));
const [partial] = stream.update('A **short', { streaming: true });
const [final] = stream.update('A **short answer**.', { streaming: false });
```

Use `parseBlock` for a single complete block and `plainText` to read the text of a tree. `levelsBefore` and `placeHeadings` place the headings of an answer under the heading of its message without skipping a level (WCAG 1.3.1), the same for every adapter. Import the test corpus from `@keanui/agent-markdown/corpus` only where it is needed. Math is opt-in and the Angular adapter renders its TeX source as code.

## Security

See the [threat model](docs/threat-model.md) and the [AI security checklist](../../../docs/workflows/ai-security-checklist.md).

| Item | Evidence or scope |
|---|---|
| 1 | [Threat model](docs/threat-model.md). |
| 2 | The parser returns data and performs no effect. |
| 3 | Tool authorization belongs to the server. |
| 4 | The parser accepts text and policy, with no credentials. |
| 5 | [Corpus tests](test/corpus.test.ts) treat all Markdown as untrusted. |
| 6 | The parser has no composer. |
| 7 | Retrieval belongs to the server. |
| 8 | Image nodes carry an address and alternative text. The parser performs no image analysis. |
| 9 | Memory belongs to the server. |
| 10 | Confirmation belongs to the adapter and server. |
| 11 | The parser has no confirmation control. |
| 12 | The parser returns data. The Angular gallery's [browser run](../../angular/gallery/test/agent.e2e.test.mjs) sees no request for the whole corpus. |
| 13 | Code fences are text. Tool execution belongs to the server. |
| 14 | [Policy tests](test/policy.test.ts) cover depth and node budgets. |
| 15 | [Corpus tests](test/corpus.test.ts) exercise output filtering; the Angular gallery runs the corpus in Chromium too ([test](../../angular/gallery/test/agent.e2e.test.mjs)). |
| 16 | Disclosure belongs to the application. |
| 17 | [Citation tests](test/citations.test.ts) exercise ranges and markers. |
| 18 | The [corpus](src/corpus.ts) uses synthetic data. |
| 19 | Routes belong to the application and server. |
| 20 | A stream retains its working blocks in memory and exposes `reset()`. |
| 21 | Owner decision pending. |
| 22 | See the [dependency notices](THIRD_PARTY_NOTICES.md) and [lockfile](../../../pnpm-lock.yaml). |
| 23 | The parser has no MCP interface. |
| 24 | [Corpus tests](test/corpus.test.ts) cover attacks, benign inputs and known gaps. |
| 25 | [Mutation tests](test/mutation.test.ts) turn each policy rule off and require a corpus failure. |
| 26 | Live red team pending. |
| 27 | Auditing belongs to the application and server. |
| 28 | See the [runbook](../../angular/agent-ui/docs/runbook.md). |

The public entry measures **33,064 bytes gzipped** against a 45,000 byte budget. The [build](scripts/size.ts) measures the bundled entry with dependencies. Tests enforce 90% line and branch coverage overall and 100% for `policy.ts` and `url.ts`. The build plan assigns this package to `./check agentcore`.

[Diagram source](docs/overview.d2) · [Changelog](CHANGELOG.md)
