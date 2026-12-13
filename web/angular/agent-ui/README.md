# Angular agent interface · `@keanui/agent-ui`

![Angular components read a thread signal, draw a safe Markdown tree and use the shared styles and catalogues](docs/overview.svg)

## Main flows

1. `provideAssistant` configures one conversation for a page. It uses `provideAgentThread`, which binds a thread controller to a component and disposes a controller it creates when that component is destroyed. Stream updates reach the view at most once per animation frame. The message list follows the answer while the reader stays near the end and offers a jump control when they scroll away.
2. The composer uses `KeanuCard` on its native form and `KeanuButton` for send and stop. Tool disclosures, approvals and MCP prompts use the same primitives from [the Angular UI](../ui/README.md). The composer submits a draft or stops an active run. Drafts stay in the field when a send is refused. An optional attachment adapter validates and uploads files and the composer waits for the uploads before sending them.
3. Assistant text becomes a [closed Markdown tree](../../core/agent-markdown/README.md). Angular draws it with templates. Source markers show the cited passage and open a sheet with the message's sources. A status region exists before streaming and announces up to four changes per run. Stream updates leave focus where the person placed it.
4. The thread draws approval cards from open interrupts. A card displays the exact tool arguments and the confirmation details when valid. Approve, reject, change the arguments or answer through the card. Changed arguments are a proposal, never an approval: the server checks them as a new call and asks again with a new card. A call without a confirmation of the guard can only be refused. With several interruptions, the person sends all decisions together. Expiry disables resolution and leaves a cancellation choice. The server checks every decision again.
5. An optional [MCP host](../../core/agent-core/README.md) shows a server question or an isolated application inside the active conversation. The Angular adapter cancels pending requests and removes the app when leaving the thread. MCP input is separate from the AG-UI tool approval flow.

## Examples

### Start with one provider

```ts
import { Component } from '@angular/core';
import { KeanuAgentAssistant, provideAssistant } from '@keanui/agent-ui';

@Component({
  selector: 'example-chat',
  imports: [KeanuAgentAssistant],
  providers: [provideAssistant({ threadId: 'demo', endpoint: '/api', branching: true })],
  template: '<keanu-agent-assistant />',
})
export class Chat {}
```

The standard composition includes messages, source selection, approval cards, a status region, the activity indicator and a composer. It hides reasoning by default. The page scrolls unless you set `layout="fill"` in a bounded container. Inputs include `width`, `placeholder`, `maxLength` and `disabled` for the composer. Listen to `(sent)` and `(opened)` for submitted messages and opened sources. Provide the controller on each conversation host to keep instances independent.

