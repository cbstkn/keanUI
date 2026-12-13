# Agent stream contract · `contracts/agent-stream/`

![The pinned protocol schema, the extension schema, the HTTP binding, the thread schema and the recorded streams, with the backend that emits them and the client that folds them](docs/overview.svg)

How an agent backend streams a run to an interface, and what the interface must make of it. The wire is [AG-UI 1.0](https://ag-ui.com) over HTTP POST and server-sent events, pinned here as its own JSON Schema, with four small additions a plain AG-UI client ignores: sources and citations, a sequence number on every frame with a replay endpoint, an active-run lookup, and a cancel call. The contract is closed by a corpus of recorded streams, each with the thread a client must hold after reading it.

**Status:** first slice, built in A6 (wave 2a) of the build plan · **Version:** 1.0.0 (`info.version` of `openapi.yaml`) · **Folded by:** [`@keanui/agent-core`](../../web/core/agent-core/README.md) · **Emitted by:** the Python emitter of the agents package (B1)

## The parts

| Part | What it is |
|---|---|
| [`ag-ui-1.0.schema.json`](ag-ui-1.0.schema.json) | The protocol's own schema, copied unchanged from `spec/1.0/schema.json` of `ag-ui-protocol/ag-ui` (MIT, [`ag-ui-1.0.LICENSE`](ag-ui-1.0.LICENSE)) and frozen by its SHA-256, which the test checks. Thirty-one event types; the same file defines `RunAgentInput`. It agrees with `@ag-ui/core` 1.0.5 on npm. |
| [`extensions.schema.json`](extensions.schema.json) | Ours: the values of four `CUSTOM` events (`keanu.source`, `keanu.citation`, `keanu.grounding`, `keanu.suggestions`), two keys under `keanu` in the open `metadata` object (`toolOutcome` on a tool result, `confirmation` on an interrupt), the payload that answers a tool approval (`ApprovalPayload`), and the frame of a recording. |
| [`openapi.yaml`](openapi.yaml) | The HTTP binding: start a run, replay its events after a sequence number, look up the active run, cancel. |
| [`thread.schema.json`](thread.schema.json) | The state a client holds after folding a stream: a tree of messages made of typed parts. The shape of every golden file. |
| [`fixtures/`](fixtures/) | Twenty-one recorded streams, `<name>.jsonl`, each with `<name>.golden.json`; [`index.json`](fixtures/index.json) says what each covers, how it ends, and which lines are wrong on purpose. |

## The four operations

| Operation | What it does |
|---|---|
| `POST /agent/threads/{threadId}/runs` | The AG-UI run, unchanged: body `RunAgentInput`, response `text/event-stream`, one event per `data:` field. Every frame also carries `id: <seq>`. |
| `GET /agent/threads/{threadId}/runs/{runId}/events?after=<seq>` | The same frames again from the run's log, then the rest of the run live. `204` when nothing was missed. Never runs a model. |
| `GET /agent/threads/{threadId}/active-run` | `{ "runId": … }` when a run is going, `204` when none: a reloaded page asks before it attaches. |
| `POST /agent/threads/{threadId}/runs/{runId}/cancel` | Stops a run; idempotent. The stream then closes what it opened and ends with `RUN_FINISHED` whose outcome is `cancelled`. A run id not known yet (the cancel overtook the run's request) is accepted and remembered: when that request arrives it starts nothing and its stream ends at once with the cancelled outcome. |

A request refused before the stream opens is a problem body with a status code. After the stream opened, a failure is the `RUN_ERROR` event: `200` alone proves nothing.

## What we add to AG-UI, and the rules that come with it

1. **Sequence numbers.** Within a run, frames are numbered from 1 with no gap, and the number travels as the SSE `id:`. A number is a positive integer below 2<sup>53</sup>; anything else is a malformed frame and fails the run. A reader keeps the last number it applied and asks the replay operation for what came after. A frame replayed is byte for byte the frame first sent. A reader ignores a frame whose number is not past its last, unless the frame is a `RUN_STARTED` for another run, whose numbers start again at 1. A frame past the next number means frames were lost on the way: the reader applies nothing of it and reads again after its last, as after a lost connection. `RUN_STARTED.threadId` is the thread's, and `RUN_FINISHED` names the thread and the run it closes; a frame of another thread or run breaks the protocol.
2. **The input is echoed.** `RUN_STARTED.input` carries at least the messages that are new in this run and, for a run that continues an interrupted one, its `resume` entries. A reader that did not make the request (another tab, a reload, a test) can then fold the stream on its own: this is where the user's message and the answer to an approval come from.
3. **Sources before citations, text before citations.** `keanu.source` is sent as soon as a source is known, so it can be shown before the first word. `keanu.citation` names a text message and a range of it in **Unicode code points**, zero-based and end-exclusive, with `"unit": "codepoint"` stated on the wire; it is sent after the text it covers. A citation of an unknown source, of an unknown message, or past the end of the text is dropped with a warning. `quote` is the text of the source, and `locator` says where in the source's revision it is: a text span, a page (with an optional region, clause and span), a stretch of media, a message of a stored conversation, or a table cell.
4. **Grounding** (`keanu.grounding`) says how well a text message is supported (`grounded`, `partial`, `conflicting`, `unsupported`, `insufficient`), which ranges of it are separate claims, and the limits a reader should know, as sentences and as codes.
5. **Approval is the AG-UI interrupt, bound to what was shown.** A run that needs a decision ends with the interrupt outcome. Every interrupt that names a tool call carries the guard's confirmation request in `interrupt.metadata.keanu.confirmation`, and the approval card is drawn from it. The next run's `resume` answers every open interrupt: `resolved` with a payload, or `cancelled`. The payload of a tool approval is an `ApprovalPayload`: `approved`, and the `confirmationId` and `argumentsHash` of the confirmation it answers. Only `approved: true` with both names matching, and nothing more, runs the call; any other answer refuses it: a payload of another shape, an `approved` that is not the boolean `true`, a name that does not match, an interrupt without a confirmation. The server refuses (`409`) a resume whose approval names another confirmation.
   - **Edited arguments are a proposal, never an approval.** They travel as `proposedArgs` with `approved: false`. The server answers the call as shown with a `denied` result, checks the proposed arguments through its policy as a new call, and ends the run with a new interrupt whose confirmation covers them; the person answers that one in turn (`approval-edited`).
   - **Only the echo resolves.** The `RUN_STARTED` of the continuing run echoes the `resume` it received, and a reader moves a call from `awaiting-approval` by that echo alone; a run that starts without echoing a resume moves no waiting call.
6. **A tool result says when the call did not succeed.** AG-UI answers every call with `TOOL_CALL_RESULT`; `metadata.keanu.toolOutcome` is `failed` or `denied` when it did not run to a good end.

The namespace `keanu` is the name token: it appears only in the four event names and the one metadata key, so an export renames it in one place.

## How a recording is folded

A fixture is one frame per line, `{"seq": n, "event": {…}}`, exactly as the frames travelled; a file may hold several runs of one thread. Its golden file is the thread after this procedure, which the emitter's tests and both component sets rely on:

1. Start from an empty thread with the recording's thread id.
2. Take the frames in order. A frame already applied (rule 1) changes nothing; a frame past the next number ends the fold there, as a truncated run (step 5).
3. Decode the event against the two schemas. An unknown event type, an unknown property, or a value of an unknown kind is dropped or stripped, and a warning is kept in the thread. A JSON Patch with an operation of an unknown kind is dropped whole: half a patch is never applied. A described field with a wrong value fails the run: the thread shows the run as failed with code `malformed_event`, and no later frame is applied.
4. Apply the event:
   - **Messages.** The answer of a run is one assistant message, `turn:<runId>`, under the message before it; a run that continues after an interrupt goes on writing the same message. Text, reasoning, tool calls, activities and an application's custom events are its parts, in the order they were opened, each under its wire id. A wire id is looked up only in the turn being written, back from the head to the last message the person wrote: the same id in another turn, or a user message's id, names a new part of this turn. A text message the run writes as the user or the system is a message of its own, marked `untrusted` and never put in the place of a message that has its id (its id gains a `+`); a client shows it as the run's and sends it back as the assistant's words.
   - **Tool calls.** `preparing` while arguments stream, `running` once closed, then `done`, `failed` or `denied` from the result; `awaiting-approval` when an interrupt names the call, then `running` or `denied` by the echoed answer (rule 5); `cancelled` when the run was stopped first.
   - **State and activities.** A snapshot replaces; a delta is a JSON Patch applied whole or not at all, and one that does not apply leaves a warning.
   - **`MESSAGES_SNAPSHOT`** replaces what it holds in place, appends what is new, and drops what it leaves out, except activity and reasoning when it carries none of that kind. A user or system message it brings, or whose words it changes, is marked `untrusted`. The input a run echoes is what the server was sent, and is the person's.
   - **The end.** `RUN_FINISHED` closes the run as complete, interrupted or stopped; with an outcome of a kind this version does not know, as failed with code `unknown_outcome`, never as complete. `RUN_ERROR` closes it as failed, ending whatever was open; before the run started it is a refusal (the question is kept, marked; interrupts being answered stay open), and after the run ended it changes nothing but leaves an `out_of_place` warning. An interrupt moves only a call that is waiting for its result (or still for a decision); one that names a call that already ended leaves the call as it is, with an `out_of_place` warning. A result after a refusal keeps the call `denied`.
5. A recording that ends with its run still open is a truncated run: the thread says so and keeps the run open, because a later resume may finish it.

Offsets in a golden thread are UTF-16 code units, which is what a JavaScript string is indexed by; the fold converts from the wire's code points.

## The recorded streams

| Recording | What it proves |
|---|---|
| `plain-text` | A question, echoed, and a plain answer with usage. |
| `markdown-split` | A table, a code fence and an emphasis cut by chunk boundaries. |
| `reasoning-then-text` | A reasoning span with an encrypted value, a step, the answer. |
| `tool-call`, `parallel-tool-calls` | Streamed arguments and a result; two calls at once, one failed. |
| `approval-single`, `approval-edited` | An interrupt with a confirmation request, then the run that continues and approves it by name; edited arguments sent back as a proposal, which comes back as a new call with its own confirmation. |
| `interrupts-three-one-cancelled`, `interrupt-expired` | Several interrupts answered at once, one abandoned; an approval nobody gave in time. |
| `error-mid-text`, `truncated`, `cancelled` | The three ways a run does not complete, which a reader must keep apart. |
| `unknown-event`, `malformed-known-field` | Unknown material survives with warnings; a wrong known field fails the run. |
| `duplicate-replay` | Frames served twice change nothing. |
| `citations-codepoints` | Offsets over an emoji, a flag and a combining accent; two citations dropped with warnings. |
| `snapshot-after-delta`, `messages-snapshot` | State and activity patches, a failed patch, a resynchronising snapshot; the conversation restated. |
| `source-before-first-token` | Sources while retrieval is still shown. |
| `chunk-forms`, `subagent` | The compact spelling of the protocol; a subagent's attributed chunks. |

## Examples

A frame, and the part of the golden thread it ends up in (from `citations-codepoints`):

```json
{"seq":8,"event":{"type":"CUSTOM","name":"keanu.citation","value":{"messageId":"m1","sourceId":"s1","start":2,"end":25,"unit":"codepoint","locator":{"kind":"text","start":5120,"end":5143},"quote":"The fee is thirty euro."}}}
```

```json
{ "sourceId": "s1", "start": 3, "end": 26, "locator": { "kind": "text", "start": 5120, "end": 5143 }, "quote": "The fee is thirty euro." }
```

The text opens with an emoji, one code point and two UTF-16 units, so the range moves by one.

## Reference

- **For an emitter:** produce streams that validate against both schemas and fold to the golden threads; number frames per run; echo the input; keep a run log so that replay never re-runs a model; make cancel idempotent, and remember the cancel of a run id not known yet; take a repeated run id as the same run; put a confirmation on every interrupt that names a tool call and approve a call only by an `ApprovalPayload` that names it.
- **For a client:** fold with [`@keanui/agent-core`](../../web/core/agent-core/README.md), or follow the procedure above.
- **Limits and known gaps.** The binary (protobuf) binding of AG-UI is not part of this contract. Frontend tools, A2UI surfaces and voice are not described yet. The problem body is the errors contract's; only the fields a client reads are repeated here.
- **Updating the pinned schema** is a decision, not an edit: a new file for a new protocol version, a new SHA-256 in the test, and the fixtures run against both.

## Working on this contract

```sh
pnpm --filter @keanui/agent-core test
```

A new recording is two files and one entry in `fixtures/index.json`; the test finds it. Write the golden by hand from the procedure above before running any reducer on it: twenty of the first twenty-one matched the reducer at its first run, and the one that did not had found a defect in the reducer.

Diagram source: [`docs/overview.d2`](docs/overview.d2).
