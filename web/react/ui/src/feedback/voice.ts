/**
 * The live regions of `Messages`, lent to the notices of a page (`KeanuVoice`). A live region inserted with its text
 * already in it is often not said at all; the regions of the messages are in the page from the start, so what they
 * are given is said. A notice that appears in a page asks them to say it; where no `Messages` is placed it is a live
 * region of its own. One per tree, held by the provider.
 */
import { createStore, type Store } from '@keanui/ui-core';

/** Words to say, and whether they interrupt (an error) or wait their turn. */
export interface Spoken {
  readonly text: string;
  readonly urgent: boolean;
}

export interface Voice {
  /** How many `Messages` are placed, each with its regions. */
  readonly speakers: Store<number>;
  /** What waits to be said; the messages take it once nothing hides the page. */
  readonly waiting: Store<readonly Spoken[]>;
  say(text: string, urgent: boolean): void;
  /** Takes what waits, for the regions to say it. */
  take(): readonly Spoken[];
  /** A `Messages` is placed; returns the way to take it away. */
  place(): () => void;
}

export function createVoice(): Voice {
  const speakers = createStore(0);
  const waiting = createStore<readonly Spoken[]>([]);
  return {
    speakers,
    waiting,
    say(text, urgent) {
      if (text) waiting.set((all) => [...all, { text, urgent }]);
    },
    take() {
      const all = waiting.get();
      if (all.length) waiting.set([]);
      return all;
    },
    place() {
      speakers.set((count) => count + 1);
      return () => speakers.set((count) => count - 1);
    },
  };
}
