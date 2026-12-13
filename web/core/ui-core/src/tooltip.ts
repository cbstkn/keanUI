/**
 * What the tooltips of a page share, without the page: which of them show (one at a time), whether the next one may
 * show at once, and whether the reader's last act moved the focus. An adapter feeds it the keys and presses of the
 * document and asks it before it shows a tooltip.
 */
import { type Clock, systemClock } from './clock.ts';

export const TOOLTIP_TIMES = {
  /** How long a tooltip stays after the pointer leaves its control: time to move the pointer onto it. */
  linger: 120,
  /** How long a mouse pointer rests on a control before its tooltip shows: one passing over it shows nothing. */
  delay: 300,
  /** How long after a tooltip has gone the next one still shows at once: the pointer moving along a row of controls. */
  warm: 300,
} as const;

/** The keys that move the focus. After any other (Escape, Enter) a focus is one a script gives back, as a closing menu or dialog does. */
const MOVES: ReadonlySet<string> = new Set(['Tab', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Home', 'End', 'PageUp', 'PageDown']);

export interface TooltipGroup {
  /** A key was pressed in the document. */
  key(key: string): void;
  /** A pointer, a mouse button or a finger was pressed in the document. */
  press(): void;
  /** Whether the last key pressed moved the focus, and no pointer was pressed since. */
  focusMoved(): boolean;
  /** Whether a tooltip shows, or went a moment ago: the next one needs no wait. */
  warm(): boolean;
  /** A tooltip shows: the others are sent away (`release`), so one shows at a time. */
  shows(release: () => void): void;
  /** A tooltip has gone. */
  gone(release: () => void): void;
}

export function tooltipGroup(options: { readonly warmMs?: number; readonly clock?: Clock } = {}): TooltipGroup {
  const { warmMs = TOOLTIP_TIMES.warm, clock = systemClock } = options;
  const open = new Set<() => void>();
  let goneAt = -Infinity;
  let moving = false;
  return {
    key: (key) => void (moving = MOVES.has(key)),
    press: () => void (moving = false),
    focusMoved: () => moving,
    warm: () => open.size > 0 || clock.now() - goneAt < warmMs,
    shows(release) {
      for (const other of [...open]) if (other !== release) other();
      open.add(release);
    },
    gone(release) {
      if (open.delete(release) && open.size === 0) goneAt = clock.now();
    },
  };
}
