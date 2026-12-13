# Agent stream client · `web/core/agent-core/`

![The thread controller, the transports, the SSE parser, the decoder, the reducer, the attachment states and the view model, with the interfaces that subscribe, the backend that is called and the contract that is followed](docs/overview.svg)

`@keanui/agent-core` is the framework-free client of the [agent stream](../../../contracts/agent-stream/README.md). It reads server-sent events from a `fetch` body, checks each AG-UI event at one boundary, and folds the stream with a pure reducer into a **thread**: a tree of messages made of typed parts (text with citations, reasoning, tool calls, activities, files). A controller on top sends, stops, retries, answers approvals and resumes a lost stream without ever running the model twice. The Angular and React agent interfaces subscribe to it and hold no logic of their own: what they say and show of a thread comes from its second entry, `@keanui/agent-core/view`, so both say and show the same. Markdown, components and styles are theirs, not this package's.

**Status:** first slice, closed until its first release · **Version:** 0.0.0 · **Used by:** the agent interfaces of B8 and C4

## The parts

| Part | What it does |
|---|---|
| SSE parser (`parseSse`) | Bytes to events, however the bytes are cut: inside a line, between a CR and its LF, inside one UTF-8 character. An event has an id only when it carried one. |
| Decoder (`decodeAgUi`) | Checks an event against the pinned protocol and our extensions. Unknown types, properties and kinds are dropped or stripped with a warning; a described field with a wrong value throws, naming the place and never the value. |
| Reducer (`reduce`) | `(thread, event or local action) → thread`. Pure, never changes its input, enforces the protocol's ordering, and returns the same thread for a frame it has already applied. |
| Fold (`applyFrame`, `foldRecording`) | Decoder and reducer together: the one path every frame takes, from the network, a resume or a recorded file. |
| Transports (`agUiHttpTransport`, `fakeTransport`) | The HTTP binding of the contract, and a transport that plays a recording, on a manual clock when a screen must freeze between two frames. |
| Thread controller (`createThread`) | Owns the thread; `getSnapshot` and `subscribe` fit `useSyncExternalStore` and a signal alike. |
| Attachments (`reduceAttachments`, `createAttachments`) | The life of a file in the composer: checked, uploaded with progress, ready or failed. |
| View model (`@keanui/agent-core/view`) | What every adapter says and shows of a thread, worked out once: what the status region announces and how often (`announcements`, `admit`), the status line of a run (`statusLine`), when the list follows the answer (`scrollPolicy`), the numbers of the sources (`citationNumbers`, `locatorText`), what a tool card shows (`prettyJson`, `resultText`, `toolTone`), what an approval card draws and sends (`readConfirmation`, `approvalView`, `toResumeEntry`, `decisionsComplete`) and the form of a question (`flatFields`, `formAnswer`). A separate entry with its own size budget; its message ids are those of the `@keanui/agent-css` catalogue, which its tests check. |

## Main flows

### Working with alternate conversations

1. Create one `createBranches()` instance from `@keanui/agent-core/view` per open conversation. The position returned by `branch(thread, thread.head)` on a non-empty thread counts variants in creation order, starting at one.
2. On an explicit user action, call `act(thread, { type: 'fork', id })` to keep the visible path through a message. The new thread has a fresh ID and only its cited sources. The other actions are `edit` with replacement `text`, `retry` on an answer, and `previous` or `next` on the last message. An edit or regeneration can reuse uploaded files. The server must authorize every new thread and file reference.
3. An unavailable action returns `undefined`. Otherwise switch controllers using the returned thread as `initial` and its ID as `threadId`. Only send when the result includes `send`. Navigation restores a saved snapshot without a request. Variants remain in memory until the host discards the collection. Open runs, pending decisions and truncated runs block switching. Resume a lost stream through the controller's own `retry()`.

### A run, a lost connection and its resume

![Send, the run, the fold, a lost connection, the resume from the log, and the two ways it ends](docs/resume.svg)

