import { Component, signal } from '@angular/core';
import { AGENT_CATALOGUES } from '@keanui/agent-css';
import type { Density } from '@keanui/design';
import type { Width } from '@keanui/ui';

import { MAX_ANNOUNCEMENTS_PER_RUN } from '@keanui/agent-core/view';
import { answer, play, recording, type Playback } from '../testing/recordings';
import { conversation, page, render, text, threadOf, type Rendered } from '../testing/render';
import { KEANU_AGENT_ANNOUNCER, type AgentAnnouncer } from './announcer';
import { KeanuAgentThread, type AgentThreadLayout } from './thread';

const WORDS = AGENT_CATALOGUES.en.translations;
const region = (root: HTMLElement): HTMLElement => root.querySelector<HTMLElement>('.keanu-agent-thread-status')!;

/** Plays the recording to its end and returns everything the status region said, in order. */
async function heard(playback: Playback, shown: Rendered<unknown>): Promise<string[]> {
  const said: string[] = [];
  let last = region(shown.root).textContent ?? '';
  const listen = async (): Promise<void> => {
    await shown.settle();
    const now = region(shown.root).textContent ?? '';
    if (now !== last) said.push(now);
    last = now;
  };
  playback.start();
  await listen();
  await playback.finish(listen);
  return said;
}

describe('KeanuAgentThread: the status region', () => {
  it('is in the page before the first frame, empty, polite, and the only live region of the conversation', async () => {
    const playback = play(recording('plain-text'));
    const { root } = await page(playback);
    const status = region(root);
    expect(status.textContent).toBe('');
    expect([status.getAttribute('role'), status.getAttribute('aria-live'), status.getAttribute('aria-atomic')]).toEqual(['status', 'polite', 'true']);
    expect(status.parentElement).toBe(root.querySelector('.keanu-agent-thread'));
    expect(root.querySelectorAll('[aria-live], [role="status"], [role="alert"], [role="log"]').length).toBe(1);
  });

  it('is the same element from the first render to the end of a run', async () => {
    const playback = play(recording('plain-text'));
    const shown = await page(playback);
    const status = region(shown.root);
    await heard(playback, shown);
    expect(region(shown.root)).toBe(status);
  });

  it('says that a plain answer started and that it is ready, and nothing in between', async () => {
    const playback = play(recording('plain-text'));
    const said = await heard(playback, await page(playback));
    expect(said).toEqual([WORDS['keanu.agentThread.announceStarted'], WORDS['keanu.agentThread.announceReady']]);
    expect(said.length).toBeLessThanOrEqual(MAX_ANNOUNCEMENTS_PER_RUN);
  });

  it('says a 50,000-character answer no more often than a short one', async () => {
    // An answer of a hundred paragraphs, in two hundred chunks.
    const paragraph = `${'The notice period is thirty days and the renewal is automatic. '.repeat(8).trim()}\n\n`;
    const long = paragraph.repeat(100).slice(0, 50_000);
    expect(long.length).toBe(50_000);
    const playback = play(answer(long, 250));
    const shown = await page(playback);
    const said = await heard(playback, shown);
    expect(said).toEqual([WORDS['keanu.agentThread.announceStarted'], WORDS['keanu.agentThread.announceReady']]);
    expect(said.length).toBeLessThanOrEqual(MAX_ANNOUNCEMENTS_PER_RUN);
    expect(shown.root.querySelector('.keanu-agent-markdown')?.textContent?.length).toBeGreaterThan(49_000);
    expect(shown.root.querySelectorAll('.keanu-agent-markdown-block').length).toBeGreaterThan(90);
  }, 30_000);

  it('says a lost connection once, and the failure when the connection does not come back', async () => {
    const playback = play(recording('truncated'));
    const said = await heard(playback, await page(playback));
    expect(said).toEqual([
      WORDS['keanu.agentThread.announceStarted'],
      WORDS['keanu.agentThread.announceReconnecting'],
      WORDS['keanu.agentThread.announceFailed'],
    ]);
    expect(said.length).toBeLessThanOrEqual(MAX_ANNOUNCEMENTS_PER_RUN);
  });

  it('says that the run waits for a decision, then the run that follows the answer', async () => {
    const playback = play(recording('approval-single'));
    const said = await heard(playback, await page(playback));
    expect(said).toEqual([
      WORDS['keanu.agentThread.announceStarted'],
      WORDS['keanu.agentThread.announceNeedsAnswer'],
      WORDS['keanu.agentThread.announceStarted'],
      WORDS['keanu.agentThread.announceReady'],
    ]);
  });

  it('says a stopped answer in its own words', async () => {
    const stopped = play(recording('cancelled'));
    expect((await heard(stopped, await page(stopped))).at(-1)).toBe(WORDS['keanu.agentThread.announceStopped']);
  });

  it('says nothing about a conversation that was already there', async () => {
    const { root } = await page(threadOf(conversation([{ id: 'm1', role: 'assistant', parts: [text('m1', 'Done.')], end: 'complete' }], { runId: 'r1', end: 'complete' })));
    expect(region(root).textContent).toBe('');
  });
});

