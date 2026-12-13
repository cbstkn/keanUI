// The evidence and action components in Italian, with the catalogue of @keanui/agent-css loaded as an application loads
// it (loadTranslations) before any component renders. A file of its own: a rendered template keeps the words it was
// first rendered with.
import { Component } from '@angular/core';
import { clearTranslations, loadTranslations } from '@angular/localize';
import { EXTENSION_NAMESPACE, type Interrupt, type Json, type ToolPart } from '@keanui/agent-core';
import { AGENT_CATALOGUES } from '@keanui/agent-css';
import uiCatalogue from '@keanui/ui/i18n/messages.it.json';

import type { AgentLabelId } from './labels';
import { KeanuAgentMessages } from './messages/messages';
import { KeanuAgentSources } from './sources/sources';
import { play, recording } from './testing/recordings';
import { conversation, render, text, threadOf } from './testing/render';
import { KeanuAgentThread } from './thread/thread';
import { KeanuAgentToolCall } from './tool-call/tool-call';

const catalogue = AGENT_CATALOGUES.it.translations;
function italian(id: AgentLabelId, values: Record<string, string> = {}): string {
  return catalogue[id].replace(/\{\$(\w+)\}/g, (_: string, name: string) => values[name] ?? '');
}

let warnings: ReturnType<typeof vi.spyOn>;
beforeAll(() => loadTranslations({ ...uiCatalogue.translations, ...catalogue }));
afterAll(() => clearTranslations());
beforeEach(() => (warnings = vi.spyOn(console, 'warn')));
afterEach(() => {
  expect(warnings).not.toHaveBeenCalled();
  document.querySelectorAll('.cdk-overlay-container').forEach((container) => container.replaceChildren());
});

@Component({
  imports: [KeanuAgentThread, KeanuAgentMessages, KeanuAgentSources, KeanuAgentToolCall],
  template: `
    <keanu-agent-thread>
      <keanu-agent-messages />
      <keanu-agent-sources />
    </keanu-agent-thread>
    <keanu-agent-tool-call [part]="tool" />
  `,
})
class Page {
  readonly tool: ToolPart = { type: 'tool', id: 'tc9', name: 'weather', argsText: '', state: 'failed', error: 'Timeout', subagentRunId: 'sub1' };
}

describe('the evidence and action components in Italian', () => {
  it('the approval card speaks Italian', async () => {
    const confirmation = {
      id: 'cf1',
      tool: 'send_email',
      effect: 'external',
      level: 'dual',
      summary: [],
      tainted: true,
      sources: [],
      argumentsHash: 'sha256:9f2c',
      policyVersion: '2026-12',
      expiresAt: '2099-12-09T12:00:00Z',
    };
    const interrupt: Interrupt = { id: 'int1', reason: 'tool_call', toolCallId: 'tc1', metadata: { [EXTENSION_NAMESPACE]: { confirmation: confirmation as unknown as Json } } };
    const thread = conversation(
      [
        { id: 'u1', role: 'user', parts: [text('u1', 'Manda.')] },
        { id: 'a1', role: 'assistant', parts: [{ type: 'tool', id: 'tc1', name: 'send_email', argsText: '{}', args: {}, state: 'awaiting-approval' }] },
      ],
      { status: 'awaiting-input', runId: 'r1', end: 'interrupted', interrupts: [interrupt] },
    );
    const { root } = await render(Page, threadOf(thread));
    const card = root.querySelector('keanu-agent-approval')!;
    for (const id of [
      'keanu.agentApproval.title',
      'keanu.agentApproval.approve',
      'keanu.agentApproval.reject',
      'keanu.agentApproval.edit',
      'keanu.agentApproval.tainted',
      'keanu.agentApproval.dualHelp',
      'keanu.agentApproval.serverChecks',
      'keanu.agentApproval.argumentsHeading',
      'keanu.agentApproval.effectExternal',
    ] as AgentLabelId[]) {
      expect(card.textContent, id).toContain(italian(id));
    }
    const tool = [...root.querySelectorAll('details.keanu-agent-tool-call')].at(-1)!;
    for (const id of ['keanu.agentToolCall.failed', 'keanu.agentToolCall.subagent', 'keanu.agentToolCall.errorHeading'] as AgentLabelId[]) {
      expect(tool.textContent, id).toContain(italian(id));
    }
  });

  it('the markers, the panel and the grounding note speak Italian', async () => {
    const playback = play(recording('citations-codepoints'));
    const shown = await render(Page, playback.providers);
    playback.start();
    await playback.finish(() => shown.settle());
    const chip = shown.root.querySelector<HTMLButtonElement>('button.keanu-agent-citation')!;
    expect(chip.getAttribute('aria-label')).toBe(italian('keanu.agentCitation.label', { NUMBER: '1', TITLE: 'Price list' }));
    expect(shown.root.querySelector('.keanu-agent-message-grounding')?.textContent).toContain(italian('keanu.agentMessage.groundingPartial'));
    chip.click();
    await shown.settle();
    for (let step = 0; step < 5; step++) await Promise.resolve();
    await shown.settle();
    const panel = document.querySelector('.cdk-overlay-container .cdk-dialog-container')!;
    expect(panel.textContent).toContain(italian('keanu.agentSources.title'));
    expect(panel.textContent).toContain(italian('keanu.agentSources.origin', { ORIGIN: 'Archive' }));
    expect(panel.textContent).toContain(italian('keanu.agentSources.noLink'));
    expect(panel.querySelector('button')?.getAttribute('aria-label') ?? '').toBe(italian('keanu.agentSources.close'));
  });
});
