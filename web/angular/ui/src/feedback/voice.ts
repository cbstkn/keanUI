import { Injectable, signal } from '@angular/core';

/** Words to say, and whether they interrupt (an error) or wait their turn. */
export interface Spoken {
  readonly text: string;
  readonly urgent: boolean;
}

/**
 * The live regions of `keanu-messages`, lent to the notices of a page. A live region
 * inserted with its text already in it is often not said at all; the regions of the
 * messages are in the page from the start, so what they are given is said. A notice
 * that appears in a page asks them to say it; where no `keanu-messages` is placed, it
 * is a live region of its own, as before.
 */
@Injectable({ providedIn: 'root' })
export class KeanuVoice {
  /** How many `keanu-messages` are placed, each with its regions. */
  readonly speakers = signal(0);
  /** What waits to be said; the messages take it once nothing hides the page. */
  readonly waiting = signal<readonly Spoken[]>([]);

  say(text: string, urgent: boolean): void {
    if (text) this.waiting.update((all) => [...all, { text, urgent }]);
  }

  /** Takes what waits, for the regions to say it. */
  take(): readonly Spoken[] {
    const all = this.waiting();
    if (all.length) this.waiting.set([]);
    return all;
  }
}
