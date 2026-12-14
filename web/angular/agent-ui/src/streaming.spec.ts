// The rules of an answer that arrives, at the level of the page: every recorded stream of the contract is played
// through the real controller, one frame at a time, and after each frame the page must have kept the focus where it
// was, made no element that holds the arriving text a live region, and thrown nothing.
import { By } from '@angular/platform-browser';
import { emptyThread, foldRecording, visiblePath } from '@keanui/agent-core';
import { MAX_ANNOUNCEMENTS_PER_RUN } from '@keanui/agent-core/view';

import { KeanuAgentMarkdownBlock } from './markdown/block';

import { play, recording, RECORDINGS } from './testing/recordings';
import { liveRegions, page, prose } from './testing/render';

describe('the recorded streams of the contract', () => {
  it('are the twenty-one of the index', () => {
    expect(RECORDINGS.length).toBe(21);
  });

  for (const name of RECORDINGS) {
    it(`${name}: renders at every frame; nothing that arrives takes the focus or speaks for itself`, async () => {
      const playback = play(recording(name));
      const shown = await page(playback);
      const elsewhere = shown.root.querySelector<HTMLButtonElement>('#elsewhere')!;
      const status = shown.root.querySelector('.keanu-agent-thread-status')!;
      const messages = shown.root.querySelector('.keanu-agent-messages')!;
      elsewhere.focus();
      expect(document.activeElement).toBe(elsewhere);
      expect(status.textContent).toBe('');

      let said = 0;
      let runs = 0;
      let last = '';
      const look = async (): Promise<void> => {
        await shown.settle();
        expect(document.activeElement).toBe(elsewhere);
        // The only live region of the page is the status region, and it holds none of the text that arrives.
        expect(liveRegions(messages)).toEqual([]);
        for (const markdown of shown.root.querySelectorAll('keanu-agent-markdown')) expect(liveRegions(markdown)).toEqual([]);
        // A card's expiry is a timer whose changes are not announced (aria-live off): it says its end once, there.
        expect([...shown.root.querySelectorAll('[aria-live]:not([aria-live="off"]), [role="status"], [role="alert"], [role="log"]')].filter((region) => !region.closest('.keanu-agent-actions'))).toEqual([status]);
        const now = status.textContent ?? '';
        if (now !== last) {
          said++;
          if (now === 'The assistant is working on an answer.') runs++;
        }
        last = now;
        expect(shown.root.querySelectorAll('[role="article"]').length).toBe(visiblePath(playback.controller.getSnapshot()).length);
      };
      playback.start();
      await look();
      const frames = await playback.finish(look);
      expect(frames).toBeGreaterThan(0);
      expect(runs).toBeGreaterThanOrEqual(1);
      expect(said).toBeLessThanOrEqual(runs * MAX_ANNOUNCEMENTS_PER_RUN);

      // What is on the page at the end is what the recording folds to: every word of every text of an answer.
      const golden = foldRecording(emptyThread('t1'), recording(name));
      for (const message of visiblePath(golden)) {
        if (message.role !== 'assistant') continue;
        for (const part of message.parts) {
          if (part.type !== 'text') continue;
          const words = part.text.match(/[A-Za-z]{4,}/g) ?? [];
          for (const word of words) expect(messages.textContent, `${name}: ${word}`).toContain(word);
        }
      }
    });
  }

  it('markdown-split: no marker of the markdown shows at any frame, and the pieces come together', async () => {
    const playback = play(recording('markdown-split'));
    const shown = await page(playback);
    const seen: string[] = [];
    playback.start();
    await playback.finish(async () => {
      await shown.settle();
      const markdown = shown.root.querySelector('keanu-agent-markdown');
      if (!markdown) return;
      seen.push(markdown.textContent ?? '');
      expect(prose(markdown), JSON.stringify(markdown.textContent)).not.toMatch(/[*`|#~]/);
    });
    expect(seen.length).toBeGreaterThanOrEqual(5);
    const markdown = shown.root.querySelector('keanu-agent-markdown')!;
    // '## Terms' opens the answer: one level below the message's heading (h3), never two.
    expect(markdown.querySelector('h4')?.textContent).toBe('Terms');
    expect([...markdown.querySelectorAll('th, td')].map((cell) => cell.textContent?.trim())).toEqual(['Item', 'Value', 'Notice', '30 days']);
    expect(markdown.querySelector('pre.keanu-agent-markdown-code code')?.textContent).toBe('const days = 30;');
    expect(markdown.querySelector('.keanu-agent-markdown-lang')?.textContent).toBe('ts');
    expect(markdown.querySelector('strong')?.textContent).toBe('bold');
    expect(markdown.getAttribute('data-keanu-streaming')).toBeNull();
  });

  it('markdown-split: a block that has closed is not touched again by the frames that follow', async () => {
    const playback = play(recording('markdown-split'));
    const shown = await page(playback);
    const watched = new Set<Element>();
    /** The tree each closed block was handed when it closed. */
    const handed = new Map<Element, unknown>();
    const tree = (block: Element): unknown =>
      (shown.fixture.debugElement.queryAll(By.directive(KeanuAgentMarkdownBlock)).find((found) => found.nativeElement === block)?.componentInstance as KeanuAgentMarkdownBlock).nodes();
    const changes: MutationRecord[] = [];
    const observer = new MutationObserver((records) => changes.push(...records));
    playback.start();
    await playback.finish(async () => {
      await shown.settle();
      const blocks = [...shown.root.querySelectorAll('.keanu-agent-markdown-block')];
      // Every block but the last has closed: from now on nothing inside it may change.
      for (const block of blocks.slice(0, -1)) {
        // The same tree, the same object, at every frame after it closed: its component is not checked again.
        if (watched.has(block)) expect(tree(block)).toBe(handed.get(block));
        if (watched.has(block)) continue;
        watched.add(block);
        handed.set(block, tree(block));
        observer.observe(block, { subtree: true, childList: true, characterData: true, attributes: true });
      }
    });
    changes.push(...observer.takeRecords());
    observer.disconnect();
    expect(watched.size).toBeGreaterThanOrEqual(2);
    expect(changes).toEqual([]);
    for (const block of watched) expect(block.isConnected).toBe(true);
  });
});
