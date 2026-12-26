import { Component } from '@angular/core';
import type { Message } from '@keanui/agent-core';

import { answer, play } from '../testing/recordings';
import { conversation, page, render, text, threadOf } from '../testing/render';
import { provideAgentUi } from '../thread/options';
import { KeanuAgentMessages } from './messages';

const turns = (count: number): Omit<Message, 'parentId'>[] =>
  Array.from({ length: count }, (_, index) =>
    index % 2 === 0
      ? { id: `u${index}`, role: 'user' as const, parts: [text(`u${index}`, `Question ${index}`)] }
      : { id: `a${index}`, role: 'assistant' as const, parts: [text(`a${index}`, `Answer ${index}`)], end: 'complete' as const },
  );

@Component({ imports: [KeanuAgentMessages], template: `<keanu-agent-messages />` })
class Alone {}

@Component({ imports: [KeanuAgentMessages], template: `<keanu-agent-messages [headingLevel]="2"><p id="own">Nothing yet. Ask about a contract.</p></keanu-agent-messages>` })
class WithEmpty {}

/** jsdom lays nothing out: the sizes of the region are what the spec says, and the observer fires when it says. */
function layout(host: HTMLElement) {
  const sizes = { scrollHeight: 0, clientHeight: 0, scrollTop: 0 };
  for (const name of ['scrollHeight', 'clientHeight', 'scrollTop'] as const) {
    Object.defineProperty(host, name, { configurable: true, get: () => sizes[name], set: (value: number) => (sizes[name] = value) });
  }
  return sizes;
}
let resized: (() => void)[] = [];

