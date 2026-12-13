// The recorded streams of the agent stream contract (contracts/agent-stream/fixtures), bundled as text: the
// gallery draws each as the real controller leaves it, so the guards hold every recording the specs play.
// One import per entry of the fixture index; test/agent.e2e.test.mjs holds the two lists to each other.
import plainText from '../../../../../../contracts/agent-stream/fixtures/plain-text.jsonl';
import markdownSplit from '../../../../../../contracts/agent-stream/fixtures/markdown-split.jsonl';
import reasoningThenText from '../../../../../../contracts/agent-stream/fixtures/reasoning-then-text.jsonl';
import toolCall from '../../../../../../contracts/agent-stream/fixtures/tool-call.jsonl';
import parallelToolCalls from '../../../../../../contracts/agent-stream/fixtures/parallel-tool-calls.jsonl';
import approvalSingle from '../../../../../../contracts/agent-stream/fixtures/approval-single.jsonl';
import approvalEdited from '../../../../../../contracts/agent-stream/fixtures/approval-edited.jsonl';
import interruptsThreeOneCancelled from '../../../../../../contracts/agent-stream/fixtures/interrupts-three-one-cancelled.jsonl';
import interruptExpired from '../../../../../../contracts/agent-stream/fixtures/interrupt-expired.jsonl';
import errorMidText from '../../../../../../contracts/agent-stream/fixtures/error-mid-text.jsonl';
import truncated from '../../../../../../contracts/agent-stream/fixtures/truncated.jsonl';
import cancelled from '../../../../../../contracts/agent-stream/fixtures/cancelled.jsonl';
import unknownEvent from '../../../../../../contracts/agent-stream/fixtures/unknown-event.jsonl';
import malformedKnownField from '../../../../../../contracts/agent-stream/fixtures/malformed-known-field.jsonl';
import duplicateReplay from '../../../../../../contracts/agent-stream/fixtures/duplicate-replay.jsonl';
import citationsCodepoints from '../../../../../../contracts/agent-stream/fixtures/citations-codepoints.jsonl';
import snapshotAfterDelta from '../../../../../../contracts/agent-stream/fixtures/snapshot-after-delta.jsonl';
import sourceBeforeFirstToken from '../../../../../../contracts/agent-stream/fixtures/source-before-first-token.jsonl';
import chunkForms from '../../../../../../contracts/agent-stream/fixtures/chunk-forms.jsonl';
import messagesSnapshot from '../../../../../../contracts/agent-stream/fixtures/messages-snapshot.jsonl';
import subagent from '../../../../../../contracts/agent-stream/fixtures/subagent.jsonl';

/** Every recording of the contract, by name, as its JSON lines. */
export const RECORDINGS: Readonly<Record<string, string>> = {
  'plain-text': plainText,
  'markdown-split': markdownSplit,
  'reasoning-then-text': reasoningThenText,
  'tool-call': toolCall,
  'parallel-tool-calls': parallelToolCalls,
  'approval-single': approvalSingle,
  'approval-edited': approvalEdited,
  'interrupts-three-one-cancelled': interruptsThreeOneCancelled,
  'interrupt-expired': interruptExpired,
  'error-mid-text': errorMidText,
  'truncated': truncated,
  'cancelled': cancelled,
  'unknown-event': unknownEvent,
  'malformed-known-field': malformedKnownField,
  'duplicate-replay': duplicateReplay,
  'citations-codepoints': citationsCodepoints,
  'snapshot-after-delta': snapshotAfterDelta,
  'source-before-first-token': sourceBeforeFirstToken,
  'chunk-forms': chunkForms,
  'messages-snapshot': messagesSnapshot,
  'subagent': subagent,
};
