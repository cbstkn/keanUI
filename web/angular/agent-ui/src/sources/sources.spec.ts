// The evidence of an answer: the numbered marker of a source in the text (a toggle button with a tooltip of its
// title and origin), the source panel it opens (a side sheet of @keanui/ui, the message's sources in their numbers,
// the one asked for current, a link only where the policy allows it and through the same question as a link of an
// answer, the focus back on the marker when it closes), the passages of the selected source marked in the text, and
// the note under an answer whose support is partial or missing.
import { Component } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import type { Source } from '@keanui/agent-core';
import { AGENT_CATALOGUES } from '@keanui/agent-css';

import { KeanuAgentMessages } from '../messages/messages';
import { play, recording } from '../testing/recordings';
import { conversation, render, text, threadOf } from '../testing/render';
import { KeanuAgentThread } from '../thread/thread';
import { KeanuAgentSources, type SourceOpened } from './sources';

const WORDS = AGENT_CATALOGUES.en.translations;

@Component({
  imports: [KeanuAgentThread, KeanuAgentMessages, KeanuAgentSources],
  template: `
    <button type="button" id="elsewhere">Elsewhere</button>
    <keanu-agent-thread>
      <keanu-agent-messages />
      <keanu-agent-sources (opened)="opened.push($event)" />
    </keanu-agent-thread>
  `,
})
class Page {
  readonly opened: SourceOpened[] = [];
}

const overlay = (): HTMLElement | null => document.querySelector<HTMLElement>('.cdk-overlay-container .cdk-dialog-container');
const panels = (): HTMLElement[] => [...document.querySelectorAll<HTMLElement>('.cdk-overlay-container .keanu-agent-sources')];
afterEach(() => document.querySelectorAll('.cdk-overlay-container').forEach((container) => container.replaceChildren()));

async function played(name: string) {
  const playback = play(recording(name));
  const shown = await render(Page, playback.providers);
  playback.start();
  await playback.finish(() => shown.settle());
  await shown.settle();
  const chips = (): HTMLButtonElement[] => [...shown.root.querySelectorAll<HTMLButtonElement>('button.keanu-agent-citation')];
  return { ...shown, playback, chips };
}

async function settleAll(settle: () => Promise<void>): Promise<void> {
  await settle();
  for (let step = 0; step < 5; step++) await Promise.resolve();
  await settle();
}

describe('KeanuAgentCitation', () => {
  it('citations-codepoints: two markers, numbered by first appearance; the citation of an unknown source is absent', async () => {
    const { chips, playback } = await played('citations-codepoints');
    expect(chips().map((chip) => chip.textContent?.trim())).toEqual(['1', '2']);
    expect(chips().map((chip) => chip.getAttribute('aria-label'))).toEqual(['Source 1: Price list', 'Source 2: Renewal terms']);
    expect(chips().every((chip) => chip.getAttribute('aria-pressed') === 'false')).toBe(true);
    expect(chips().every((chip) => chip.type === 'submit' || chip.getAttribute('type') === 'button')).toBe(true);
    // The thread kept no citation of s9: the stream named a source it never sent.
    expect(Object.keys(playback.controller.getSnapshot().sources)).not.toContain('s9');
  });

  it('shows the title and the origin of its source in a tooltip when the keyboard reaches it', async () => {
    const { chips, settle } = await played('citations-codepoints');
    document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Tab', bubbles: true }));
    chips()[0]!.dispatchEvent(new FocusEvent('focus'));
    await settle();
    const tip = document.querySelector('.cdk-overlay-container .keanu-tooltip');
    expect(tip?.textContent).toBe('Price list (Archive)');
    // A source without an origin of its own takes the host of its address.
    chips()[0]!.dispatchEvent(new FocusEvent('blur'));
    chips()[1]!.dispatchEvent(new FocusEvent('focus'));
    await settle();
    expect([...document.querySelectorAll('.cdk-overlay-container .keanu-tooltip')].map((item) => item.textContent)).toContain('Renewal terms (example.test)');
  });
});

