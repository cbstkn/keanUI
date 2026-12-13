/**
 * How the floating messages behave, without a page: their order, which of them a phone folds, how long each one
 * stays and the timers that send it away, and the words a live region is given so that the same words are said
 * again. The component that shows them keeps the page's part: the pointer, the focus, the live regions themselves.
 */
import { type Clock, systemClock } from './clock.ts';
import { type FeedbackIncident, type FeedbackOutcome, incidentTone } from './feedback.ts';

/** How long each message stays on screen, in milliseconds. */
export interface MessageTimes {
  readonly success: number;
  /** An outcome that can be undone: long enough to reach the button. */
  readonly undo: number;
  readonly warning: number;
  readonly error: number;
}

/** The defaults stay within the 5 to 10 seconds a reader needs. */
export const MESSAGE_TIMES: MessageTimes = { success: 6000, undo: 10_000, warning: 8000, error: 10_000 };

/** How many messages a phone shows open; the others wait behind a button that says how many. */
export const OPEN_ON_PHONE = 2;

/** Every message on screen, in its order: the question, the lost connection, the incidents, the outcome. */
export function messageOrder(parts: {
  readonly question: object | null;
  readonly offline: object | null;
  readonly incidents: readonly object[];
  readonly outcome: object | null;
}): object[] {
  const all: object[] = [];
  if (parts.question) all.push(parts.question);
  if (parts.offline) all.push(parts.offline);
  all.push(...parts.incidents);
  if (parts.outcome) all.push(parts.outcome);
  return all;
}

/** The messages a phone folds behind its button: those after the first two, until the reader opens them. */
export function foldedMessages<T>(all: readonly T[], phone: boolean, unfolded: boolean): T[] {
  return phone && !unfolded ? all.slice(OPEN_ON_PHONE) : [];
}

/** Whether an incident waits for its countdown instead of a time: a warning that says when to try again. */
export function waitsForCountdown(incident: FeedbackIncident): boolean {
  return !!incident.deadline && incidentTone(incident) === 'warning';
}

/** A message that leaves by itself, after its time. */
export interface TimedMessage {
  readonly key: object;
  readonly time: number;
  readonly leave: () => void;
}

/**
 * The messages that leave by themselves, each with its time: the lost connection, the incidents (but a warning with
 * a countdown, which leaves when that ends) and the outcome. A folded message has not been seen: its time starts
 * when it shows.
 */
export function timedMessages(
  parts: {
    readonly offline: object | null;
    readonly incidents: readonly FeedbackIncident[];
    readonly outcome: FeedbackOutcome | null;
    readonly folded: readonly object[];
  },
  times: MessageTimes,
  leave: { readonly offline: () => void; readonly incident: (item: FeedbackIncident) => void; readonly outcome: (item: FeedbackOutcome) => void },
): TimedMessage[] {
  const { offline, incidents, outcome, folded } = parts;
  const all: TimedMessage[] = [];
  if (offline && !folded.includes(offline)) all.push({ key: offline, time: times.warning, leave: leave.offline });
  for (const item of incidents) {
    if (waitsForCountdown(item) || folded.includes(item)) continue;
    all.push({ key: item, time: times[incidentTone(item)], leave: () => leave.incident(item) });
  }
  if (outcome && !folded.includes(outcome))
    all.push({ key: outcome, time: outcome.undo ? times.undo : times.success, leave: () => leave.outcome(outcome) });
  return all;
}

/**
 * The timers of the messages on screen. Each message keeps the moment its time started while it stays; while the
 * time is stopped (the pointer or the focus on a message, the application pausing) no timer runs, and whoever
 * stopped on a message finds the whole time of each one again afterwards.
 */
export interface MessageTimers {
  /** The messages on screen now, and whether their time is stopped; sets the timers again. */
  update(timed: readonly TimedMessage[], stopped: boolean): void;
  /** Cancels every timer, as the component that shows the messages goes. */
  dispose(): void;
}

export function messageTimers(clock: Clock = systemClock): MessageTimers {
  const since = new Map<object, number>();
  let cancels: (() => void)[] = [];
  const cancel = (): void => {
    for (const stop of cancels) stop();
    cancels = [];
  };
  return {
    update(timed, stopped) {
      cancel();
      if (stopped) {
        since.clear();
        return;
      }
      const now = clock.now();
      for (const key of since.keys()) if (!timed.some((item) => item.key === key)) since.delete(key);
      cancels = timed.map((item) => {
        const start = since.get(item.key) ?? now;
        since.set(item.key, start);
        return clock.setTimeout(item.leave, start + item.time - now);
      });
    },
    dispose: cancel,
  };
}

/**
 * The next words of a live region: the words joined, and the same words again with an invisible mark (a zero-width
 * space, U+200B), so a screen reader says them again. `null` when there is nothing to say, and the region keeps what it has.
 */
export function nextWords(previous: string, words: readonly string[]): string | null {
  if (!words.length) return null;
  const text = words.join(' ');
  return previous === text ? text + '\u200b' : text;
}
