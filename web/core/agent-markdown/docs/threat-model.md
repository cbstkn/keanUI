# Agent rendering threat model

Treat every field in the agent stream as untrusted, including Markdown, source addresses and titles, tool arguments and results, reasoning, and interrupt text. The application chooses the render policy, tool renderer registry, transport and attachment adapter. Keep those choices under application control.

| Surface | Control |
|---|---|
| Markdown markup | The parser drops HTML nodes and emits a closed tree. The Angular adapter uses templates and interpolation. When a block goes over its depth or node budget, the renderer displays its source as text. |
| Remote resources | Links must be absolute HTTPS or mail addresses with no credentials. The default external-link confirmation displays the destination. Images are blocked by default. An image allow-list matches HTTPS origin and path prefix before an address can reach the renderer. |
| Citations | Offsets select text in the original part. Source titles and quotes are text, and source links use the same URL policy. A citation marks a reference whose factual support still needs assessment. |
| Tool output and reasoning | The built-in renderer displays text and never reads encrypted reasoning. Allow custom tool renderers only from application code and treat their inputs as untrusted. |
| Approval spoofing | Only a run interrupt can create an approval card. The card shows the call's arguments, keeps decisions explicit and disables resolution on expiry. The server verifies authorization, confirmation binding and edited arguments. |
| Attachments | The application adapter owns validation, upload and retention. Local image previews use revocable object URLs. |

The [Node corpus](../test/corpus.test.ts) checks attack cases, benign cases and [known gaps](../src/corpus.ts). [Mutation tests](../test/mutation.test.ts) establish that each rule catches at least one case. Real-browser network, DOM and execution checks are pending.

The browser build of the transitive dependency `decode-named-character-reference` creates a detached element at module load and uses an HTML setter for bounded named-entity decoding. A strict Trusted Types policy can cause entity decoding to throw and the parser to show the block as literal text. Applications that need named entities under that policy can evaluate aliasing the decoder to its Node export and measure the larger bundle. Browser verification of the alias is pending.

See the [operational runbook](../../../angular/agent-ui/docs/runbook.md).
