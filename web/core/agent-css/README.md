# Agent component styles · `@keanui/agent-css`

![The adapter reads the component contract and loads styles built on shared design tokens](docs/overview.svg)

## Main flows

1. An adapter reads `AGENT_MANIFEST` for the component parts, options, states, token roles and message IDs. It supplies the HTML and ARIA for those parts.
2. The application loads the styles above its brand tokens and shared UI styles. Sass combines the component mixins into an unlayered bundle, a layered bundle, or individual component files.
3. English and Italian catalogues share message IDs and placeholders. `agentMessage` formats a catalogue message for an adapter that reads the catalogues directly.
4. Both adapters use the `agent-mcp` card for server questions and isolated apps. Its fields, actions and errors stay in the host. Inner app content has its own styles.

## Examples

```scss
@use '@keanui/agent-css/scss' as agent;

@include agent.styles($layer: 'keanu.components');
```

For compiled CSS, load `@keanui/agent-css/all.css`, `@keanui/agent-css/layered.css` or an entry such as `@keanui/agent-css/components/agent-composer.css`. Load the base UI styles first for cards, buttons and fields. When loading individual styles, include the card stylesheet for approvals, MCP forms and apps, tool disclosures and the composer. The agent stylesheet supplies the layout and state indicators.

```ts
import { AGENT_MANIFEST, agentMessage, partClass } from '@keanui/agent-css';

const roots = AGENT_MANIFEST.map((entry) => partClass(entry, 'root'));
const label = agentMessage('keanu.agentSuggestions.label', {}, 'en');
```

## Security

The package ships styles and static contract data. See the [AI security checklist](../../../docs/workflows/ai-security-checklist.md).

| Item | Evidence or scope |
|---|---|
| 1 | The [renderer threat model](../agent-markdown/docs/threat-model.md) covers the adapter. |
| 2 | No actions. |
| 3 | No tools. |
| 4 | No credentials. |
| 5 | No processing of stream content. |
| 6 | No handling of pasted material. |
| 7 | No retrieval. |
| 8 | No media analysis. |
| 9 | No memory. |
| 10 | No confirmation handling. |
| 11 | No confirmation handling. |
| 12 | No network operations. |
| 13 | No code execution from stream content. |
| 14 | No run budgets. |
| 15 | Output filtering belongs to the parser and adapter. |
| 16 | The [catalogues](i18n/) supply the disclosure text to the adapter. |
| 17 | The adapter owns citation behavior. |
| 18 | [Tests](test/) use synthetic content. |
| 19 | No routes. |
| 20 | No retained stream data. |
| 21 | No model or data processing. |
| 22 | See the [dependency notices](THIRD_PARTY_NOTICES.md) and [lockfile](../../../pnpm-lock.yaml). |
| 23 | No MCP interface. |
| 24 | The adapter owns browser corpus tests. |
| 25 | The parser owns policy mutation tests. |
| 26 | No model or agent runtime. |
| 27 | No audit events. |
| 28 | See the [adapter runbook](../../angular/agent-ui/docs/runbook.md). |

The build plan assigns this package to `./check agentcore`. The [style tests](test/styles.test.ts) enforce selector and token rules, and the [catalogue tests](test/catalogue.test.ts) check translation parity.

[Diagram source](docs/overview.d2) · [Changelog](CHANGELOG.md)
