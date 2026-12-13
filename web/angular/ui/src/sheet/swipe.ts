import type { DialogRef } from '@angular/cdk/dialog';
import { type DragMove, releaseSpeed, swipeOutcome } from '@keanui/ui-core';

/** Where a drag may start: the handle, the header and the title; never a control, nor the content, which scrolls. */
const GRIP = '.keanu-sheet-handle, .keanu-dialog-header, .keanu-dialog-title';
const CONTROL = 'a[href], button, input, select, textarea, summary, label, [tabindex]:not(.cdk-dialog-container), [contenteditable]';

interface Drag {
  readonly pointer: number;
  readonly from: number;
  readonly moves: DragMove[];
}

/**
 * Lets a bottom sheet be swiped down to close: a handle at its top (a pill, hidden from assistive technology, that
 * the finger can take), which with the header and the title follows a pointer down. Let go past a third of the
 * sheet's height, or flicked, it closes with no result, as Escape does (with its exit animation, or at once with
 * reduced motion); let go short of it, it goes back where it rests (at once with reduced motion: the styles' transition
 * reads the duration tokens). The keyboard, Escape and the backdrop close it as before.
 */
export function swipeToClose<R, C>(ref: DialogRef<R, C>): void {
  const pane = ref.overlayRef.overlayElement;
  const container = pane.querySelector<HTMLElement>('.cdk-dialog-container');
  if (!container) return;
  const handle = container.ownerDocument.createElement('div');
  handle.className = 'keanu-sheet-handle';
  handle.setAttribute('aria-hidden', 'true');
  container.prepend(handle);

  let drag: Drag | null = null;
  const distance = (y: number): number => Math.max(0, y - (drag?.from ?? y));
  const end = (): void => {
    drag = null;
    pane.classList.remove('keanu-sheet-dragging');
    container.style.transform = '';
  };

  container.addEventListener('pointerdown', (event) => {
    const target = event.target as Element;
    if (drag || !event.isPrimary || event.button !== 0 || pane.classList.contains('keanu-sheet-closing')) return;
    if (!target.closest(GRIP) || target.closest(CONTROL)) return;
    drag = { pointer: event.pointerId, from: event.clientY, moves: [{ at: event.timeStamp, y: event.clientY }] };
    container.setPointerCapture?.(event.pointerId);
    pane.classList.add('keanu-sheet-dragging');
  });
  container.addEventListener('pointermove', (event) => {
    if (drag?.pointer !== event.pointerId) return;
    drag.moves.push({ at: event.timeStamp, y: event.clientY });
    container.style.transform = `translateY(${distance(event.clientY)}px)`;
  });
  container.addEventListener('pointerup', (event) => {
    if (drag?.pointer !== event.pointerId) return;
    const moved = distance(event.clientY);
    // Past a third of its height, or flicked (the speed of the last moves): `@keanui/ui-core` decides.
    const velocity = releaseSpeed(drag.moves, { at: event.timeStamp, y: event.clientY });
    const height = container.getBoundingClientRect().height;
    if (swipeOutcome({ distance: moved, velocity, height }) === 'return') {
      end();
      return;
    }
    // It leaves from where the finger let it go: the exit keyframes start from the transform it has.
    drag = null;
    pane.classList.remove('keanu-sheet-dragging');
    ref.close(undefined, { focusOrigin: event.pointerType === 'mouse' ? 'mouse' : 'touch' });
    // Still open and not leaving (a `closePredicate` said no): back where it rests.
    if (ref.containerInstance && !pane.classList.contains('keanu-sheet-closing')) end();
  });
  container.addEventListener('pointercancel', (event) => {
    if (drag?.pointer === event.pointerId) end();
  });
}
