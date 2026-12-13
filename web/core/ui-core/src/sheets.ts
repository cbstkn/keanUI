/**
 * The decisions behind dialogs and sheets that do not depend on a framework: how a sheet is presented on a screen
 * of a given width, how wide each kind is, and when a swipe down closes a bottom sheet.
 */
import type { Width } from './variants.ts';

/** Below this width, in CSS pixels, a screen is a phone: the breakpoint of the mobile-first styles. */
export const PHONE_BELOW = 600;
/** The media query of a phone (the CDK's `Breakpoints.XSmall`). */
export const PHONE_QUERY = '(max-width: 599.98px)';

/** How a sheet asked for as a dialog or a side sheet is presented: as asked from 600 px up, and at the bottom on a phone. */
export function sheetPresentation(kind: 'dialog' | 'side', viewport: { readonly width: number }): 'dialog' | 'side' | 'bottom' {
  return viewport.width < PHONE_BELOW ? 'bottom' : kind;
}

/** The widths of a centred dialog and of a side sheet, from 600 px up. */
export const DIALOG_WIDTHS: Readonly<Record<Width, string>> = { narrow: '400px', regular: '520px', wide: '720px' };
export const SIDE_SHEET_WIDTHS: Readonly<Record<Width, string>> = { narrow: '360px', regular: '480px', wide: '720px' };

/** A width of the set in pixels, a CSS length as it is, or nothing. */
export function sheetWidth(width: string | undefined, widths: Readonly<Record<Width, string>>): string | undefined {
  return width !== undefined && Object.hasOwn(widths, width) ? widths[width as Width] : width;
}

/** A drag closes the sheet past a third of its height, and never needs more than this many pixels less. */
const SHARE = 1 / 3;
const LEAST = 48;
/** A flick closes it too: this fast, in pixels per millisecond, over at least this distance. */
const FLICK_SPEED = 0.5;
const FLICK_DISTANCE = 16;
/** The speed is read over the last moves of the finger, within this many milliseconds of letting go. */
export const SPEED_WINDOW = 100;

/** One position of the finger during a drag. */
export interface DragMove {
  /** When, in milliseconds (an event's time stamp). */
  readonly at: number;
  readonly y: number;
}

/**
 * The speed of the finger as it lets go, in pixels per millisecond: from the first move within `SPEED_WINDOW` (or
 * the last one before it) to where it let go.
 */
export function releaseSpeed(moves: readonly DragMove[], release: DragMove): number {
  const recent = moves.filter((move) => move.at >= release.at - SPEED_WINDOW);
  const start = recent[0] ?? moves.at(-1) ?? release;
  return (release.y - start.y) / Math.max(1, release.at - start.at);
}

/**
 * What a bottom sheet does when the finger lets go: it closes past a third of its height (48 px at least) or when
 * flicked, and otherwise goes back where it rests.
 */
export function swipeOutcome(drag: { readonly distance: number; readonly velocity: number; readonly height: number }): 'close' | 'return' {
  const { distance, velocity, height } = drag;
  const closes = distance >= Math.max(LEAST, height * SHARE) || (distance >= FLICK_DISTANCE && velocity >= FLICK_SPEED);
  return closes ? 'close' : 'return';
}
