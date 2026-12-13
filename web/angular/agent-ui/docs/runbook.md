# Agent interface runbook

1. If an answer contains suspicious links or image references, tighten the application policy with `provideAgentUi({ policy: renderPolicy({ links: { protocols: [] }, images: 'block' } })`. The same policy applies to source addresses. Omit image proxies and prefixes until reviewed.
2. Hide reasoning with `provideAgentUi({ reasoning: 'hidden', policy })` when it should be excluded. Remove the affected entry from the map passed to `provideAgentToolRenderers` to restore the built-in text renderer.
3. For a suspect approval, use the server's records to match the interrupt, confirmation ID and arguments hash. Inspect whether the server validated the request and any proposed edits. The browser relays a person's choices and the server authorizes execution.
4. Capture a synthetic reproducer and run the [Markdown corpus](../../../core/agent-markdown/test/corpus.test.ts) and the [streaming](../src/streaming.spec.ts) or [approval specs](../src/approval/approval.spec.ts) for the affected surface. Keep production content and credentials out of fixtures. Browser acceptance needs an environment with working Chromium and a local gallery server.

The current approval relay carries `editedArgs` on an approved payload and the confirmation ID and hash in entry metadata when the interrupt has a valid confirmation. Reconcile this seam with the upstream controller and emitter before deploying an integration that uses the newer approval contract.
