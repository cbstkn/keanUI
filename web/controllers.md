# Choose a frontend integration

Start with the [catalogue](catalogue/README.md). Each code example lists the behaviour owned by the control and the inputs and callbacks owned by the application. The setup page contains complete [recipes](catalogue/site/recipes.mjs) checked against both frameworks. All packages are under development in this workspace.

1. For a button, status or other simple control, use native markup or the ready component. Keep its browser semantics. A static label needs no hook.
2. When several controls share state, mount one controller per feature. Read `state` in React or `state()` in Angular. Use the same controller's methods in event handlers. For external state, use controlled inputs and change events.
3. For custom rendering, bind a [plain TypeScript store](core/ui-core/README.md). For plain HTML pages, use the [optional Web Components bundle](elements/README.md). Check its smaller tag list before choosing it.

## Pick the native API

| Task | React | Angular | What the application owns |
|---|---|---|---|
| Subscribe to a store | `useStore` | `injectStore` | Store scope and initial state |
| Validate forms | `useForm`, `useSegmentedField` | Reactive Forms, `KeanuField`, segmented value accessor | Localized messages, validation rules and save |
| Search, sort, select, page | `useDataTable` and `Table` | `injectDataTable` and `KeanuDataTable` | Source rows, row identity, columns |
| Edit several filters | `useFilters` | `injectFilters` | Set initial values, patch or reset, decide how to apply |
| Load suggestions | `useAutocomplete` | `injectAutocomplete` | Loader, visible suggestions, labels and keyboard selection |
| Transfer one file | `useUpload` | `injectUpload` | Validate and send. Forward the provided signal to the transport |
| Change brand, style or theme | `useTheme` | `injectTheme` | Load CSS once, use one owner per target, call `patch` |
| Remember local settings | `usePreferences` | `injectPreferences` | Key per user and schema, safe default, runtime type guard |
| Bind shortcuts | `useHotkeys` | `injectHotkeys` | Map lower-case chords such as `mod+shift+p` to actions with visible alternatives |
| Reorder an array | `useDragDrop` | `injectDragDrop` | Connect start, drop and cancel events. Offer up/down buttons calling `move` and persist the result |
| Open a sheet, show feedback or commands | `useSheets`, `useFeedback`, `useCommands` | Inject `KeanuSheets`, `KeanuFeedback`, `KeanuCommands` | Supply translated text and action handlers |
| Connect an assistant | [`useAssistant`](react/agent-ui/README.md) | [`provideAssistant`](angular/agent-ui/README.md) | AG-UI base URL or transport, identity, authorization, file adapter and durable history |

Create hooks at the top level and injection helpers in an Angular injection context. Controllers retain their initial configuration until the owner changes. React file and suggestion callbacks follow committed props. Changing the React storage key creates an isolated preference. Never put secrets, private conversations or permissions into browser preferences. Storage failures leave the in-memory state usable. The theme controller restores attributes on teardown. Shortcuts skip editors, repeated keys and already-handled events.

## Connect an assistant over HTTP

Set `endpoint: '/api'` in the [React hook](react/agent-ui/README.md) or [Angular provider](angular/agent-ui/README.md). Mount the backend event stream at `/api/agent` or implement the same [wire contract](../contracts/agent-stream/). The client adds `/agent` to the base URL. A different SSE payload needs a custom `transport`.

| Action | Request relative to `/api/agent/threads/{threadId}` | Expected behaviour |
|---|---|---|
| Send | `POST /runs` | Send JSON and read numbered AG-UI events over `text/event-stream` with fetch. Flush each event through the HTTP proxy. |
| Resume | `GET /runs/{runId}/events?after=3` | Continue from event 4. Replay the log without a second model call. |
| Stop | `POST /runs/{runId}/cancel` | Request cancellation and wait for the terminal event. Closing a tab only detaches a reader. |
| Reopen | `GET /active-run` | Restore a trusted snapshot via `initial` and call `attach()` to rejoin an active run. |

The server authenticates every request, authorizes access to the thread and constructs the run from trusted history. Keep provider keys there. The application supplies `onHistory` for protected storage and an `attachments` adapter for file handling. The [HTTP regression test](core/agent-core/test/http-stream.test.ts) checks that the partial answer survives a disconnect and the controller submits a single run.

## Verify the boundary

- For lists, change the query on a later page. Check selection and empty results. Replace the dataset and test both keyboard and pointer input.
- For a form, check initial, blurred, submitted, reset and disabled states. Verify the input and error are associated. Validate writes and permissions again at the server.
- For [async operations](core/ui-core/docs/data.md), deliver results out of order. Change screens during transfer. An unmounted controller must not update a new screen. An aborted request does not guarantee a server write was rolled back.
- Keep routing, identity, server caches, real-time synchronization and authorization in the host or its service libraries. Connect them through data and callbacks. Do not silently add requests, analytics, persistence or a second router to a view.
- The [shared manifest](core/ui-core/src/manifest.ts) covers the common components. Connected AI clients and optional HTML tags have their own tests. A passing gallery comparison alone cannot establish parity for those integrations.
