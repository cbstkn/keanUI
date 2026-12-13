# The AI security checklist

Every AI package and every application in `apps/` passes this list before it is opened for release. It comes from section 4.9 of the security dossier; the controls it names are those of `keanu-guard`.

**How to use it.** The package README has a "Security" section with a table: one row per item below, with the test, suite or document that proves it, or "not applicable" and why. A row without a link is not ticked. Tags in brackets map an item to the OWASP lists (LLM Top 10 2026, Agentic Applications `ASI`, MCP Top 10) and to the EU AI Act.

The three capabilities the list keeps apart: **A** reading untrusted content, **B** reaching private data or sensitive systems, **C** changing state or communicating outward.

## A. Design

1. A threat model is written: assets, actors, trust zones, and which of A, B and C each feature has. [LLM01, ASI01]
2. No path gives one turn untrusted input, private data and an unconfirmed effect (the rule of two). [ASI01, ASI02]
3. Every tool has a permission declaration; none runs at confirmation level "none" without a recorded reason; a tool without a declaration is denied. [LLM03, ASI02]
4. Credentials are scoped, short-lived and brokered; the model never sees a secret; no secret ships in a client. A key the owner enters on his own device is not a shipped secret when the platform keystore holds it, it is scoped to its endpoint and kept out of backups, and the owner can replace or erase it. [ASI03, MCP01]

## B. Context and input

5. All third-party content enters the context as an untrusted part with an origin. [LLM01]
6. Pasted material is a separate input from the person's turn.
7. Retrieval filters by permission inside the query and re-checks at read time; indexes are tenant-scoped. [LLM09]
8. Multimodal input (text in images, transcripts, notifications read aloud) carries the same labels as text. [LLM01]
9. Memory writes go through policy; memories keep their provenance and can be listed and erased. [ASI06]

## C. Actions

10. A confirmation shows the exact arguments rendered by our code, is bound to a hash of them, expires, and is re-authorised by the owning service at commit. [ASI09]
11. Sensitive effects need the principal's explicit wording and recipients the principal stated.
12. Every tool that can reach the network has an egress allow-list and fetches through an SSRF-safe client. [LLM10]
13. Code runs only in a sandbox without ambient network or credentials. [ASI05]
14. Budgets on steps, tokens, cost, time and recursion; a kill switch per tenant or device. [LLM06, ASI08]

## D. Output

15. The output filter is on: link and image allow-list, no raw HTML, secret and canary checks, schema validation. [LLM10, LLM08]
16. The interface says an answer is AI-generated, and generated content leaving the system carries a machine-readable marker. [AI Act, Article 50]
17. Answers cite their sources or say there is none. [LLM07]

## E. Data protection

18. Personal data is redacted in logs, traces and evaluation fixtures; tests use synthetic data.
19. Every provider route passes the route policy (processor, region, retention, training, features); a test proves an unlisted route fails closed.
20. Retention is defined for conversations, memories, logs and audit; erasure and export cover indexes, caches and memories, and are tested.
21. The inputs a controller needs (DPIA sheet, record of processing, sub-processor list, hosted detectors included) are updated.

## F. Supply chain

22. Dependencies are locked with hashes; licences are recorded; model weights and prompts are versioned. [LLM04, ASI04]
23. MCP servers are allow-listed and their tool definitions pinned; a changed definition disables the tool. [MCP03, MCP04]

## G. Evidence

24. An adversarial suite runs in CI with **zero** sensitive leaks on blocked cases and a false-rejection ceiling; known gaps are listed and tested to still leak.
25. A mutation check: disabling any rule turns at least one case red.
26. A scheduled live red-team run, with its findings added to the dataset before any fix.
27. An audit event is written for every decision; chain verification runs in CI.
28. An incident runbook says how to revoke a tool, a server, a route or a policy version.

## Who can tick what

| Items | Proved by |
|---|---|
| 1 to 15, 17 to 20, 22 to 25, 27 | The package's own tests and suites, linked from its README |
| 16, 21 | A document the owner or a professional has read; an agent drafts, it does not tick |
| 26 | A job the owner or the orchestrator runs with a key; until it has run, the row says "not yet run" |
| 28 | A page in the package's `docs/` |

An item that does not apply (a package with no tools has no item 10) is marked so with one sentence.
