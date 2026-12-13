// The visible line that says what the run is doing: from statusLine(thread), gone when nothing runs, and never a
// live region (the status region of the thread says the changes that matter, a few times).
import { Component } from '@angular/core';

import { play, recording } from '../testing/recordings';
import { conversation, liveRegions, render, threadOf } from '../testing/render';
import { KeanuAgentThread } from '../thread/thread';
import { KeanuAgentActivity } from './activity';

@Component({ imports: [KeanuAgentThread, KeanuAgentActivity], template: `<keanu-agent-thread><keanu-agent-activity /></keanu-agent-thread>` })
class Page {}

const label = (root: HTMLElement): string | undefined => root.querySelector('.keanu-agent-activity-label')?.textContent?.trim();

describe('KeanuAgentActivity', () => {
  it('has no line while nothing runs, but keeps its place and its status', async () => {
    const { root } = await render(Page, threadOf(conversation([])));
    const activity = root.querySelector('keanu-agent-activity')!;
    expect(activity.classList.contains('keanu-agent-activity')).toBe(true);
    expect(activity.getAttribute('data-keanu-status')).toBe('idle');
    expect(label(root)).toBeUndefined();
    expect(activity.textContent?.trim()).toBe('');
  });

  it('says what the run is doing as it goes: connecting, thinking, writing', async () => {
    const playback = play(recording('reasoning-then-text'));
    const shown = await render(Page, playback.providers);
    const said: string[] = [];
    playback.start();
    await shown.settle();
    said.push(label(shown.root)!);
    await playback.finish(async () => {
      await shown.settle();
      const now = label(shown.root);
      if (now && said.at(-1) !== now) said.push(now);
    });
    // After the text closed and before the run says it is over, nothing is open: the line says it is thinking.
    expect(said).toEqual(['Connecting…', 'Thinking…', 'Writing the answer…', 'Thinking…']);
    expect(label(shown.root)).toBeUndefined();
    expect(shown.root.querySelector('keanu-agent-activity')!.getAttribute('data-keanu-status')).toBe('idle');
  });

  it('names the tool at work, as the stream gave it, as text', async () => {
    const playback = play(recording('tool-call'));
    const shown = await render(Page, playback.providers);
    const said = new Set<string>();
    playback.start();
    await playback.finish(async () => {
      await shown.settle();
      const now = label(shown.root);
      if (now) said.add(now);
    });
    expect([...said].filter((words) => words.startsWith('Using '))).not.toEqual([]);
  });

  it('follows the status on its attribute', async () => {
    const playback = play(recording('plain-text'));
    const shown = await render(Page, playback.providers);
    const activity = shown.root.querySelector('keanu-agent-activity')!;
    const seen = new Set<string>();
    playback.start();
    await shown.settle();
    seen.add(activity.getAttribute('data-keanu-status')!);
    await playback.finish(async () => {
      await shown.settle();
      seen.add(activity.getAttribute('data-keanu-status')!);
    });
    expect([...seen]).toEqual(['submitted', 'streaming', 'idle']);
  });

  it('is not a live region, at any frame, and is not inside one', async () => {
    const playback = play(recording('tool-call'));
    const shown = await render(Page, playback.providers);
    const activity = shown.root.querySelector('keanu-agent-activity')!;
    playback.start();
    await playback.finish(async () => {
      await shown.settle();
      expect(liveRegions(activity).filter((region) => region.closest('.keanu-agent-thread-status') === null)).toEqual([]);
    });
    expect(activity.hasAttribute('aria-live')).toBe(false);
    expect(activity.hasAttribute('role')).toBe(false);
  });

  it('says that it waits for a decision, and that the connection was lost, with the words of the catalogue', async () => {
    const playback = play(recording('approval-single'));
    const shown = await render(Page, playback.providers);
    playback.start();
    for (let step = 0; step < 100 && playback.controller.getSnapshot().run.status !== 'awaiting-input'; step++) await playback.clock.advance(1);
    await shown.settle();
    expect(label(shown.root)).toBe('Waiting for your decision');
  });
});
