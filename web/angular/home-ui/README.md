# Home panel for Angular

![An application supplies the data source and assistant content. The panel shows home data and opens the confirmation dialog; both draw their buttons, fields, dialog and risk chip with @keanui/ui.](docs/overview.svg)

## The parts

| Part | Responsibility |
|---|---|
| `KeanuHomePanel` | Shows the now strip, rooms, energy and cursor-paged activity. Projects application content marked `home-assistant`. |
| `KeanuHomeConfirmation` | Shows the server-issued request in the dialog of [`@keanui/ui`](../ui/README.md) (`KeanuSheets`; a bottom sheet on a phone). It is an alert dialog with the focus on Cancel. It shows the action, the targets, the risk once as a status chip, the provenance and the remaining time. Escape declines unless an answer is on its way; the backdrop never decides. Confirm is the primary button. |
| `HomeDataSource` | Maps the application’s signed-in session to the home endpoints. Optional readings supply app-specific energy and room measurements. |
| `MANIFEST` | Describes parts, states, tokens and messages for the gallery and framework adapters. |

## Main flows

![The panel reads home data, proposes a room action, and returns any human decision to the backend.](docs/action-flow.svg)

1. Supply the panel with a `HomeDataSource`. It reads the overview and the first activity page. Activity filtering applies to the pages already loaded.
2. A room control sends an explicit action through that source. The UI waits for the outcome and refreshes after execution. The blind slider sends one action per commit: on a pointer release, or on Enter after the arrow keys. Leaving it without Enter sends nothing.
3. If the backend returns `needs_confirmation`, the dialog displays the accompanying request. Expiry disables approval. The timer never sends a decision.
4. An approval requiring step-up calls the application's reauthentication handler and checks freshness again afterward. The source posts the request ID and decision. The backend authenticates the current session and authorizes the call before applying it.
5. If the decision response is lost, the panel checks the signed-in person’s pending requests. Another decision is available only when the same request is still pending and live. Otherwise the panel dismisses it, refreshes home data and displays that the outcome could not be verified.

## Examples

Use `KeanuHomePanel` in a standalone component and give it your application’s data source. The [synthetic screen](../gallery/src/screens/home-ui/home-ui.ts) uses the same inputs with the [tested fake](../gallery/test/home-demo.test.mjs).

```html
<keanu-home-panel [source]="home">
  <section home-assistant>
    <app-home-assistant />
  </section>
</keanu-home-panel>
```

Use `KeanuHomeConfirmation` with the request from the confirmation endpoint when an application owns the decision flow independently of the panel. Bind the application’s reauthentication callback to `stepUp`. The `decision` event is ready to send once the callback has succeeded and the request is still live.

## Reference

| Source method | Backend responsibility |
|---|---|
| `overview()` | `GET /home/overview` |
| `activity(cursor)` | `GET /home/activity`; pass through the opaque cursor |
| `act(action)` | `POST /home/actions` |
| `decide(id, decision)` | `POST /home/confirmations/{confirmationId}/decision` with the decision body |
| `pendingConfirmations()` | Optional reconciliation through `GET /home/confirmations`. Return the response’s `items`. |
| `stepUp(request)` | Refresh the authenticated app session. Supply this method to enable step-up approval. |
| `readings()` | Build optional readings from exposed entities and application-owned aggregates. |

See the [wire contract](../../../contracts/home/README.md) for the request and response bodies. Angular's `LOCALE_ID` selects the built-in Italian or English copy. The components draw with `@keanui/ui` and the tokens of `@keanui/design`; the application loads their styles (`@keanui/ui/css/ui.css` and the CDK overlay styles), as for any `@keanui/ui` component. The application provides display names and decides which readings to expose.

## Security

The data source runs against the application's backend. The hub credential stays on the server. Display values are bound as text. The dialog shows the policy version and a short reference from the request; the backend owns signature checks, authorization, single-use decisions, audit and device access. The [decision tests](test/panel.test.ts) cover step-up, expiry and cancellation. This package contains no model, model calls, Markdown renderer, credential store, audit writer or telemetry. An application that fills the assistant slot owns those capabilities and their security checklist.

## Working on this package

```sh
./check homeui
pnpm --filter @keanui/home-ui test
```

The Angular package is a private preview. The [React adapter](../../react/home-ui/README.md) is planned. Diagram sources are [overview](docs/overview.d2) and [action flow](docs/action-flow.d2).