- `endpoint` is the [AG-UI service](../../../contracts/agent-stream/README.md) base URL. A send posts to `/api/agent/threads/demo/runs` in this example. Alternatively pass `transport` to supply credentials or an existing client.
- For uploads, pass an `attachments` adapter implementing `AttachmentAdapter<File>` and optional `limits` such as `{ maxFiles: 3 }`. Supply `ui` for Markdown policy and pagination.
- Opt in to `branching` to edit questions, regenerate replies, fork after a turn and travel between conversations. Each fork gets a new thread ID. Remove or send pending attachments before switching. The optional `onFeedback(messageId, value, threadId)` callback receives `up`, `down` or `null` when a reader toggles a vote. Switching branches resets the local vote indicators. The server must allow the new thread and check access to any reused files. The [shared branch model](../../core/agent-core/README.md#working-with-alternate-conversations) keeps the alternate threads in memory.
- Use `injectAgentThread()` for the current thread signal and actions. To restore a trusted snapshot, pass `initial` with its matching `threadId`. Call `attach()` to reconnect to a run already in progress. The optional `onHistory` callback receives the displayed thread when it changes. These snapshots may include private data and opaque state. Apply the application's retention and access rules and never log raw snapshots.

### Connect MCP elicitation and apps

Use one host per conversation and authenticated MCP server. Supply the host to the component's provider and register its elicitation callback with your MCP client. For a single conversation the configuration can be as small as this.

```ts
import { createMcpHost } from '@keanui/agent-core/mcp';
import { provideAssistant } from '@keanui/agent-ui';

const mcp = createMcpHost({
  threadId: 'demo',
  serverName: 'Weather',
  urlOrigins: ['https://connect.example.test'],
  proxyUrl: 'https://sandbox.example.test/',
});
const providers = provideAssistant({ threadId: mcp.threadId, endpoint: '/api', mcp });
```

Pass verified `elicitation/create` parameters and the request's abort signal to `mcp.elicit(params, signal)`. Return its result to that server. A form displays its defaults, descriptions and validation errors. The URL mode shows the HTTPS destination and requires the reader to choose whether to open it. Accepting a request, declining it and cancelling it are separate operations. Never ask for secrets through the form.

For an authorized app, fetch its declared UI resource through the application’s MCP client and pass the result to `mcp.openApp({ title, resource })`. The app needs the host's supported sandbox proxy on a separate origin. The Angular template exposes only the title, server identity, frame container, close button and generic failure state. Keep authentication, authorization and server selection in application code. Opening a conversation branch cancels the previous host's outstanding requests. Stop routing work to inactive hosts.

### Compose individual parts

```ts
import { Component } from '@angular/core';
import { agUiHttpTransport } from '@keanui/agent-core';
import {
  KeanuAgentComposer, KeanuAgentMessages, KeanuAgentSources, KeanuAgentThread,
  provideAgentThread, provideAgentUi,
} from '@keanui/agent-ui';

@Component({
  selector: 'example-agent',
  imports: [KeanuAgentThread, KeanuAgentMessages, KeanuAgentComposer, KeanuAgentSources],
  providers: [
    ...provideAgentThread(() => ({
      threadId: 'example-thread',
      transport: agUiHttpTransport({ baseUrl: '/api' }),
    })),
    provideAgentUi({ reasoning: 'hidden' }),
  ],
  template: `
    <keanu-agent-thread layout="flow">
      <keanu-agent-messages />
      <keanu-agent-sources />
      <keanu-agent-composer />
    </keanu-agent-thread>
  `,
})
export class ExampleAgent {}
```

Load the [agent stylesheet](../../core/agent-css/README.md) with the design tokens and base UI styles. Use `layout="fill"` inside a bounded container so the messages scroll inside the thread. Add `@keanui/agent-ui/i18n/messages.it.json` to the Angular application's Italian translations. See the [public API](src/public-api.ts) for attachment, tool-renderer, announcer and step-up providers.

## Security

The stream carries untrusted content. See the [threat model](../../core/agent-markdown/docs/threat-model.md), [AI security checklist](../../../docs/workflows/ai-security-checklist.md) and [runbook](docs/runbook.md).

| Item | Evidence or scope |
|---|---|
| 1 | The [threat model](../../core/agent-markdown/docs/threat-model.md) covers Markdown, tools and approvals. |
| 2 | [Approval specs](src/approval/approval.spec.ts) cover explicit decisions and expiry without sending. |
| 3 | Tool authorization belongs to the server. |
| 4 | The application supplies transport credentials. [Source checks](test/sources.test.ts) cover storage restrictions. |
| 5 | [Tool specs](src/tool-call/tool-call.spec.ts) cover plain-text output. [Approval specs](src/approval/approval.spec.ts) cover the tainted warning. |
| 6 | [Attachment specs](src/attachments/attachments.spec.ts) cover pasted files. Long pasted text as a separate part is deferred. |
| 7 | Retrieval belongs to the server. |
| 8 | Attachments retain media type. Image previews perform no text extraction. |
| 9 | Memory belongs to the server. |
| 10 | [Approval specs](src/approval/approval.spec.ts) cover interrupts, exact arguments, hash, expiry and changed arguments. An answer names the confirmation it was shown (`confirmationId`, `argumentsHash`); changed arguments are a proposal the server checks and asks about again; a call without a confirmation can only be refused. Server confirmation is a separate check. |
| 11 | [Approval specs](src/approval/approval.spec.ts) exercise explicit approval and keyboard behavior. |
| 12 | Default Markdown policy blocks images and prompts before external links. The [gallery's browser run](../gallery/test/agent.e2e.test.mjs) sees no request beyond the build for the whole corpus. |
| 13 | Tool execution belongs to the server. |
| 14 | [Composer specs](src/composer/composer.spec.ts) cover stop. Retry and resume follow user actions. |
| 15 | [Source checks](test/sources.test.ts) enforce template-only rendering. The server owns secret and canary checks. |
| 16 | The composer displays AI disclosure and messages label the assistant. Owner review is pending. |
| 17 | [Source specs](src/sources/sources.spec.ts) cover markers, the source panel and grounding. |
| 18 | [Source checks](test/sources.test.ts) cover console logging. Recordings are synthetic. |
| 19 | Routes belong to the application and server. |
| 20 | The thread stays in memory. [Attachment specs](src/attachments/attachments.spec.ts) cover preview URL revocation. |
| 21 | Owner decision pending. |
| 22 | See the [dependency notices](THIRD_PARTY_NOTICES.md) and [lockfile](../../../pnpm-lock.yaml). |
| 23 | MCP belongs to the server. |
| 24 | The [Markdown corpus](../../core/agent-markdown/test/corpus.test.ts) runs in Node, and in Chromium at 320 px in the [gallery](../gallery/test/agent.e2e.test.mjs): no request, nothing run, nothing outside the allow-list, whole and as it arrives. |
| 25 | [Policy mutation tests](../../core/agent-markdown/test/mutation.test.ts) belong to the Markdown package. |
| 26 | Live red team pending. |
| 27 | The server audits tool actions. The `decided` event carries IDs and decision kind for application telemetry. |
| 28 | See the [runbook](docs/runbook.md). |

Model regression gate 8 does not apply because these packages run no model. In the browser, the [gallery](../gallery/README.md) draws every recording of the contract (whole, asking and arriving) under the guards of every screen, including the accessibility trees, and runs the security corpus. The 50,000-character phone profile is measured in Node only; its browser run is pending.

## Working on this package

The build plan assigns the Angular package to `./check agentui`. The [streaming specs](src/streaming.spec.ts) exercise recorded streams through the real controller. The [catalogue test](test/catalogue.test.ts) checks extracted English messages and the Italian specs exercise translated components. The view models the components draw from (what the status region says, the status line, scrolling, source numbers, tool and approval cards, question forms) live in `@keanui/agent-core/view` and the heading outline in `@keanui/agent-markdown`, with their tests and full coverage there, so that the React twin uses the same ones.

Deferred features include KaTeX and Shiki, read-aloud, dictation, voice, queued messages and long pasted text as a separate part. Math displays TeX source, code blocks are unhighlighted, and sending during a run keeps the draft for later.

[Diagram source](docs/overview.d2) · [Changelog](CHANGELOG.md)
