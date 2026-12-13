'use client';
/**
 * Keeps the rapid repeats of a pointer on a control that dismisses an overlay from activating the page below it
 * (`button[keanuPreventClickThrough]`): for 400 ms after a pointer click, a press near the same spot (16 px for a
 * finger or a pen, 4 px for a mouse) is swallowed; any other press ends the guard.
 */
import { useRender } from '@base-ui/react/use-render';
import type { ButtonHTMLAttributes, MouseEvent as ReactMouseEvent, ReactElement } from 'react';

import type { RenderProp } from '../host.ts';

/** Guards the page below for a moment after `first`, a click on a control that dismisses an overlay. */
export function preventClickThrough(first: MouseEvent): void {
  if (!first.detail) return;
  // Reduced motion can remove the overlay between two clicks in the same gesture.
  const doc = (first.currentTarget as HTMLElement | null)?.ownerDocument ?? document;
  const pointer = (first as PointerEvent).pointerType;
  const coarse = pointer === 'touch' || pointer === 'pen' || (!pointer && doc.defaultView?.matchMedia?.('(pointer: coarse)').matches);
  const radius = coarse ? 16 : 4;
  const guard = new AbortController();
  const ignoreRepeat = (next: MouseEvent): void => {
    if (next.type === 'click' && !next.detail) return; // Keyboard or programmatic activation.
    const nextPointer = (next as PointerEvent).pointerType;
    if (next.button !== 0 || (pointer && nextPointer && nextPointer !== pointer) || Math.hypot(next.clientX - first.clientX, next.clientY - first.clientY) > radius) {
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

export interface PreventClickThroughProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  readonly render?: RenderProp | undefined;
}

/** A button that dismisses an overlay without the page below it taking the repeats of the same press. */
export function PreventClickThrough({ render, onClick, ...props }: PreventClickThroughProps): ReactElement {
  const click = (event: ReactMouseEvent<HTMLButtonElement>): void => {
    preventClickThrough(event.nativeEvent);
    onClick?.(event);
  };
  return useRender({ defaultTagName: 'button', render, props: { type: 'button', ...props, onClick: click } });
}