describe('KeanuAgentSources', () => {
  it('a marker opens the panel with the sources of its message, the one asked for current; closing gives the focus back', async () => {
    const shown = await played('citations-codepoints');
    const [first] = shown.chips();
    first!.focus();
    first!.click();
    await settleAll(shown.settle);

    expect(panels().length).toBe(1);
    const panel = panels()[0]!;
    expect(overlay()?.textContent).toContain(WORDS['keanu.agentSources.title']);
    const items = [...panel.querySelectorAll<HTMLElement>('li.keanu-agent-sources-item')];
    expect(items.map((item) => item.querySelector('.keanu-agent-sources-title')?.textContent)).toEqual(['Price list', 'Renewal terms']);
    expect(items.map((item) => item.getAttribute('aria-current'))).toEqual(['true', null]);
    expect(items[0]!.querySelector('.keanu-agent-sources-origin')?.textContent).toBe('From Archive');
    expect(items[0]!.querySelector('.keanu-agent-sources-quote')?.textContent).toContain('The fee is thirty euro.');
    expect(items[0]!.querySelector('.keanu-agent-sources-locator')?.textContent).toBe('Location: 5120–5143');
    expect(items[1]!.querySelector('.keanu-agent-sources-locator')?.textContent).toBe('Location: p. 3, § 7.2');
    expect(items[1]!.querySelector('.keanu-agent-sources-snippet')?.textContent).toBe('Renews automatically each year.');
    // An address the policy refuses is no link: it is said that there is none.
    expect(items[0]!.querySelector('a, .keanu-agent-sources-open')).toBeNull();
    expect(items[0]!.textContent).toContain(WORDS['keanu.agentSources.noLink']);

    expect(first!.getAttribute('aria-pressed')).toBe('true');
    const active = [...shown.root.querySelectorAll('.keanu-agent-markdown-cited[data-keanu-active="true"]')];
    expect(active.length).toBe(1);
    expect(active[0]!.textContent).toContain('Fee: 30');
    expect(shown.fixture.componentInstance.opened.map((event) => [event.source.id, event.citation.number])).toEqual([['s1', 1]]);

    const close = [...overlay()!.querySelectorAll<HTMLButtonElement>('button')].find((item) => item.getAttribute('aria-label') === WORDS['keanu.agentSources.close'])!;
    close.click();
    await settleAll(shown.settle);
    await new Promise((resolve) => setTimeout(resolve, 0));
    await settleAll(shown.settle);
    expect(document.activeElement).toBe(first);
    expect(first!.getAttribute('aria-pressed')).toBe('false');
    expect(shown.root.querySelectorAll('.keanu-agent-markdown-cited[data-keanu-active="true"]').length).toBe(0);
  });

  it('a link to the source goes through the same question as a link of an answer, and shows its real host', async () => {
    const shown = await played('citations-codepoints');
    shown.chips()[1]!.click();
    await settleAll(shown.settle);
    const item = panels()[0]!.querySelectorAll<HTMLElement>('li.keanu-agent-sources-item')[1]!;
    expect(item.getAttribute('aria-current')).toBe('true');
    const open = item.querySelector<HTMLButtonElement>('button.keanu-agent-sources-open')!;
    expect(open.textContent?.trim()).toBe('Open source: Renewal terms');
    expect(item.querySelector('a')).toBeNull();
    open.click();
    await settleAll(shown.settle);
    const question = [...document.querySelectorAll<HTMLElement>('.cdk-overlay-container .cdk-dialog-container')].at(-1)!;
    expect(question.textContent).toContain('example.test');
    expect(question.querySelector('a')?.getAttribute('href')).toBe('https://example.test/terms');
  });

  it('source-before-first-token: the panel lists the source the answer cites, with its place in a table', async () => {
    const shown = await played('source-before-first-token');
    expect(shown.chips().map((chip) => chip.textContent?.trim())).toEqual(['1']);
    shown.chips()[0]!.click();
    await settleAll(shown.settle);
    const items = [...panels()[0]!.querySelectorAll<HTMLElement>('li.keanu-agent-sources-item')];
    expect(items.map((item) => item.querySelector('.keanu-agent-sources-title')?.textContent)).toEqual(['Supply contract']);
    expect(items[0]!.querySelector('.keanu-agent-sources-locator')?.textContent).toBe('Location: Terms, r12, 2');
  });

  it('the width of the panel is an option of the set', async () => {
    @Component({ imports: [KeanuAgentThread, KeanuAgentMessages, KeanuAgentSources], template: `<keanu-agent-thread><keanu-agent-messages /><keanu-agent-sources width="wide" /></keanu-agent-thread>` })
    class Wide {}
    const playback = play(recording('citations-codepoints'));
    const shown = await render(Wide, playback.providers);
    playback.start();
    await playback.finish(() => shown.settle());
    shown.root.querySelector<HTMLButtonElement>('button.keanu-agent-citation')!.click();
    await settleAll(shown.settle);
    expect(panels()[0]!.getAttribute('data-width')).toBe('wide');
  });

  it('without a panel in the page, a marker still toggles its passages', async () => {
    @Component({ imports: [KeanuAgentThread, KeanuAgentMessages], template: `<keanu-agent-thread><keanu-agent-messages /></keanu-agent-thread>` })
    class Bare {}
    const playback = play(recording('citations-codepoints'));
    const shown = await render(Bare, playback.providers);
    playback.start();
    await playback.finish(() => shown.settle());
    const chip = shown.root.querySelector<HTMLButtonElement>('button.keanu-agent-citation')!;
    chip.click();
    await shown.settle();
    expect(overlay()).toBeNull();
    expect(chip.getAttribute('aria-pressed')).toBe('true');
    expect(shown.root.querySelectorAll('[data-keanu-active="true"]').length).toBe(1);
    chip.click();
    await shown.settle();
    expect(chip.getAttribute('aria-pressed')).toBe('false');
  });
});

describe('the grounding note', () => {
  it('a partial answer says how many sources it rests on, that only part is supported, and what the server said limits it', async () => {
    const { root } = await played('citations-codepoints');
    const note = root.querySelector('.keanu-agent-message-grounding')?.textContent ?? '';
    expect(note).toContain('Based on 2 sources.');
    expect(note).toContain(WORDS['keanu.agentMessage.groundingPartial']);
    expect(note).toContain('One source is a draft.');
  });

  it('a grounded answer has only its count; a conflicting one says its sources disagree', async () => {
    const sources: Record<string, Source> = { s1: { id: 's1', kind: 'web', title: 'A', uri: 'https://a.example/' } };
    const answer = (status: 'grounded' | 'conflicting') =>
      conversation([
        { id: 'u1', role: 'user', parts: [text('u1', 'Q?')] },
        { id: 'a1', role: 'assistant', end: 'complete', parts: [text('t1', 'Yes.', { citations: [{ sourceId: 's1', start: 0, end: 3 }], grounding: { status } })] },
      ]);
    const grounded = await render(Page, threadOf({ ...answer('grounded'), sources }));
    expect(grounded.root.querySelector('.keanu-agent-message-grounding')?.textContent?.trim()).toBe('Based on 1 sources.');
    TestBed.resetTestingModule();
    const conflicting = await render(Page, threadOf({ ...answer('conflicting'), sources }));
    expect(conflicting.root.querySelector('.keanu-agent-message-grounding')?.textContent).toContain(WORDS['keanu.agentMessage.groundingConflicting']);
  });
});