1. `send` shows the user's message at once (`pending`) and sets the run to `submitted`.
2. The transport POSTs the run. Each frame has a sequence number, the SSE `id:`.
3. Each frame is decoded and reduced; the thread keeps `lastSeq`. `RUN_STARTED` clears `pending`.
4. If the stream ends without `RUN_FINISHED` or `RUN_ERROR`, the run is not over: a `200` proves nothing. The status becomes `reconnecting`. If no frame of the run has arrived at all, the request may never have reached the server: it is POSTed again with the same run id, which the server takes as the same run.
5. After a wait that doubles each time, the controller asks the replay operation for the frames after `lastSeq`. It never POSTs a started run again, so no model call is repeated. A frame that arrives twice changes nothing; a frame past the next number (one was lost) is not applied and counts as a lost connection.
6. A terminal event closes the run, and the stream is read no further: a `[DONE]` marker or a late frame after it belongs to no run. If the log cannot be reached after the attempts allowed (3 by default), the run is shown as `truncated` and kept open on the wire: `retry` reads the log again later, or sends the same request again when nothing of the run ever arrived.

When a frame breaks the protocol, the run is shown as failed with code `malformed_event`, `malformed_frame` (not JSON, too large, or a sequence number that is not a positive safe integer) or `sequence_violation` (an order the protocol forbids, or a frame of another thread or run), and nothing after that frame is applied.

### An approval

1. A run ends with the interrupt outcome. The status is `awaiting-input`, `run.interrupts` holds what is asked, and the tool call it names is `awaiting-approval`. An approval card is drawn from the interrupt's confirmation (`confirmationOf(interrupt)`) only, never from text the model wrote.
2. `respond` takes an answer for **every** open interrupt: `resolved` with a payload, or `cancelled`. Leaving one out is refused (`resume_incomplete`); approving one whose `expiresAt` has passed is refused (`interrupt_expired`), cancelling it is not. `approvalAnswer(interrupt, true | false | { proposedArgs })` writes the answer to a tool approval, naming the confirmation that was shown. Only `true` approves; edited arguments are a proposal, which the server answers with a new call and a new confirmation to approve.
3. The answers are recorded in `run.answers` and no card changes yet. The next run carries them as `resume`, and its `RUN_STARTED` echoes how the server took each one: only that echo moves a call to `running` or `denied`, and a run that echoes no answer moves none. It goes on writing the same assistant message.
4. A refusal, or an answer that never reached a started run, leaves the interrupts open with `run.error` set, so the same question can be answered again.

### Stop

`stop` calls the cancel operation: closing the connection would not stop the run. The stream then ends with the cancelled outcome, the partial answer stays, and calls that never got a result are `cancelled`. A run whose stream was lost (`truncated`, still open on the wire) is cancelled too, and read from its log to that end. A cancel that fails is tried again with the same waits as a resume; if the server is never told, `stop` rejects with the transport's error and the run is left as it is: it is never shown as stopped on the client's word.

## Examples

Every example is taken from the tests in [`test/`](test/).

A thread on the HTTP transport, with the application's own `fetch` and headers:

```ts
import { agUiHttpTransport, createThread } from '@keanui/agent-core';

const controller = createThread({
  threadId: 't1',
  transport: agUiHttpTransport({ baseUrl: '/api', headers: async () => ({ Authorization: 'Bearer synthetic' }) }),
});
controller.subscribe(() => render(controller.getSnapshot()));
await controller.attach();                                  // join a run still going after a reload
await controller.send({ text: 'What is the notice period?' });
```

A recorded stream in a test or a gallery screen, with no network and no model:

```ts
import { createThread, fakeTransport, manualClock } from '@keanui/agent-core';

const clock = manualClock();
const controller = createThread({ threadId: 't1', transport: fakeTransport(recording, { clock, delayMs: 10 }), clock });
const done = controller.send({ text: 'Hello' });
await clock.advance(25);                                    // two frames in: the screen is frozen mid-stream
```

Folding a recording to compare it with its golden thread:

```ts
import { emptyThread, foldRecording } from '@keanui/agent-core';

assert.deepEqual(JSON.parse(JSON.stringify(foldRecording(emptyThread('t1'), frames))), golden);
```

Answering an approval, naming the confirmation that was shown; or proposing other arguments instead:

```ts
const [interrupt] = controller.getSnapshot().run.interrupts;
await controller.respond([approvalAnswer(interrupt, true)]);
// { interruptId: 'int1', status: 'resolved', payload: { approved: true, confirmationId: 'cf1', argumentsHash: 'sha256:9f2c' } }
approvalAnswer(interrupt, { proposedArgs: { subject: 'Summary (final)' } });
// payload: { approved: false, confirmationId: 'cf1', argumentsHash: 'sha256:9f2c', proposedArgs: { subject: 'Summary (final)' } }
```

The reducer alone:

