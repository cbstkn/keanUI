// The actions under a finished answer: copy of its text with the feedback of @keanui/ui, and what an application
// projects beside it.
import { Component, signal } from '@angular/core';
import type { Message } from '@keanui/agent-core';
import type { Icons } from '@keanui/ui';

import { KeanuAgentMessages } from '../messages/messages';
import { play, recording } from '../testing/recordings';
import { conversation, render, text, threadOf } from '../testing/render';
import { KeanuAgentThread } from '../thread/thread';
import { KeanuAgentActions } from './actions';

const answer = (parts: Message['parts']): Message => ({ id: 'a1', role: 'assistant', parentId: null, parts, end: 'complete' });

@Component({
  imports: [KeanuAgentActions],
  template: `<keanu-agent-actions [message]="message()" [icons]="icons()"><button type="button" id="more">More</button></keanu-agent-actions>`,
})
class Host {
  readonly message = signal<Message>(answer([text('t1', 'It is **thirty** days.'), text('t2', 'See clause 4.')]));
  readonly icons = signal<Icons | undefined>(undefined);
}

@Component({ imports: [KeanuAgentThread, KeanuAgentMessages], template: `<keanu-agent-thread><keanu-agent-messages /></keanu-agent-thread>` })
class Page {}

let written: string[];
beforeEach(() => {
  written = [];
  Object.defineProperty(navigator, 'clipboard', { configurable: true, value: { writeText: (value: string) => (written.push(value), Promise.resolve()) } });
});
afterEach(() => Reflect.deleteProperty(navigator, 'clipboard'));

describe('KeanuAgentActions', () => {
  it('is a line with a copy control named for what it copies, and what the application projects after it', async () => {
    const { root } = await render(Host, threadOf(conversation([])));
    const actions = root.querySelector('keanu-agent-actions')!;
    expect(actions.classList.contains('keanu-agent-actions')).toBe(true);
    expect(actions.querySelector('keanu-copy-feedback.keanu-agent-actions-copy button')?.textContent?.trim()).toBe('Copy answer');
    expect(actions.querySelector('#more')).not.toBeNull();
    expect(actions.lastElementChild).toBe(actions.querySelector('#more'));
  });

  it('copies the text of the answer as the model wrote it, its parts apart by a blank line, and says it is copied', async () => {
    const shown = await render(Host, threadOf(conversation([])));
    shown.root.querySelector<HTMLButtonElement>('keanu-copy-feedback button')!.click();
    await shown.fixture.whenStable();
    await shown.settle();
    expect(written).toEqual(['It is **thirty** days.\n\nSee clause 4.']);
    expect(shown.root.querySelector('[role="status"]')?.textContent?.trim()).toBe('Answer copied');
  });

  it('copies no reasoning, no tool and no file: only the text', async () => {
    const shown = await render(Host, threadOf(conversation([])), (fixture) =>
      fixture.componentInstance.message.set(
        answer([
          { type: 'reasoning', id: 'r1', text: 'secret thoughts', streaming: false, encryptedValue: 'b3BhcXVl' },
          { type: 'tool', id: 'c1', name: 'search', argsText: '{}', state: 'done' },
          text('t1', 'Only this.'),
        ]),
      ),
    );
    shown.root.querySelector<HTMLButtonElement>('keanu-copy-feedback button')!.click();
    await shown.fixture.whenStable();
    expect(written).toEqual(['Only this.']);
  });

  it('has nothing to copy, and offers no copy, for an answer without text', async () => {
    const shown = await render(Host, threadOf(conversation([])), (fixture) =>
      fixture.componentInstance.message.set(answer([{ type: 'tool', id: 'c1', name: 'search', argsText: '{}', state: 'done' }])),
    );
    expect(shown.root.querySelector('keanu-copy-feedback')).toBeNull();
    expect(shown.root.querySelector('#more')).not.toBeNull();
  });

  it('shows the words by default, and the icon alone, named and with a tooltip, on request', async () => {
    const shown = await render(Host, threadOf(conversation([])));
    const actions = shown.root.querySelector('keanu-agent-actions')!;
    expect(actions.getAttribute('data-icons')).toBe('leading');
    expect(actions.querySelector('.keanu-link-button')).not.toBeNull();
    shown.fixture.componentInstance.icons.set('only');
    await shown.settle();
    expect(actions.getAttribute('data-icons')).toBe('only');
    const icon = actions.querySelector<HTMLButtonElement>('button.keanu-icon-button')!;
    expect(icon.getAttribute('aria-label')).toBe('Copy answer');
  });

  it('sits under a finished answer of the thread, and not under a question or an answer on its way', async () => {
    const playback = play(recording('plain-text'));
    const shown = await render(Page, playback.providers);
    playback.start();
    await playback.step();
    await playback.step();
    await shown.settle();
    expect(shown.root.querySelectorAll('keanu-agent-actions')).toHaveLength(0);
    await playback.finish(() => shown.settle());
    await shown.settle();
    const articles = [...shown.root.querySelectorAll('keanu-agent-message')];
    expect(articles.map((article) => [article.getAttribute('data-keanu-role'), article.querySelector('keanu-agent-actions') !== null])).toEqual([
      ['user', false],
      ['assistant', true],
    ]);
  });
});
