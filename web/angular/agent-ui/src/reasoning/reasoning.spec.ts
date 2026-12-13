// The reasoning of a model: a disclosure that is closed, plain text, "Thinking…" while it arrives and "Thought for N s"
// afterwards, nothing at all when the application hides it, and the opaque value that comes with it never shown.
import { Component, signal } from '@angular/core';
import type { Message, ReasoningPart } from '@keanui/agent-core';

import { KeanuAgentMessages } from '../messages/messages';
import { play, recording } from '../testing/recordings';
import { conversation, liveRegions, render, text, threadOf } from '../testing/render';
import { provideAgentUi } from '../thread/options';
import { KeanuAgentThread } from '../thread/thread';
import { KeanuAgentReasoning } from './reasoning';

const part = (extra: Partial<ReasoningPart> = {}): ReasoningPart => ({ type: 'reasoning', id: 'r1', text: 'Check the notice clause.', streaming: false, ...extra });

@Component({ imports: [KeanuAgentReasoning], template: `<keanu-agent-reasoning [part]="part()" />` })
class Host {
  readonly part = signal<ReasoningPart>(part());
}
@Component({ imports: [KeanuAgentThread, KeanuAgentMessages], template: `<keanu-agent-thread><keanu-agent-messages /></keanu-agent-thread>` })
class Page {}

/** Every text and every attribute value of the element: where the opaque value would show if it were shown anywhere. */
const everythingShown = (root: HTMLElement): string =>
  [...root.querySelectorAll('*')].flatMap((element) => [...element.attributes].map((attribute) => attribute.value)).join(' ') + (root.textContent ?? '');

const summary = (root: HTMLElement): string => (root.querySelector('.keanu-agent-reasoning-summary')?.textContent ?? '').replace(/\s+/g, ' ').trim();

async function shown(given: ReasoningPart, more: unknown[] = []) {
  return render(Host, [...threadOf(conversation([])), ...(more as [])], (fixture) => fixture.componentInstance.part.set(given));
}

describe('KeanuAgentReasoning', () => {
  it('is a details that is closed, with a summary and the reasoning as plain text', async () => {
    const { root } = await shown(part());
    const details = root.querySelector('details')!;
    expect(details.classList.contains('keanu-agent-reasoning')).toBe(true);
    expect(details.open).toBe(false);
    expect(details.firstElementChild?.tagName).toBe('SUMMARY');
    expect(details.firstElementChild?.classList.contains('keanu-agent-reasoning-summary')).toBe(true);
    expect(root.querySelector('p.keanu-agent-reasoning-text')?.textContent).toBe('Check the notice clause.');
  });

  it('says it is thinking while the reasoning arrives, and marks it', async () => {
    const { root } = await shown(part({ streaming: true, startedAt: 1000 }));
    expect(summary(root)).toBe('Thinking…');
    expect(root.querySelector('details')!.getAttribute('data-keanu-streaming')).toBe('true');
    expect(root.querySelector('.keanu-agent-reasoning-time')).toBeNull();
  });

  it('says how long it thought, in seconds, from the two times of the stream', async () => {
    const { root } = await shown(part({ startedAt: 1000, endedAt: 5000 }));
    expect(summary(root)).toBe('Thought for 4 s');
    expect(root.querySelector('.keanu-agent-reasoning-summary .keanu-agent-reasoning-time')?.textContent?.trim()).toBe('Thought for 4 s');
    expect(root.querySelector('details')!.hasAttribute('data-keanu-streaming')).toBe(false);
  });

  it('never says it thought for no time', async () => {
    const { root } = await shown(part({ startedAt: 1000, endedAt: 1100 }));
    expect(summary(root)).toBe('Thought for 1 s');
  });

  it('says only that it thought when the stream gave no times', async () => {
    const view = await shown(part());
    expect(summary(view.root)).toBe('Thought');
    view.fixture.componentInstance.part.set(part({ startedAt: 1000 }));
    await view.settle();
    expect(summary(view.root)).toBe('Thought');
  });

  it('shows markup in the reasoning as the characters it is, wrapped as it came', async () => {
    const { root } = await shown(part({ text: '<img src=x onerror=alert(1)>\n**not bold**\n\n- not a list' }));
    const body = root.querySelector('.keanu-agent-reasoning-text')!;
    expect(body.textContent).toBe('<img src=x onerror=alert(1)>\n**not bold**\n\n- not a list');
    expect(root.querySelector('img, strong, ul, li, script')).toBeNull();
  });

  it('never shows the encrypted value, in the text, in an attribute or anywhere else', async () => {
    const { root } = await shown(part({ encryptedValue: 'b3BhcXVlLWJ5dGVz' }));
    expect(everythingShown(root)).not.toContain('b3BhcXVl');
  });

  it('stays open where the reader opened it while more arrives', async () => {
    const view = await shown(part({ streaming: true }));
    const details = view.root.querySelector('details')!;
    details.open = true;
    view.fixture.componentInstance.part.set(part({ streaming: true, text: 'Check the notice clause. And the renewal.' }));
    await view.settle();
    view.fixture.componentInstance.part.set(part({ startedAt: 1000, endedAt: 3000, text: 'Check the notice clause. And the renewal.' }));
    await view.settle();
    expect(view.root.querySelector('details')).toBe(details);
    expect(details.open).toBe(true);
    expect(summary(view.root)).toBe('Thought for 2 s');
  });

  it('is not a live region and holds none', async () => {
    const view = await shown(part({ streaming: true }));
    expect(liveRegions(view.root.querySelector('keanu-agent-reasoning')!)).toEqual([]);
  });

  it('draws nothing at all when the application hides the reasoning', async () => {
    const { root } = await shown(part({ text: 'Private thoughts.' }), [provideAgentUi({ reasoning: 'hidden' })]);
    expect(root.querySelector('details, summary, .keanu-agent-reasoning')).toBeNull();
    expect(root.textContent).not.toContain('Private thoughts.');
    expect(root.textContent?.trim()).toBe('');
  });
});