describe('KeanuAgentMessages', () => {
  beforeEach(() => {
    resized = [];
    vi.stubGlobal(
      'ResizeObserver',
      class {
        constructor(private readonly callback: () => void) {}
        observe(): void {
          resized.push(this.callback);
          this.callback();
        }
        disconnect(): void {
          resized = resized.filter((callback) => callback !== this.callback);
        }
      },
    );
  });
  afterEach(() => vi.unstubAllGlobals());
  const grow = (): void => resized.forEach((callback) => callback());

  it('is a named region that holds one article per message, oldest first', async () => {
    const { root } = await render(Alone, threadOf(conversation(turns(4))));
    const region = root.querySelector('.keanu-agent-messages')!;
    expect(region.classList.contains('keanu-agent-messages')).toBe(true);
    expect([region.getAttribute('role'), region.getAttribute('aria-label')]).toEqual(['region', 'Messages']);
    const articles = [...region.querySelectorAll('.keanu-agent-messages-list > [role="article"]')];
    expect(articles.map((article) => article.querySelector('.keanu-agent-message-body')?.textContent?.trim())).toEqual(['Question 0', 'Answer 1', 'Question 2', 'Answer 3']);
    expect(region.querySelector('.keanu-agent-messages-empty')).toBeNull();
  });

  it('does not show the instructions an application gives the model', async () => {
    const thread = conversation([{ id: 's1', role: 'system', parts: [text('s1', 'Answer in one line.')] }, ...turns(2)]);
    const { root } = await render(Alone, threadOf(thread));
    expect(root.querySelectorAll('[role="article"]').length).toBe(2);
    expect(root.textContent).not.toContain('Answer in one line.');
  });

  it('invites a first question while there is no message, with a heading under the level of its place', async () => {
    const { root } = await render(Alone, [...threadOf(conversation([])), provideAgentUi({ headingLevel: 2 })]);
    const empty = root.querySelector('.keanu-agent-messages-empty')!;
    expect(empty.querySelector('h2')?.textContent?.trim()).toBe('Ask your first question');
    expect(empty.textContent).toContain('Write below or choose a suggestion.');
    expect(root.querySelectorAll('[role="article"]').length).toBe(0);
  });

  it('shows what the application puts inside it instead, and only while there is no message', async () => {
    const playback = play(answer('Thirty days.'));
    const shown = await render(WithEmpty, playback.providers);
    const empty = shown.root.querySelector('.keanu-agent-messages-empty')!;
    expect(empty.querySelector('#own')?.textContent).toBe('Nothing yet. Ask about a contract.');
    expect(empty.textContent).not.toContain('Ask your first question');
    playback.start();
    await shown.settle();
    expect(shown.root.querySelector('.keanu-agent-messages-empty')).toBeNull();
    expect(shown.root.querySelector('#own')).toBeNull();
    expect(shown.root.querySelector('[role="heading"]')?.getAttribute('aria-level')).toBe('2');
  });

  it('shows the latest messages of a long conversation, and the earlier ones a page at a time', async () => {
    const shown = await render(Alone, [...threadOf(conversation(turns(7))), provideAgentUi({ pageSize: 3 })]);
    const bodies = () => [...shown.root.querySelectorAll('.keanu-agent-message-body')].map((body) => body.textContent?.trim());
    const earlier = () => shown.root.querySelector<HTMLButtonElement>('.keanu-agent-messages-earlier');
    expect(bodies()).toEqual(['Question 4', 'Answer 5', 'Question 6']);
    expect(earlier()?.textContent?.trim()).toBe('Show 3 earlier messages');
    expect(earlier()?.getAttribute('type')).toBe('button');
    const kept = shown.root.querySelectorAll('[role="article"]')[0];

    earlier()!.focus();
    earlier()!.click();
    await shown.settle();
    expect(bodies()).toEqual(['Answer 1', 'Question 2', 'Answer 3', 'Question 4', 'Answer 5', 'Question 6']);
    expect(shown.root.querySelectorAll('[role="article"]')[3]).toBe(kept);
    expect(earlier()?.textContent?.trim()).toBe('Show 1 earlier messages');
    expect(document.activeElement).toBe(earlier());

    earlier()!.click();
    await shown.settle();
    expect(bodies().length).toBe(7);
    expect(earlier()).toBeNull();
    // The button is gone: the focus it had stays in the region, never on the page behind.
    expect(document.activeElement).toBe(shown.root.querySelector('.keanu-agent-messages'));
  });

  it('keeps the messages on screen where they were when earlier ones are shown above them', async () => {
    const shown = await render(Alone, [...threadOf(conversation(turns(6))), provideAgentUi({ pageSize: 2 })]);
    const host = shown.root.querySelector<HTMLElement>('.keanu-agent-messages')!;
    const sizes = layout(host);
    Object.assign(sizes, { scrollHeight: 400, clientHeight: 200, scrollTop: 0 });
    const earlier = shown.root.querySelector<HTMLButtonElement>('.keanu-agent-messages-earlier')!;
    earlier.click();
    sizes.scrollHeight = 700;
    await shown.settle();
    expect(sizes.scrollTop).toBe(300);
  });

  it('takes the keyboard focus only while its messages do not fit', async () => {
    const shown = await render(Alone, threadOf(conversation(turns(4))));
    const host = shown.root.querySelector<HTMLElement>('.keanu-agent-messages')!;
    expect(host.getAttribute('tabindex')).toBe('-1');
    Object.assign(layout(host), { scrollHeight: 900, clientHeight: 300 });
    grow();
    await shown.settle();
    expect(host.getAttribute('tabindex')).toBe('0');
  });

  it('follows the end of an answer as it grows', async () => {
    const playback = play(answer('word '.repeat(60), 20));
    const shown = await render(Alone, playback.providers);
    const host = shown.root.querySelector<HTMLElement>('.keanu-agent-messages')!;
    const sizes = layout(host);
    Object.assign(sizes, { scrollHeight: 400, clientHeight: 300 });
    playback.start();
    await playback.finish(async () => {
      await shown.settle();
      sizes.scrollHeight += 100;
      grow();
      await shown.settle();
      expect(sizes.scrollTop).toBe(sizes.scrollHeight);
      expect(host.getAttribute('data-keanu-following')).toBe('true');
    });
    expect(sizes.scrollHeight).toBeGreaterThan(600);
    expect(shown.root.querySelector<HTMLElement>('.keanu-agent-messages-latest')?.hidden).toBe(true);
  });

  it('leaves a reader who scrolled away where they are, and offers the latest', async () => {
    const playback = play(answer('word '.repeat(60), 20));
    const shown = await render(Alone, playback.providers);
    const host = shown.root.querySelector<HTMLElement>('.keanu-agent-messages')!;
    const sizes = layout(host);
    expect(shown.root.querySelector('.keanu-agent-messages-latest.keanu-button')).not.toBeNull();
    const latest = shown.root.querySelector<HTMLButtonElement>('.keanu-agent-messages-latest')!;
    playback.start();
    await playback.step();
    await playback.step();
    await shown.settle();
    Object.assign(sizes, { scrollHeight: 1000, clientHeight: 300 });
    grow();
    expect(sizes.scrollTop).toBe(1000);

    // The reader scrolls up, past the 48 px that still count as the end.
    sizes.scrollTop = 400;
    host.dispatchEvent(new Event('scroll'));
    await shown.settle();
    expect(host.getAttribute('data-keanu-following')).toBe('false');
    expect(latest.hidden).toBe(false);
    expect(latest.textContent?.trim()).toBe('Jump to latest');

    await playback.step();
    await shown.settle();
    sizes.scrollHeight = 1200;
    grow();
    await shown.settle();
    expect(sizes.scrollTop).toBe(400);
    expect(latest.textContent?.trim()).toBe('New messages. Jump to latest');
    expect(latest.getAttribute('type')).toBe('button');

    latest.focus();
    latest.click();
    await shown.settle();
    expect(sizes.scrollTop).toBe(1200);
    expect(host.getAttribute('data-keanu-following')).toBe('true');
    expect(latest.hidden).toBe(true);
    // The button hid itself: its focus goes to the region it was in.
    expect(document.activeElement).toBe(host);
    await playback.finish();
  });

  it('comes back to following when the reader scrolls to the end', async () => {
    const shown = await render(Alone, threadOf(conversation(turns(4))));
    const host = shown.root.querySelector<HTMLElement>('.keanu-agent-messages')!;
    const sizes = layout(host);
    Object.assign(sizes, { scrollHeight: 1000, clientHeight: 300 });
    grow();
    sizes.scrollTop = 100;
    host.dispatchEvent(new Event('scroll'));
    await shown.settle();
    expect(host.getAttribute('data-keanu-following')).toBe('false');
    sizes.scrollTop = 660;
    host.dispatchEvent(new Event('scroll'));
    await shown.settle();
    expect(host.getAttribute('data-keanu-following')).toBe('true');
  });

  it('brings the message the reader sends into view, wherever the list was', async () => {
    const playback = play(answer('Thirty days.'));
    const shown = await page(playback);
    const host = shown.root.querySelector<HTMLElement>('.keanu-agent-messages')!;
    const sizes = layout(host);
    Object.assign(sizes, { scrollHeight: 1000, clientHeight: 300 });
    grow();
    sizes.scrollTop = 100;
    host.dispatchEvent(new Event('scroll'));
    await shown.settle();
    expect(host.getAttribute('data-keanu-following')).toBe('false');
    playback.start();
    await shown.settle();
    expect(sizes.scrollTop).toBe(1000);
    expect(host.getAttribute('data-keanu-following')).toBe('true');
    await playback.finish();
  });

  it('opens a conversation that does not fit at its latest message', async () => {
    const sized = Object.getOwnPropertyDescriptor(Element.prototype, 'scrollHeight');
    const client = Object.getOwnPropertyDescriptor(Element.prototype, 'clientHeight');
    Object.defineProperty(Element.prototype, 'scrollHeight', { configurable: true, get: () => 900 });
    Object.defineProperty(Element.prototype, 'clientHeight', { configurable: true, get: () => 300 });
    try {
      const shown = await render(Alone, threadOf(conversation(turns(6))));
      const host = shown.root.querySelector<HTMLElement>('.keanu-agent-messages')!;
      expect(host.scrollTop).toBe(900);
      expect(host.getAttribute('tabindex')).toBe('0');
    } finally {
      if (sized) Object.defineProperty(Element.prototype, 'scrollHeight', sized);
      if (client) Object.defineProperty(Element.prototype, 'clientHeight', client);
    }
  });
});
