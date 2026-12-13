/**
 * The time the stores read and the timers they set, injected so that a test moves time by hand and never waits.
 * `systemClock` is the real one.
 */
export interface Clock {
  /** Milliseconds since the epoch. */
  now(): number;
  /** Calls `work` once after `ms` milliseconds; returns the way to cancel it. */
  setTimeout(work: () => void, ms: number): () => void;
}

/** The timers every host has (a browser, Node, a worker), named here since the package compiles without a host's types. */
const host = globalThis as unknown as {
  setTimeout(work: () => void, ms: number): unknown;
  clearTimeout(id: unknown): void;
};

export const systemClock: Clock = {
  now: () => Date.now(),
  setTimeout(work, ms) {
    const id = host.setTimeout(work, ms);
    return () => host.clearTimeout(id);
  },
};

/** A clock a test moves by hand: `advance(ms)` runs every timer that falls due, in order of its time. */
export interface ManualClock extends Clock {
  advance(ms: number): void;
  /** The timers still waiting. */
  pending(): number;
}

export function manualClock(start = 0): ManualClock {
  let time = start;
  let next = 0;
  const timers = new Map<number, { at: number; work: () => void }>();
  return {
    now: () => time,
    setTimeout(work, ms) {
      const id = next++;
      timers.set(id, { at: time + Math.max(0, ms), work });
      return () => timers.delete(id);
    },
    advance(ms) {
      const end = time + ms;
      for (;;) {
        // The earliest timer due by the end; equal times in the order they were set.
        let due: [number, { at: number; work: () => void }] | undefined;
        for (const entry of timers) if (entry[1].at <= end && (!due || entry[1].at < due[1].at)) due = entry;
        if (!due) break;
        timers.delete(due[0]);
        time = due[1].at;
        due[1].work();
      }
      time = end;
    },
    pending: () => timers.size,
  };
}
