/**
 * A bottom sheet swiped down to close (`swipe.ts` of `@keanui/ui`): its handle, header and title follow a pointer down;
 * let go past a third of its height, or flicked, it closes with no result, as Escape does; short of it, it goes back
 * where it rests. `releaseSpeed` and `swipeOutcome` of `@keanui/ui-core` decide.
 */
import { type DragMove, releaseSpeed, swipeOutcome } from '@keanui/ui-core';

/** Where a drag may start: the handle, the header and the title; never a control, nor the content, which scrolls. */
const GRIP = '.keanu-sheet-handle, .keanu-dialog-header, .keanu-dialog-title';
const CONTROL = 'a[href], button, input, select, textarea, summary, label, [tabindex]:not(.keanu-sheet-container), [contenteditable]';

interface Drag {
  readonly pointer: number;
  readonly from: number;
  readonly moves: DragMove[];
}

/**
 * Follows a pointer on the container of a bottom sheet; `close` asks the sheet to close (with its exit) and says
 * whether it leaves. Returns the way to stop listening.
 */
export function swipeToClose(pane: HTMLElement, container: HTMLElement, close: () => void): () => void {
  let drag: Drag | null = null;
  const distance = (y: number): number => Math.max(0, y - (drag?.from ?? y));
  const end = (): void => {
    drag = null;
    pane.classList.remove('keanu-sheet-dragging');
    container.style.transform = '';
  };
  const down = (event: PointerEvent): void => {
    const target = event.target as Element;
    if (drag || !event.isPrimary || event.button !== 0 || pane.classList.contains('keanu-sheet-closing')) return;
    if (!target.closest(GRIP) || target.closest(CONTROL)) return;
    drag = { pointer: event.pointerId, from: event.clientY, moves: [{ at: event.timeStamp, y: event.clientY }] };
    container.setPointerCapture?.(event.pointerId);
    pane.classList.add('keanu-sheet-dragging');
  };
  const move = (event: PointerEvent): void => {
    if (drag?.pointer !== event.pointerId) return;
    drag.moves.push({ at: event.timeStamp, y: event.clientY });
    container.style.transform = `translateY(${distance(event.clientY)}px)`;
  };
  const up = (event: PointerEvent): void => {
    if (drag?.pointer !== event.pointerId) return;
    const moved = distance(event.clientY);
    // Past a third of its height, or flicked (the speed of the last moves).
    const velocity = releaseSpeed(drag.moves, { at: event.timeStamp, y: event.clientY });
    const height = container.getBoundingClientRect().height;
    if (swipeOutcome({ distance: moved, velocity, height }) === 'return') {
      end();
      return;
    }
    // It leaves from where the finger let it go: the exit keyframes start from the transform it has.
    drag = null;
    pane.classList.remove('keanu-sheet-dragging');
    close();
    // Still open and not leaving (closed at once, or refused): back where it rests.
    if (pane.isConnected && !pane.classList.contains('keanu-sheet-closing')) end();
  };
  const cancel = (event: PointerEvent): void => {
    if (drag?.pointer === event.pointerId) end();
  };
  container.addEventListener('pointerdown', down);
  container.addEventListener('pointermove', move);
  container.addEventListener('pointerup', up);
  container.addEventListener('pointercancel', cancel);
  return () => {
    container.removeEventListener('pointerdown', down);
    container.removeEventListener('pointermove', move);
    container.removeEventListener('pointerup', up);
    container.removeEventListener('pointercancel', cancel);
  };
}
