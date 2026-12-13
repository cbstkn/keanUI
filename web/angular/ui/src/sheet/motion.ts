import type { DialogCloseOptions, DialogRef } from '@angular/cdk/dialog';

/** Whether the reader asked for reduced motion; without `matchMedia` (a test's jsdom) they did not. */
export function reducedMotion(): boolean {
  return typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches;
}

/** The longest an exit may hold a dialog open, should its animation never say it ended: above the medium duration. */
const LONGEST_EXIT = 600;

/**
 * Makes a dialog leave with its exit animation: on `close()` (an action, Escape, the backdrop, a swipe) its pane
 * takes the class `keanu-sheet-closing`, whose keyframes the styles give, and the backdrop fades with it; the CDK
 * closes it when the animation ends, with the result and the focus return of the first request. Meanwhile the pane
 * takes no pointer and every other request is ignored. It closes at once with reduced motion, when nothing animates
 * (no styles, a browser without animations), when the overlay is already gone, and when a `closePredicate` refuses.
 */
export function exitWithAnimation<R, C>(ref: DialogRef<R, C>): void {
  const close = ref.close.bind(ref);
  let leaving = false;
  ref.close = (result?: R, options?: DialogCloseOptions) => {
    if (leaving) return;
    // The CDK types the predicate for any dialog; this one's result and component are known.
    const closePredicate = ref.config.closePredicate as
      | ((result: R | undefined, config: unknown, component: C | null) => boolean)
      | undefined;
    const overlay = ref.overlayRef;
    const container = overlay.overlayElement.querySelector<HTMLElement>('.cdk-dialog-container');
    if (
      reducedMotion() ||
      !container ||
      !overlay.hasAttached() ||
      // Closed already: the CDK lets go of its container.
      !ref.containerInstance ||
      (closePredicate && !closePredicate(result, ref.config, ref.componentInstance))
    ) {
      close(result, options);
      return;
    }
    overlay.addPanelClass('keanu-sheet-closing');
    // Reading the animations applies the class: the exit keyframes are among them from now.
    const animations = container.getAnimations?.() ?? [];
    if (animations.length === 0) {
      close(result, options);
      return;
    }
    leaving = true;
    overlay.backdropElement?.classList.add('keanu-backdrop-closing');
    const done = (): void => {
      clearTimeout(timer);
      close(result, options);
    };
    const timer = setTimeout(done, LONGEST_EXIT);
    // A cancelled animation (the pane removed meanwhile) rejects: the dialog closes all the same.
    Promise.all(animations.map((animation) => animation.finished)).then(done, done);
  };
}
