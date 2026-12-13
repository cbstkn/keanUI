// What the evidence and the action components gain when Angular draws them: the line that says a helper agent made
// a call, the help of an approval card (a stronger sign-in, a second person, what the server checks), and the words
// of a grounding note that is neither "based on N sources" nor "no sources".
import assert from 'node:assert/strict';
import { test } from 'node:test';

import { AGENT_CATALOGUES, AGENT_MANIFEST, agentMessage, type AgentMessageId } from '../src/index.ts';
import { partial, rules } from './helpers.ts';

function entry(name: string): (typeof AGENT_MANIFEST)[number] {
  const found = AGENT_MANIFEST.find((item) => item.name === name);
  assert.ok(found, name);
  return found;
}
const body = (name: string, selector: string): string =>
  rules(partial(name))
    .filter((rule) => rule.selectors.includes(selector))
    .map((rule) => rule.body)
    .join(';');

test('a tool card says, in a quiet line, that a helper agent made the call', () => {
  assert.ok(entry('agent-tool-call').parts.includes('subagent'));
  assert.ok(entry('agent-tool-call').messages.includes('keanu.agentToolCall.subagent'));
  assert.match(body('agent-tool-call', '.keanu-agent-tool-call-subagent'), /color:\s*var\(--keanu-color-text-muted\)/);
});

test('an approval card has a help part for what a stronger sign-in, a second person or the server will do', () => {
  assert.ok(entry('agent-approval').parts.includes('help'));
  assert.match(body('agent-approval', '.keanu-agent-approval-help'), /color:\s*var\(--keanu-color-text-muted\)/);
});

test('the grounding note has words for a partial and for a conflicting answer, in both languages', () => {
  const ids: AgentMessageId[] = ['keanu.agentMessage.groundingPartial', 'keanu.agentMessage.groundingConflicting'];
  for (const id of ids) {
    assert.ok(entry('agent-message').messages.includes(id), id);
    assert.ok(AGENT_CATALOGUES.en.translations[id], id);
    assert.ok(AGENT_CATALOGUES.it.translations[id], id);
    assert.notEqual(AGENT_CATALOGUES.en.translations[id], AGENT_CATALOGUES.it.translations[id], id);
  }
  assert.equal(agentMessage('keanu.agentMessage.groundingPartial'), 'Only part of this answer is supported by its sources.');
  assert.equal(agentMessage('keanu.agentMessage.groundingConflicting'), 'Its sources disagree. Check them before you rely on this answer.');
  assert.equal(agentMessage('keanu.agentToolCall.subagent'), 'Called by a helper agent');
});