describe('KeanuAgentThread: an announcer of the application', () => {
  it('speaks in place of the region, which stays empty; a failure is urgent', async () => {
    const said: [string, boolean][] = [];
    const announcer: AgentAnnouncer = { say: (words, urgent) => said.push([words, urgent]) };
    const playback = play(recording('error-mid-text'));
    const shown = await page(playback, [{ provide: KEANU_AGENT_ANNOUNCER, useValue: announcer }]);
    expect(await heard(playback, shown)).toEqual([]);
    expect(region(shown.root).textContent).toBe('');
    expect(said).toEqual([
      [WORDS['keanu.agentThread.announceStarted'], false],
      [WORDS['keanu.agentThread.announceFailed'], true],
    ]);
  });
});

@Component({
  imports: [KeanuAgentThread],
  template: `<keanu-agent-thread [layout]="layout()" [width]="width()" [density]="density()"><p id="inside">Composer</p></keanu-agent-thread>`,
})
class Options {
  readonly layout = signal<AgentThreadLayout>('fill');
  readonly width = signal<Width>('narrow');
  readonly density = signal<Density | undefined>(undefined);
}

@Component({ imports: [KeanuAgentThread], template: `<keanu-agent-thread><p id="inside">Composer</p></keanu-agent-thread>` })
class Plain {}

describe('KeanuAgentThread: the region and its options', () => {
  const idle = () => threadOf(conversation([]));

  it('is a named region that fills its place in a narrow column, with the density of its place, by default', async () => {
    const { root } = await render(Plain, idle());
    const thread = root.querySelector('.keanu-agent-thread')!;
    expect(thread.classList.contains('keanu-agent-thread')).toBe(true);
    expect([thread.getAttribute('role'), thread.getAttribute('aria-label')]).toEqual(['region', 'Conversation']);
    expect([thread.getAttribute('data-layout'), thread.getAttribute('data-width'), thread.getAttribute('data-keanu-density')]).toEqual(['fill', 'narrow', null]);
    expect(thread.querySelector('#inside')?.textContent).toBe('Composer');
  });

  it('shows the layout, the width and the density it is given', async () => {
    const shown = await render(Options, idle());
    const thread = shown.root.querySelector('.keanu-agent-thread')!;
    shown.fixture.componentInstance.layout.set('flow');
    shown.fixture.componentInstance.width.set('wide');
    shown.fixture.componentInstance.density.set('compact');
    await shown.settle();
    expect([thread.getAttribute('data-layout'), thread.getAttribute('data-width'), thread.getAttribute('data-keanu-density')]).toEqual(['flow', 'wide', 'compact']);
  });

  it('shows the status of the run for the styles of an application', async () => {
    const playback = play(recording('plain-text'));
    const shown = await page(playback);
    const thread = shown.root.querySelector('.keanu-agent-thread')!;
    const statuses = [thread.getAttribute('data-keanu-status')];
    playback.start();
    await shown.settle();
    statuses.push(thread.getAttribute('data-keanu-status'));
    await playback.finish(async () => {
      await shown.settle();
      if (statuses.at(-1) !== thread.getAttribute('data-keanu-status')) statuses.push(thread.getAttribute('data-keanu-status'));
    });
    expect(statuses).toEqual(['idle', 'submitted', 'streaming', 'idle']);
  });

  it('has a place for the decisions a run asks for, only while it asks', async () => {
    const playback = play(recording('interrupts-three-one-cancelled'));
    const shown = await page(playback);
    const places = () => [shown.root.querySelectorAll('.keanu-agent-thread-approvals').length, shown.root.querySelectorAll('.keanu-agent-thread-decisions').length];
    expect(places()).toEqual([0, 0]);
    playback.start();
    let asked = false;
    while (playback.controller.getSnapshot().run.status !== 'awaiting-input' && (await playback.step())) await shown.settle();
    await shown.settle();
    if (playback.controller.getSnapshot().run.status === 'awaiting-input') {
      asked = true;
      expect(places()).toEqual([1, 1]);
      expect(shown.root.querySelector('.keanu-agent-thread-decisions')?.textContent).toContain('3 decisions still to make');
      // The messages come first, then the decisions, then whatever else the thread holds.
      const order = [...shown.root.querySelector('.keanu-agent-thread')!.children].map((child) => child.className);
      expect(order.indexOf('keanu-agent-messages')).toBeLessThan(order.indexOf('keanu-agent-thread-approvals'));
    }
    await playback.finish(() => shown.settle());
    expect(asked).toBe(true);
    expect(places()).toEqual([0, 0]);
  });

  it('shows no bar for a single decision', async () => {
    const playback = play(recording('approval-single'));
    const shown = await page(playback);
    playback.start();
    while (playback.controller.getSnapshot().run.status !== 'awaiting-input' && (await playback.step())) await shown.settle();
    await shown.settle();
    expect(shown.root.querySelectorAll('.keanu-agent-thread-approvals').length).toBe(1);
    expect(shown.root.querySelectorAll('.keanu-agent-thread-decisions').length).toBe(0);
  });
});