describe('the reasoning in a message', () => {
  const withReasoning = (reasoning: ReasoningPart): Omit<Message, 'parentId'>[] => [
    { id: 'u1', role: 'user', parts: [text('u1', 'Question')] },
    { id: 'a1', role: 'assistant', parts: [reasoning, text('m1', 'Thirty days.')], end: 'complete' },
  ];

  it('is drawn above the answer, by the message', async () => {
    const view = await render(Page, threadOf(conversation(withReasoning(part({ startedAt: 1000, endedAt: 3000 })))));
    const answer = view.root.querySelector('keanu-agent-message[data-keanu-role="assistant"] .keanu-agent-message-body')!;
    expect(answer.firstElementChild?.tagName).toBe('KEANU-AGENT-REASONING');
    expect(answer.querySelector('keanu-agent-reasoning + keanu-agent-markdown')).not.toBeNull();
  });

  it('is not drawn, and its text is not in the page, when the application hides it', async () => {
    const view = await render(
      Page,
      [...threadOf(conversation(withReasoning(part({ text: 'Private thoughts.' })))), provideAgentUi({ reasoning: 'hidden' })],
    );
    expect(view.root.querySelector('keanu-agent-reasoning')).toBeNull();
    expect(view.root.textContent).not.toContain('Private thoughts.');
    expect(view.root.textContent).toContain('Thirty days.');
  });

  it('follows a recorded run: thinking, then the time it took, the encrypted value never in the page', async () => {
    const playback = play(recording('reasoning-then-text'));
    const view = await render(Page, playback.providers);
    const said = new Set<string>();
    playback.start();
    await playback.finish(async () => {
      await view.settle();
      const now = view.root.querySelector('.keanu-agent-reasoning-summary');
      if (now) said.add((now.textContent ?? '').replace(/\s+/g, ' ').trim());
      expect(everythingShown(view.root)).not.toContain('b3BhcXVlLWJ5dGVz');
    });
    expect([...said]).toEqual(['Thinking…', expect.stringMatching(/^Thought for \d+ s$/)]);
    expect(view.root.querySelector('details')!.open).toBe(false);
    expect(view.root.querySelector('.keanu-agent-reasoning-text')?.textContent).toBe('The contract has a notice clause. Quote it.');
    expect(liveRegions(view.root.querySelector('keanu-agent-reasoning')!)).toEqual([]);
  });
});
