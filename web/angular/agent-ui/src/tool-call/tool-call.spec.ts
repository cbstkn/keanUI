// The tool card (D11): a disclosure whose line names the tool (our registry's label, or its own name as code) and
// says its state in words with the chip of @keanui/ui; arguments and result as text, cut at 4,000 characters with
// "Show all"; the error; a helper agent's call; a component the application registers for a tool replaces the body.
import { Component, input, signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import type { ToolPart } from '@keanui/agent-core';
import { AGENT_CATALOGUES } from '@keanui/agent-css';

import { KeanuAgentActivity } from '../activity/activity';
import { KeanuAgentMessages } from '../messages/messages';
import { play, recording } from '../testing/recordings';
import { conversation, page, render, text, threadOf } from '../testing/render';
import { KeanuAgentThread } from '../thread/thread';
import { KeanuAgentToolCall } from './tool-call';
import { provideAgentToolLabels, provideAgentToolRenderers, type ToolRenderer } from './registry';

const WORDS = AGENT_CATALOGUES.en.translations;

@Component({
  imports: [KeanuAgentToolCall],
  template: `<keanu-agent-tool-call [part]="part()" />`,
})
class One {
  readonly part = signal<ToolPart>({ type: 'tool', id: 'tc1', name: 'weather', argsText: '{"city":"Turin"}', args: { city: 'Turin' }, state: 'done', result: 'sunny' });
}

@Component({ selector: 'keanu-test-weather', template: `<p class="app-weather">The weather of {{ part().id }}</p>` })
class Weather implements ToolRenderer {
  readonly part = input.required<ToolPart>();
}

const card = (root: ParentNode): HTMLDetailsElement => root.querySelector<HTMLDetailsElement>('details.keanu-agent-tool-call')!;
const chip = (root: ParentNode): HTMLElement => root.querySelector<HTMLElement>('keanu-status-chip')!;

describe('KeanuAgentToolCall', () => {
  it('is a closed disclosure whose line names the tool as code and says its state in words', async () => {
    const { root } = await render(One, threadOf(conversation([])));
    const details = card(root);
    expect(details.classList.contains('keanu-card')).toBe(true);
    expect(details.open).toBe(false);
    expect(details.querySelector('summary.keanu-agent-tool-call-summary')).not.toBeNull();
    expect(details.querySelector('code.keanu-agent-tool-call-name')?.textContent).toBe('weather');
    expect(details.querySelector('.keanu-agent-tool-call-label')).toBeNull();
    expect(details.getAttribute('data-keanu-state')).toBe('done');
    expect(chip(root).textContent?.trim()).toBe(WORDS['keanu.agentToolCall.done']);
    expect(chip(root).getAttribute('data-tone')).toBe('positive');
    expect(details.querySelector('pre.keanu-agent-tool-call-arguments')?.textContent).toBe('{\n  "city": "Turin"\n}');
    expect(details.querySelector('pre.keanu-agent-tool-call-result')?.textContent).toBe('sunny');
  });

  it('the label of our registry, and the name as code beside it', async () => {
    const { root } = await render(One, [...threadOf(conversation([])), provideAgentToolLabels({ weather: 'Weather forecast' })]);
    expect(root.querySelector('.keanu-agent-tool-call-label')?.textContent).toBe('Weather forecast');
    expect(root.querySelector('code.keanu-agent-tool-call-name')?.textContent).toBe('weather');
  });

  it('a tool without a name is the unknown tool', async () => {
    const shown = await render(One, threadOf(conversation([])));
    shown.fixture.componentInstance.part.set({ type: 'tool', id: 'tc1', name: '', argsText: '', state: 'running' });
    await shown.settle();
    expect(shown.root.querySelector('.keanu-agent-tool-call-label')?.textContent).toBe(WORDS['keanu.agentToolCall.unknown']);
  });

  it('every state has its words and a tone; no arguments and no result yet are said', async () => {
    const shown = await render(One, threadOf(conversation([])));
    const states: [ToolPart['state'], string, string][] = [
      ['preparing', 'keanu.agentToolCall.preparing', 'neutral'],
      ['awaiting-approval', 'keanu.agentToolCall.awaitingApproval', 'attention'],
      ['running', 'keanu.agentToolCall.running', 'info'],
      ['failed', 'keanu.agentToolCall.failed', 'critical'],
      ['denied', 'keanu.agentToolCall.denied', 'attention'],
      ['cancelled', 'keanu.agentToolCall.cancelled', 'neutral'],
    ];
    for (const [state, id, tone] of states) {
      shown.fixture.componentInstance.part.set({ type: 'tool', id: 'tc1', name: 'weather', argsText: '', state });
      await shown.settle();
      expect(chip(shown.root).textContent?.trim(), state).toBe(WORDS[id as keyof typeof WORDS]);
      expect(chip(shown.root).getAttribute('data-tone'), state).toBe(tone);
      expect(card(shown.root).getAttribute('data-keanu-state')).toBe(state);
    }
    expect(card(shown.root).textContent).toContain(WORDS['keanu.agentToolCall.noArguments']);
    // A call that was cancelled will have no result: "no result yet" is for one that may still get it.
    expect(card(shown.root).textContent).not.toContain(WORDS['keanu.agentToolCall.noResult']);
    shown.fixture.componentInstance.part.set({ type: 'tool', id: 'tc1', name: 'weather', argsText: '', state: 'running' });
    await shown.settle();
    expect(card(shown.root).textContent).toContain(WORDS['keanu.agentToolCall.noResult']);
  });

  it('arguments and a result that hold markup and markdown are text', async () => {
    const shown = await render(One, threadOf(conversation([])));
    const evil = '<img src=x onerror=alert(1)><script>alert(2)</script> **bold** [link](https://evil.example) ![i](https://evil.example/i.png)';
    shown.fixture.componentInstance.part.set({ type: 'tool', id: 'tc1', name: 'fetch', argsText: JSON.stringify({ q: evil }), args: { q: evil }, state: 'done', result: evil });
    await shown.settle();
    const details = card(shown.root);
    expect(details.querySelector('img, script, a, strong')).toBeNull();
    expect(details.querySelector('pre.keanu-agent-tool-call-arguments')?.textContent).toContain('<img src=x onerror=alert(1)>');
    expect(details.querySelector('pre.keanu-agent-tool-call-result')?.textContent).toBe(evil);
  });

  it('a long text shows 4,000 characters and "Show all"; then all of it and "Show less"', async () => {
    const shown = await render(One, threadOf(conversation([])));
    const long = 'x'.repeat(5000);
    shown.fixture.componentInstance.part.set({ type: 'tool', id: 'tc1', name: 'fetch', argsText: '{}', args: {}, state: 'done', result: long });
    await shown.settle();
    const result = (): string => card(shown.root).querySelector('pre.keanu-agent-tool-call-result')!.textContent ?? '';
    expect(result().length).toBe(4000);
    const more = card(shown.root).querySelector<HTMLButtonElement>('button.keanu-agent-tool-call-more')!;
    expect(more.textContent?.trim()).toBe('Show all (5000 characters)');
    more.click();
    await shown.settle();
    expect(result().length).toBe(5000);
    const less = card(shown.root).querySelector<HTMLButtonElement>('button.keanu-agent-tool-call-more')!;
    expect(less.textContent?.trim()).toBe(WORDS['keanu.agentToolCall.less']);
  });

  it('an error is said as text', async () => {
    const shown = await render(One, threadOf(conversation([])));
    shown.fixture.componentInstance.part.set({ type: 'tool', id: 'tc1', name: 'fetch', argsText: '{}', args: {}, state: 'failed', error: 'Timeout <b>after</b> 30 s' });
    await shown.settle();
    const error = card(shown.root).querySelector('.keanu-agent-tool-call-error')!;
    expect(error.textContent).toContain(WORDS['keanu.agentToolCall.errorHeading']);
    expect(error.textContent).toContain('Timeout <b>after</b> 30 s');
    expect(error.querySelector('b')).toBeNull();
  });

  it('a call a helper agent made says so', async () => {
    const shown = await render(One, threadOf(conversation([])));
    shown.fixture.componentInstance.part.set({ type: 'tool', id: 'tc1', name: 'search', argsText: '{}', args: {}, state: 'done', subagentRunId: 'sub1' });
    await shown.settle();
    expect(card(shown.root).querySelector('.keanu-agent-tool-call-subagent')?.textContent).toBe(WORDS['keanu.agentToolCall.subagent']);
  });

  it('a component registered for the tool replaces the body; the line stays', async () => {
    const { root } = await render(One, [...threadOf(conversation([])), provideAgentToolRenderers({ weather: Weather })]);
    expect(card(root).querySelector('.app-weather')?.textContent).toBe('The weather of tc1');
    expect(card(root).querySelector('pre')).toBeNull();
    expect(card(root).querySelector('code.keanu-agent-tool-call-name')?.textContent).toBe('weather');
  });

  it('the icons and the density of the set show on the card', async () => {
    @Component({ imports: [KeanuAgentToolCall], template: `<keanu-agent-tool-call [part]="part" icons="only" density="compact" />` })
    class Chosen {
      readonly part: ToolPart = { type: 'tool', id: 'tc1', name: 'weather', argsText: '{}', state: 'done' };
    }
    const { root } = await render(Chosen, threadOf(conversation([])));
    expect(card(root).getAttribute('data-icons')).toBe('only');
    expect(card(root).getAttribute('data-keanu-density')).toBe('compact');
    TestBed.resetTestingModule();
    const plain = await render(One, threadOf(conversation([])));
    expect(card(plain.root).getAttribute('data-icons')).toBe('leading');
    expect(card(plain.root).getAttribute('data-keanu-density')).toBeNull();
  });
});

describe('KeanuAgentToolCall in a conversation', () => {
  it('tool-call: the message draws the card of its call', async () => {
    const playback = play(recording('tool-call'));
    const shown = await page(playback);
    playback.start();
    await playback.finish(() => shown.settle());
    expect(shown.root.querySelectorAll('keanu-agent-message details.keanu-agent-tool-call').length).toBe(1);
  });

  it('parallel-tool-calls: two cards, one done and one failed, each in its own words', async () => {
    const playback = play(recording('parallel-tool-calls'));
    const shown = await page(playback);
    playback.start();
    await playback.finish(() => shown.settle());
    const states = [...shown.root.querySelectorAll('details.keanu-agent-tool-call')].map((item) => item.getAttribute('data-keanu-state'));
    expect(states.sort()).toEqual(['done', 'failed']);
  });

  it('subagent: the call that ran the helper is a card', async () => {
    const playback = play(recording('subagent'));
    const shown = await page(playback);
    playback.start();
    await playback.finish(() => shown.settle());
    expect(shown.root.querySelector('code.keanu-agent-tool-call-name')?.textContent).toBe('research');
  });

  it('the activity line names a tool by the label of the registry', async () => {
    @Component({ imports: [KeanuAgentThread, KeanuAgentMessages, KeanuAgentActivity], template: `<keanu-agent-thread><keanu-agent-messages /><keanu-agent-activity /></keanu-agent-thread>` })
    class WithActivity {}
    const thread = conversation(
      [
        { id: 'u1', role: 'user', parts: [text('u1', 'Weather?')] },
        { id: 'a1', role: 'assistant', parts: [{ type: 'tool', id: 'tc1', name: 'weather', argsText: '{}', state: 'running' }] },
      ],
      { status: 'streaming', active: true, runId: 'r1', open: ['tool:tc1'] },
    );
    const { root } = await render(WithActivity, [...threadOf(thread), provideAgentToolLabels({ weather: 'Weather forecast' })]);
    expect(root.querySelector('.keanu-agent-activity-label')?.textContent).toBe('Using Weather forecast…');
  });
});
