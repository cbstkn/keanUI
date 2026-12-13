/**
 * The exit of a dialog or a sheet (`motion.ts` of `@keanui/ui`): on a close request its pane takes `keanu-sheet-closing`,
 * whose keyframes the styles give, and the backdrop fades with it; it closes when the animation ends, with the result
 * of the first request. It closes at once with reduced motion, when nothing animates, and when the pane is gone.
 */

/** Whether the reader asked for reduced motion; without `matchMedia` (a test's jsdom) they did not. */
export function reducedMotion(): boolean {
  return typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches;
}

/** The longest an exit may hold a dialog open, should its animation never say it ended: above the medium duration. */
export const LONGEST_EXIT = 600;

/**
 * Plays the exit of the pane, then calls `done` once. Returns `false` when there is nothing to play (reduced motion, no
 * animation, a pane that is gone), and the caller closes at once.
 */
export function playExit(pane: HTMLElement | null, container: HTMLElement | null, done: () => void): boolean {
  if (reducedMotion() || !pane?.isConnected || !container) return false;
  pane.classList.add('keanu-sheet-closing');
  // Reading the animations applies the class: the exit keyframes are among them from now.
  const animations = container.getAnimations?.() ?? [];
  if (animations.length === 0) return false;
  let finished = false;
  const finish = (): void => {
    if (finished) return;
    finished = true;
    clearTimeout(timer);
    done();
  };
  const timer = setTimeout(finish, LONGEST_EXIT);
  // A cancelled animation (the pane removed meanwhile) rejects: the dialog closes all the same.
  Promise.all(animations.map((animation) => animation.finished)).then(finish, finish);
  return true;
}
