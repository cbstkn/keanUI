// Suggestions: buttons for first questions, from `items` or from what the thread offers; choosing one sends it. And
// the empty state that holds them: KeanuEmptyState with the suggestions projected into the list of messages.
import { Component } from '@angular/core';
import { KeanuEmptyState } from '@keanui/ui';

import { KeanuAgentMessages } from '../messages/messages';
import { play, recording } from '../testing/recordings';
import { conversation, render, text, threadOf } from '../testing/render';
import { KeanuAgentThread } from '../thread/thread';
import { KeanuAgentSuggestions } from './suggestions';

@Component({
  imports: [KeanuAgentSuggestions],
  template: `<keanu-agent-suggestions [items]="items" (chosen)="chosen.push($event)" />`,
})
class Given {
  items: readonly string[] | undefined = ['What is the notice period?', 'Who signs?'];
  readonly chosen: string[] = [];
}

@Component({
  imports: [KeanuAgentThread, KeanuAgentMessages, KeanuEmptyState, KeanuAgentSuggestions],
  template: `
    <keanu-agent-thread>
      <keanu-agent-messages>
        <keanu-empty-state kind="first-use" title="Ask about the contract">
          <keanu-agent-suggestions [items]="['Summarise it']" />
        </keanu-empty-state>
      </keanu-agent-messages>
    </keanu-agent-thread>
  `,
})
class Projected {}

@Component({ imports: [KeanuAgentThread, KeanuAgentMessages], template: `<keanu-agent-thread><keanu-agent-messages /></keanu-agent-thread>` })
class Plain {}

const buttons = (root: HTMLElement): HTMLButtonElement[] => [...root.querySelectorAll<HTMLButtonElement>('button.keanu-agent-suggestions-item')];

describe('KeanuAgentSuggestions', () => {
  it('is a named group of buttons, one per suggestion, with the words as text', async () => {
    const { root } = await render(Given, threadOf(conversation([])));
    const group = root.querySelector('keanu-agent-suggestions')!;
    expect(group.classList.contains('keanu-agent-suggestions')).toBe(true);
    expect(group.querySelector('.keanu-button.keanu-button-plain [data-icon="arrow-forward"]')).not.toBeNull();
    expect([group.getAttribute('role'), group.getAttribute('aria-label')]).toEqual(['group', 'Suggestions']);
    expect(buttons(root).map((button) => [button.textContent?.trim(), button.getAttribute('type')])).toEqual([
      ['What is the notice period?', 'button'],
      ['Who signs?', 'button'],
    ]);
  });

  it('shows what the thread offers when it is given nothing', async () => {
    const thread = { ...conversation([]), suggestions: ['From the server'] };
    const { root } = await render(Given, threadOf(thread), (fixture) => (fixture.componentInstance.items = undefined));
    expect(buttons(root).map((button) => button.textContent?.trim())).toEqual(['From the server']);
  });

  it('draws nothing, not even a name, when there is nothing to suggest', async () => {
    const { root } = await render(Given, threadOf(conversation([])), (fixture) => (fixture.componentInstance.items = []));
    expect(buttons(root)).toEqual([]);
    expect(root.querySelector('keanu-agent-suggestions')!.getAttribute('role')).toBeNull();
  });

  it('sends the suggestion when it is chosen, and says which one', async () => {
    const playback = play(recording('plain-text'));
    const shown = await render(Given, playback.providers);
    buttons(shown.root)[1]!.click();
    await shown.settle();
    expect(shown.fixture.componentInstance.chosen).toEqual(['Who signs?']);
    const asked = Object.values(playback.controller.getSnapshot().messages).filter((message) => message.role === 'user');
    expect(asked.map((message) => message.parts.map((part) => (part.type === 'text' ? part.text : '')).join(''))).toEqual(['Who signs?']);
  });

  it('is off while a run is going: the buttons are disabled and send nothing', async () => {
    const playback = play(recording('plain-text'));
    const shown = await render(Given, playback.providers);
    playback.start();
    await shown.settle();
    expect(buttons(shown.root).every((button) => button.disabled)).toBe(true);
    buttons(shown.root)[0]!.click();
    expect(shown.fixture.componentInstance.chosen).toEqual([]);
  });
});

describe('the empty state of the list', () => {
  it('holds the suggestions a page projects into it, and lets them go with the first message', async () => {
    const playback = play(recording('plain-text'));
    const shown = await render(Projected, playback.providers);
    const empty = shown.root.querySelector('.keanu-agent-messages-empty')!;
    expect(empty.querySelector('keanu-empty-state .keanu-empty-state-heading')?.textContent?.trim()).toBe('Ask about the contract');
    expect(empty.querySelector('keanu-empty-state')?.contains(empty.querySelector('keanu-agent-suggestions'))).toBe(true);
    buttons(shown.root)[0]!.click();
    await shown.settle();
    expect(shown.root.querySelector('.keanu-agent-messages-empty')).toBeNull();
    expect(shown.root.querySelector('keanu-agent-suggestions')).toBeNull();
  });

  it('shows the suggestions of the thread under its own invitation when nothing is projected', async () => {
    const thread = { ...conversation([]), suggestions: ['Start here'] };
    const shown = await render(Plain, threadOf(thread));
    const empty = shown.root.querySelector('.keanu-agent-messages-empty')!;
    expect(empty.querySelector('.keanu-empty-state-heading')?.textContent?.trim()).toBe('Ask your first question');
    expect(buttons(shown.root).map((button) => button.textContent?.trim())).toEqual(['Start here']);
  });

  it('has no suggestions, and no group, when the thread offers none', async () => {
    const shown = await render(Plain, threadOf(conversation([])));
    expect(shown.root.querySelector('.keanu-agent-messages-empty')).not.toBeNull();
    expect(buttons(shown.root)).toEqual([]);
  });

  it('does not show the empty state once the conversation has a message', async () => {
    const shown = await render(Plain, threadOf(conversation([{ id: 'u1', role: 'user', parts: [text('u1', 'Hello')] }])));
    expect(shown.root.querySelector('.keanu-agent-messages-empty')).toBeNull();
  });
});
