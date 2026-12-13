# React assistant · `@keanui/agent-ui-react`

![The application gives useAssistant a transport and renders the conversation through the shared UI, MCP cards, approvals and styles](docs/overview.svg)

## Main flows

1. Call `useAssistant` with a stable conversation ID and the base URL of the [AG-UI service](../../../contracts/agent-stream/), or a stable custom transport. The hook subscribes with `useSyncExternalStore`. Unmounting ends local subscriptions and in-flight uploads. Only an explicit stop asks the server to cancel.
2. Render `Assistant` inside `UiProvider`. It reuses the panel, composer, five layouts, keyboard shortcuts, clipboard, source excerpts and feedback controls of [the React UI](../ui/README.md). Tool approvals, MCP forms and isolated app regions use the same `Card` and `Button` as the surrounding page. Each card retains its native section or form. Add the regular UI styles and `@keanui/agent-css/all.css` to the application. The same locale selects both sets of messages.
3. The core retries a lost connection and can replay the server log. To rejoin a live run after loading a page, supply a saved thread in `initial` and call `assistant.attach()` once on demand. A failure offers a retry. The core distinguishes truncated and failed runs.
4. An interrupt pauses sending. The card validates the guard confirmation and shows the tool's arguments. Changing them proposes a new call subject to a fresh check. Several choices go together. Editing a pending answer invalidates the choice. Expired requests can only be cancelled. A stronger sign-in is unavailable in this adapter, so its approval button stays absent.
5. Turn on `branching` for editable turns, regeneration, forks, navigation and votes. A fork has its own server thread ID. Only the visible prefix and its evidence continue into it. Drafts reset when the conversation changes. Upload or remove queued attachments before switching.
6. Pass a thread-scoped MCP host to receive elicitation cards and an embedded app. The host answers protocol requests separately from the AG-UI stream and tool approvals. Switching threads or unmounting cancels outstanding requests.

## Examples

In a workspace consuming the built packages, use the contract's base URL. The first request below posts to `/api/agent/threads/demo/runs`.

```tsx
import { Assistant, useAssistant } from '@keanui/agent-ui-react';
import { UiProvider } from '@keanui/ui-react';

export function Chat() {
  const assistant = useAssistant({ threadId: 'demo', endpoint: '/api', branching: true });
  return <UiProvider locale="it"><Assistant controller={assistant} /></UiProvider>;
}
```

For custom headers or a test service, pass a stable `transport` instead of `endpoint`. Thread options including the upload adapter are read at the start of each session. Changing the endpoint, transport identity or root thread ID starts a fresh session. The callbacks can change on each render.

```tsx
import type { AssistantOptions } from '@keanui/agent-ui-react';

export function Workbench(options: AssistantOptions) {
  const assistant = useAssistant(options);
  return <Assistant controller={assistant} layout="workbench" />;
}
```

- Supply an `attachments` adapter with `upload(file, { signal, onProgress })` and optional `validate` and `remove`. The app chooses the file service. Sending waits until all files are ready, including file-only turns.
- Use `onHistory(thread)` to retain committed snapshots, including the initial one. Effects can repeat in development. Deduplicate writes and store protected data only with appropriate permission. Branch indexes and feedback are in memory. Persist feedback using `onFeedback(messageId, value, threadId)`.
- The headless API exposes `thread`, `path`, `status`, `files`, `send`, `stop`, `retry`, `attach`, `act` and `respond`. The server validates every resume entry. Pass `onSource` to the component to resolve an application reference, or `onError` to handle rejected operations.

## MCP forms, links and apps

Create a stable host per trusted MCP connection and conversation. The application connects that host to its authenticated client. The following example receives a host from the application.

```tsx
import type { McpHost } from '@keanui/agent-core/mcp';
import { Assistant, useAssistant } from '@keanui/agent-ui-react';

export function ConnectedChat({ host }: { host: McpHost }) {
  const assistant = useAssistant({ threadId: host.threadId, endpoint: '/api', mcp: host });
  return <Assistant controller={assistant} />;
}
```

Forward the client's verified `elicitation/create` parameters and abort signal to `host.elicit(params, signal)`. Return its promise to the requesting client. The card validates form values, distinguishes explicit false from an unanswered field and lets the user accept, decline or cancel. An approved HTTPS destination appears as a link before the user chooses to open it. Acceptance alone never opens the link or proves that the external flow completed.

App resources and permissions belong to the [shared MCP host](../../core/agent-core/README.md). The card gives it a mount point and releases the view when it closes. Keep elicited content and private app data out of model transcripts. Never request credentials in a form.

## Security and verification

The assistant renders each answer using the exported `AgentMarkdown` component and the shared [closed Markdown tree](../../core/agent-markdown/). HTML stays inert, remote images are blocked and links reveal their destination before navigation. Numbered citations open the matching source excerpt. User messages remain plain text.

The UI omits system instructions, private reasoning, opaque values and raw tool results. The guarded confirmation is the only place tool arguments are displayed. Uploaded file references and history snapshots belong to the application.

Unreleased. Run `./check agentuireact` from the repository root. Tests use synthetic contract recordings, React StrictMode and a simulated SSE service. The standalone Angular message list, source sheet, step-up integration and accessibility parity guard are still separate milestones.