```ts
let thread = reduce(emptyThread('t1'), { type: 'RUN_STARTED', threadId: 't1', runId: 'r1' }, 1);
thread = reduce(thread, { type: 'TEXT_MESSAGE_START', messageId: 'm1' }, 2);
reduce(thread, { type: 'TEXT_MESSAGE_START', messageId: 'm1' }, 2) === thread;   // a replayed frame
```

## Reference

- **Install:** `pnpm add @keanui/agent-core` from GitHub Packages once released (how a release works); the first release opens the package by removing `"private": true`.
- **The thread** is plain JSON, described by [`thread.schema.json`](../../../contracts/agent-stream/thread.schema.json): `messages` by id with `parentId` (a tree; `visiblePath(thread)` is the conversation shown), `head`, `sources`, `suggestions`, `run` (`status`: `idle`, `submitted`, `streaming`, `reconnecting`, `awaiting-input`, `error`; `end`: `complete`, `stopped`, `interrupted`, `error`, `truncated`; `interrupts`, `usage`), `agentState`, `lastSeq`, `warnings`. Citation and claim ranges index the part's text as a JavaScript string: the fold converts them from the wire's code points.
- **Controller:** `getSnapshot`, `subscribe`, `send`, `stop`, `retry`, `respond`, `attach`, `dispose`. Failures of a run are state, never rejections; a call that cannot apply rejects with an `AgentCoreError` (`busy`, `not_applicable`, `resume_incomplete`, `interrupt_expired`).
- **Options of `createThread`:** `threadId`, `transport`, `initial` (a restored thread), `clock`, `idGenerator` (default `crypto.randomUUID`), `retry` (default `{ attempts: 3, delayMs: 500 }`).
- **Extension points:** `Transport` (four methods), `Clock`, `AttachmentAdapter` (`validate`, `upload`, `remove`). `EXTENSION_NAMESPACE` is the name token of the extension events, in one constant.
- **Errors:** one class, `AgentCoreError`, with a stable `code`. Its message is ours and names a place in an event, never a value from the stream.
- **Size budget:** 15 kB gzipped for the whole public entry, bundled and minified; **12.2 kB** today, measured by `scripts/size.ts` in the build step of the check. No runtime dependency, and no access to the DOM or to `fetch` when the module is loaded.
- **Limits and known gaps.** Not built yet, though the thread's tree is ready for them: regenerate, edit and branch switching. Also later: frontend tools, the input adapter for the AI SDK stream, announcement and scroll policy, a history adapter, metrics. A tool call is sent back to the next run only with its result.

## Security

Everything a stream carries is untrusted: model text, tool arguments, tool results, source titles and addresses.

| Concern | What this package does |
|---|---|
| A hostile or broken stream | Decoded at one boundary against a closed description of every event; a wrong known field fails the run instead of being repaired. Warnings are capped at 100 and clip names from the stream to 80 characters. |
| Prototype pollution through JSON Patch or event names | Patches never write `__proto__`, read own members only, and never change a value in place; event and extension names are looked up as own keys. |
| Words put in the user's mouth | A run writes only into its own turn: an id from the stream is looked up from the head back to the last message the person wrote, never in an earlier turn or in the person's words. A user or system message the run writes (its own text events, or a snapshot that brings or changes one) is marked `untrusted`, never replaces a message of the same id, and goes back on the next run as the assistant's words. |
| Approval spoofing | An interrupt comes only from `RUN_FINISHED`; nothing in text, tool output or a custom event can create one. The answer set must cover every interrupt, and an expired one cannot be approved. An answer names the confirmation it approves, a call moves only by the server's echo, and the fold fails closed: anything but `approved: true` naming the confirmation shown denies the call. The server still decides: these checks are for the person, not the control. |
| Addresses in sources, results and files | Kept as data and never fetched here. What may be loaded or linked is the rendering packages' policy. |
| Reasoning and encrypted values | An encrypted value is stored and sent back unchanged, never parsed or shown. |
| Credentials | None are held: the application passes its own `fetch` and `headers`. Error messages never repeat values from the stream or a response body. |
| Cost | A resume reads the run log and never starts a run; attempts are bounded and wait longer each time. |

This package runs no model and holds no personal data of its own; the [AI security checklist](../../../docs/workflows/ai-security-checklist.md) is answered by the packages that do, which rely on the rows above for output handling in the browser.

## Working on this package

```sh
./check agentcore                              # lint, types, tests with coverage, build with the size budget
pnpm --filter @keanui/agent-core test            # tests and the coverage table
pnpm --filter @keanui/agent-core build           # build and measure the bundle
```

