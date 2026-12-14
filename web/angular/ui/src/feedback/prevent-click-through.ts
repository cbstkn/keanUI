import { Directive } from '@angular/core';

/** Keeps rapid pointer repeats on a dismissed overlay from activating the page below it. */
@Directive({
  selector: 'button[kPreventClickThrough], button[keanuPreventClickThrough]',
  host: { '(click)': 'protectDismissal($event)' },
})
export class KeanuPreventClickThrough {
  protected protectDismissal(first: MouseEvent): void {
    if (!first.detail) return;
    // Reduced motion can remove the overlay between two clicks in the same gesture.
    const doc = (first.currentTarget as HTMLElement).ownerDocument;
    const pointer = (first as PointerEvent).pointerType;
    const coarse =
      pointer === 'touch' ||
      pointer === 'pen' ||
      (!pointer && doc.defaultView?.matchMedia?.('(pointer: coarse)').matches);
    const radius = coarse ? 16 : 4;
    const guard = new AbortController();
    const ignoreRepeat = (next: MouseEvent) => {
      if (next.type === 'click' && !next.detail) return; // Keyboard or programmatic activation.
      const nextPointer = (next as PointerEvent).pointerType;
      if (
        next.button !== 0 ||
        (pointer && nextPointer && nextPointer !== pointer) ||
        Math.hypot(next.clientX - first.clientX, next.clientY - first.clientY) > radius
      ) {
        // A deliberate action elsewhere ends the sequence, even within the repeat window.
        guard.abort();
        return;
      }
      next.preventDefault();
      next.stopImmediatePropagation();
    };
    const options = { capture: true, signal: guard.signal };
    doc.addEventListener('pointerdown', ignoreRepeat, options);
    doc.addEventListener('mousedown', ignoreRepeat, options);
    doc.addEventListener('click', ignoreRepeat, options);
    setTimeout(() => guard.abort(), 400);
  }
}
