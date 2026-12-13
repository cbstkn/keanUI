# Designing a screen people can also implement

11 December 2026. Working guidance for the [UI skill](../../../skills/keanu-ui/SKILL.md) and the [catalogue](../../../web/catalogue/). The parity and agent interface decisions govern implementation. The comparisons below are design advice.

## What changed since the visual study

The earlier review records [unslop](https://github.com/heydamir/unslop) by Damir Sokolovsky (CC BY 4.0), [Hallmark](https://github.com/Nutlope/hallmark) by Together AI and [Astryx](https://github.com/meta/astryx) by Meta. It documents the visual audit, source revisions and proposed changes. This follow-up compares public skill and documentation sources in their upstream repositories. No third-party skill, CLI or UI library was installed.

| What the reader sees | What a developer can rely on |
|---|---|
| An image or [static mockup](ui-2026/mockups/agent.html) | A composition to evaluate. The prototype’s `data-style` and illustrated setup commands are specific to that study. |
| A style in [STYLES](../../../design/src/styles.ts) | A preset in this checkout. Load the [generated rules](../../../design/scripts/build.ts) and select it through `data-keanu-style` on the document root. Omit the attribute for classic. A preset does not add controls. |
| A catalogue entry | Start with its framework example. Verify the [manifest](../../../web/core/ui-core/src/manifest.ts), [Angular exports](../../../web/angular/ui/src/public-api.ts) and [React exports](../../../web/react/ui/src/index.ts). Some entries describe native elements with shared classes. Check adapter status and parity before claiming release readiness. |

## Design a comparison that reveals a difference

Use the same synthetic order queue across variants. The question is “Which open order needs a follow-up?” Give the order reference, age and next action the strongest alignment. Keep the amount and its currency together. A long reference should wrap without pushing the action off a phone. An empty filtered queue should offer to clear the filter. A failed request should keep the filter and offer a retry. Those two states need different copy.

| Reference | What to try here |
|---|---|
| [Anthropic frontend-design](https://github.com/anthropics/skills/blob/main/skills/frontend-design/SKILL.md) and [Impeccable’s product guidance](https://github.com/pbakaus/impeccable/blob/main/.claude/skills/impeccable/reference/operate.md) | Draw character from the subject. Make an overdue item easy to find, use tabular figures and let the item’s status carry the accent. Keep familiar controls in stable positions. |
| [Apple’s multiplatform Food Truck sample](https://github.com/apple/sample-food-truck) and [Impeccable on adaptation](https://github.com/pbakaus/impeccable/blob/main/.claude/skills/impeccable/reference/adapt.md) | For a Mac-like workspace, try a list beside a selected detail, with a quiet toolbar above. At 320 px open the detail alone and return to the same selection. Test the split layout with keyboard navigation before adding translucency. |
| [Google Labs DESIGN.md](https://github.com/google-labs-code/design.md) and [shadcn’s skill](https://github.com/shadcn-ui/ui/blob/main/skills/shadcn/SKILL.md) | Explain the rationale next to the example. Read current tokens and options from code. Keep one source for numerical values. A copy button should include imports and required setup for the selected framework. |
| [Vercel’s review skill](https://github.com/vercel-labs/agent-skills/blob/main/skills/web-design-guidelines/SKILL.md) and [guidelines](https://github.com/vercel-labs/web-interface-guidelines/blob/main/command.md) | Record each finding with the file, failing interaction and fix. Try an icon-only action, a sticky footer, slow submit and a long translated label. |

Keep the layout fixed while comparing styles. Try `lucid` for grouped controls and softly layered navigation, `quiet` for dense reading, `ink` for compact technical work or `print` for assertive edges. Compare `orchard` and `form` for warmer typography, `paper` for numbered navigation and `haze` for luminous surfaces. Use `classic` as a baseline. Hold the brand, theme and density constant, then repeat in dark mode. Check focus and text on opaque fallback surfaces.

## Choose the assistant by task

These are interaction references. Each local layout can use the same host-owned message list and draft.

| Need | Reference | Local application |
|---|---|---|
| Continue a conversation | assistant-ui [thread](https://github.com/assistant-ui/assistant-ui/blob/main/apps/docs/content/docs/primitives/thread.mdx), [composer](https://github.com/assistant-ui/assistant-ui/blob/main/apps/docs/content/docs/primitives/composer.mdx) and [message](https://github.com/assistant-ui/assistant-ui/blob/main/apps/docs/content/docs/primitives/message.mdx) | Try `chat`. Keep Stop reachable while busy. Pause following when the reader scrolls back. Offer a way to jump to the latest response. |
| Ask about a selected order | [CopilotKit](https://github.com/CopilotKit/CopilotKit) documents shared state and human input across frameworks. | Try `inline` beside the selected record. Show which order is in scope. Changing the selection must never silently retarget an outstanding decision. |
| Compare evidence and decide | [ChatKit](https://github.com/openai/chatkit-js) describes source annotations, tool workflows and widgets. | Try `workbench`. Make each source openable and give tool activity a readable result. On a phone preserve the draft and return focus when closing evidence. |

**Integration boundary.** The presentation components `KeanuAssistant` and `Assistant` emit events. The application supplies messages, handles sources, controls busy state and connects the transport. A layout alone supplies no backend. The [Angular agent package](../../../web/angular/agent-ui/src/public-api.ts) also exports `KeanuAgentThread` and `KeanuAgentApproval`. Check the [React agent entry](../../../web/react/agent-ui/src/index.ts) separately before importing a full thread.

**Live runs.** Use [agent-core](../../../web/core/agent-core/src/index.ts) and its [view helpers](../../../web/core/agent-core/src/view/index.ts) for scroll policy, announcements and decisions. Display a confirmation only for the open protocol interrupt and show the actual arguments. Treat a click as the user’s response to that pending request. Reject stale or altered requests. Never derive approvals from assistant prose, rendered HTML or tool output. Test with the [recorded fixtures](../../../contracts/agent-stream/fixtures/) and announce run transitions without reading each token aloud.

## Check both adapters

[Angular Aria](https://github.com/angular/angular/blob/main/adev/src/content/guide/aria/overview.md) separates focus and keyboard behaviour from presentation. [React Aria’s button](https://github.com/adobe/react-spectrum/blob/main/packages/react-aria-components/src/Button.tsx) demonstrates keeping an action focusable while pending and preventing another submission. Test that outcome with the existing adapters. A matching screenshot cannot prove it.

1. Tab to an action, open a dialog, cycle focus, dismiss and check the return target against the [WAI-ARIA dialog pattern](https://github.com/w3c/aria-practices/blob/main/content/patterns/dialog-modal/dialog-modal-pattern.html).
2. Try zoom and both languages. Check [reflow](https://github.com/w3c/wcag/blob/main/understanding/21/reflow.html) and [focus under sticky controls](https://github.com/w3c/wcag/blob/main/understanding/22/focus-not-obscured-minimum.html). The project requires 44 × 44 CSS px targets. [WCAG 2.2 AA criterion 2.5.8](https://github.com/w3c/wcag/blob/main/understanding/22/target-size-minimum.html) uses 24 × 24 with exceptions.
3. Run `./check gallery reactgallery parity` with Playwright Chromium installed. Review the [comparison report](../../../web/guards/src/parity/run.mjs) and test any omitted states separately. Pixel differences are reported even when the automated check passes.