Tests run on Node's own runner with `fast-check` for properties, and need no network. Coverage must stay at 90% of lines and branches overall and 100% of `reduce.ts`, `chunks.ts`, `patch.ts` and `attachments.ts` (`scripts/coverage.ts`). The recorded streams of [`contracts/agent-stream/fixtures/`](../../../contracts/agent-stream/fixtures/) are the contract: a change of behaviour starts with a recording and its golden thread written by hand, then a failing test, then the code.

Diagram sources: [`docs/overview.d2`](docs/overview.d2), [`docs/resume.d2`](docs/resume.d2).

## MCP requests and interactive resources

The optional `@keanui/agent-core/mcp` entry handles the **client side** of [MCP elicitation](https://modelcontextprotocol.io/specification/2025-11-25/client/elicitation) and inline [MCP Apps 2026-01-26](https://github.com/modelcontextprotocol/ext-apps/blob/main/specification/2026-01-26/apps.mdx). Keep one host per authenticated server and active thread. Pass it as `mcp` to [React](../../react/agent-ui/README.md) or [Angular](../../angular/agent-ui/README.md). It works alongside the AG-UI stream and never interprets model text as an instruction to ask for data, grant permission or open an app.

### Ask the reader

Register this handler on the application's authorized MCP client before connecting. The host advertises form mode, adds URL mode for explicitly trusted origins and advertises the UI extension when a proxy is configured. With the TypeScript SDK 1.x, pass its capabilities into the client constructor. The SDK manages the transport, request IDs, authentication and notifications.

```ts
import { Client } from '@modelcontextprotocol/sdk/client/index.js';
import { ElicitRequestSchema } from '@modelcontextprotocol/sdk/types.js';
import { createMcpHost, mcpAppUri } from '@keanui/agent-core/mcp';

const mcp = createMcpHost({
  threadId: 'demo',
  serverName: 'Calendar',
  urlOrigins: ['https://connect.example.test'],
  proxyUrl: 'https://sandbox.example.test/proxy',
});

const client = new Client({ name: 'Calendar', version: '1' }, { capabilities: mcp.capabilities });
client.setRequestHandler(ElicitRequestSchema, mcp.onElicit);
// Connect the application’s authenticated transport here.
```

- Form mode supports strings, numbers, integers, booleans, single and multiple choices, labels, defaults and bounds. Invalid forms remain open. Unsupported schemas fail closed. Only requested fields reach the result. Never collect secrets in a form. Validate answers on the server as well.
- URL mode shows the exact HTTPS destination for an explicit choice. An accepted URL carries no form data. Track completion separately via the server's `notifications/elicitation/complete` and `elicitationId`. Acceptance alone cannot establish that authorization succeeded.
- Requests are shown in order. Decline and cancel are distinct. An aborted request resolves as cancelled. Disconnect the client or unbind the handler when leaving a conversation, and call `mcp.cancelAll()` if you own the lifecycle.

### Show a tool result as an app

For a tool from the same authorized server, check the metadata and verify the returned URI before opening a resource. Include only arguments and results intended for that app.

```ts
const uri = mcpAppUri(tool);
if (uri) {
  const { contents } = await client.readResource({ uri });
  const resource = contents.find(item => item.uri === uri);
  if (resource && typeof resource.text === 'string') {
    mcp.openApp({
      title: 'Calendar',
      resource: { uri, mimeType: resource.mimeType ?? '', text: resource.text },
      arguments: { week: 24 },
      result: { content: [{ type: 'text', text: 'Three events' }] },
    });
  }
}
```

Apps require a trusted MCP Apps sandbox proxy on a **separate, dedicated origin**, HTTPS in production. Without `proxyUrl` they are disabled. The proxy must restrict embedding to your host, check the message source and origin, apply a restrictive CSP, and place the resource in a second sandbox with scripts only. Do not serve the proxy on an authenticated application domain. Use the [official host guide](https://apps.extensions.modelcontextprotocol.io/api/) for deployment. The [Chromium test](../../catalogue/test/mcp.test.mjs) uses a test-only proxy with no network access.

The host accepts text resources of type `text/html;profile=mcp-app` with a `ui://` URI. Inline apps get initialization, input, result and bounded resize. Other requests, including tool calls, file downloads, external navigation and model context changes, are denied. Closing or replacing an app disposes its frame and message listener. Tool execution still requires the separate approval flow.
