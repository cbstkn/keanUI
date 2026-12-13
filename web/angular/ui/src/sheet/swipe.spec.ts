import { ApplicationRef, Component } from '@angular/core';
import { TestBed } from '@angular/core/testing';

import { KeanuDialogActions, KeanuDialogClose, KeanuDialogContent, KeanuDialogHeader, KeanuDialogTitle } from './dialog-parts';
import { KeanuSheets } from './sheets';
import { clearOverlays } from '../testing/overlays';

@Component({
  imports: [KeanuDialogHeader, KeanuDialogTitle, KeanuDialogContent, KeanuDialogActions, KeanuDialogClose],
  template: `
    <header keanuDialogHeader><h2 keanuDialogTitle>New place</h2></header>
    <div keanuDialogContent><input aria-label="Name" /></div>
    <div keanuDialogActions><button type="button" [keanuDialogClose]="'created'">Create</button></div>
  `,
})
class PlaceSheet {}

/** The window's media: a phone or not, and reduced motion or not; jsdom has no matchMedia of its own. */
function media({ phone = true, reduced = false }: { phone?: boolean; reduced?: boolean } = {}): void {
  vi.stubGlobal('matchMedia', (query: string) => ({
    matches: (phone && query === '(max-width: 599.98px)') || (reduced && query === '(prefers-reduced-motion: reduce)'),
    media: query,
    addEventListener: () => undefined,
    removeEventListener: () => undefined,
    addListener: () => undefined,
    removeListener: () => undefined,
  }));
}

afterEach(clearOverlays);

/** A bottom sheet 300 px tall (jsdom lays nothing out), and a finger that drags it. */
async function open() {
  const ref = TestBed.inject(KeanuSheets).openSideSheet<string, null, PlaceSheet>(PlaceSheet, null);
  const result = vi.fn();
  ref.closed.subscribe(result);
  await TestBed.inject(ApplicationRef).whenStable();
  const pane = ref.overlayRef.overlayElement;
  const container = pane.querySelector<HTMLElement>('cdk-dialog-container')!;
  container.getBoundingClientRect = () => new DOMRect(0, 500, 390, 300);
  const handle = container.querySelector<HTMLElement>('.keanu-sheet-handle');
  const finger = (type: string, target: Element, y: number, time?: number) => {
    const event = new PointerEvent(type, { bubbles: true, cancelable: true, pointerId: 7, isPrimary: true, button: 0, pointerType: 'touch', clientY: y });
    if (time !== undefined) Object.defineProperty(event, 'timeStamp', { value: time });
    return target.dispatchEvent(event);
  };
  /** Give a flick a fixed timeline so time spent scheduling test workers cannot turn it into a slow drag. */
  const drag = (target: Element, to: number, rest = 0, from = 510) => {
    finger('pointerdown', target, from, 0);
    finger('pointermove', target, (from + to) / 2, 8);
    finger('pointermove', target, to, 16);
    finger('pointerup', target, to, 24 + rest);
  };
  return { ref, pane, container, handle: handle!, result, finger, drag };
}

describe('KeanuSheets: a bottom sheet swiped down', () => {
  it('has a handle at its top, hidden from assistive technology', async () => {
    media();
    const { container, handle } = await open();
    expect(handle).not.toBeNull();
    expect(container.firstElementChild).toBe(handle);
    expect(handle.getAttribute('aria-hidden')).toBe('true');
  });

  it('follows a finger down from the handle, and goes back when let go short of the threshold', async () => {
    media();
    const { ref, pane, container, handle, result, finger } = await open();

    finger('pointerdown', handle, 510);
    finger('pointermove', handle, 550);
    expect(container.style.transform).toBe('translateY(40px)');
    expect(pane.classList).toContain('keanu-sheet-dragging');
    // Never up past where it rests.
    finger('pointermove', handle, 450);
    expect(container.style.transform).toBe('translateY(0px)');
    finger('pointermove', handle, 560);
    await new Promise((resolve) => setTimeout(resolve, 150));
    finger('pointerup', handle, 560);

    expect(container.style.transform).toBe('');
    expect(pane.classList).not.toContain('keanu-sheet-dragging');
    expect(result).not.toHaveBeenCalled();
    expect(document.getElementById(ref.id)).not.toBeNull();
  });

  it('closes with nothing when let go past a third of its height', async () => {
    media();
    const { ref, handle, result, drag } = await open();
    drag(handle, 620, 150);
    expect(result).toHaveBeenCalledExactlyOnceWith(undefined);
    expect(document.getElementById(ref.id)).toBeNull();
  });

  it('closes on a quick flick, even a short one', async () => {
    media();
    const { handle, result, drag } = await open();
    drag(handle, 550);
    expect(result).toHaveBeenCalledExactlyOnceWith(undefined);
  });

  it('is dragged by its title too, but not from its content, a field or a button', async () => {
    media();
    const { pane, container, result, drag } = await open();

    drag(pane.querySelector('input')!, 700, 150);
    drag(pane.querySelector('.keanu-dialog-content')!, 700, 150);
    drag(pane.querySelector('.keanu-dialog-close')!, 700, 150);
    expect(container.style.transform).toBe('');
    expect(result).not.toHaveBeenCalled();

    drag(pane.querySelector('.keanu-dialog-title')!, 700, 150);
    expect(result).toHaveBeenCalledExactlyOnceWith(undefined);
  });

  it('goes back when the browser takes the gesture', async () => {
    media();
    const { container, handle, result, finger } = await open();
    finger('pointerdown', handle, 510);
    finger('pointermove', handle, 700);
    finger('pointercancel', handle, 700);
    expect(container.style.transform).toBe('');
    expect(result).not.toHaveBeenCalled();
  });

  it('closes at once with reduced motion', async () => {
    media({ reduced: true });
    const { ref, handle, result, drag } = await open();
    drag(handle, 620, 150);
    expect(result).toHaveBeenCalledExactlyOnceWith(undefined);
    expect(document.getElementById(ref.id)).toBeNull();
  });

  it('has no handle from 600 px up', async () => {
    media({ phone: false });
    const { container, handle } = await open();
    expect(handle).toBeNull();
    expect(container.querySelector('.keanu-sheet-handle')).toBeNull();
  });
});
