// PreventClickThrough, ported from web/angular/ui/src/feedback/prevent-click-through.spec.ts.
import { act } from '@testing-library/react';
import { useState } from 'react';
import { afterEach, expect, it, vi } from 'vitest';

import { PreventClickThrough } from '../src/index.ts';
import { clearOverlays, renderWithUi } from '../src/testing/index.ts';

afterEach(clearOverlays);

function OverlayExample() {
  const [open, setOpen] = useState(true);
  return (
    <>
      {open ? <PreventClickThrough onClick={() => setOpen(false)}>Confirm</PreventClickThrough> : null}
      <input />
    </>
  );
}

/** jsdom has no PointerEvent: a mouse event with the pointer's type. */
function touch(target: HTMLElement, type: string, x: number): boolean {
  const event = new MouseEvent(type, { bubbles: true, cancelable: true, detail: type === 'click' ? 1 : 0, clientX: x, clientY: 600, button: 0 });
  Object.assign(event, { pointerType: 'touch' });
  return target.dispatchEvent(event);
}

it('absorbs a repeat touch with finger drift before an underlying input receives pointerdown', () => {
  const { container } = renderWithUi(<OverlayExample />);
  const dismiss = container.querySelector('button')!;
  const field = container.querySelector('input')!;
  expect(dismiss.getAttribute('type')).toBe('button');
  act(() => {
    touch(dismiss, 'pointerdown', 150);
    touch(dismiss, 'click', 150);
  });
  expect(dismiss.isConnected).toBe(false);
  const start = vi.fn();
  const activate = vi.fn();
  field.addEventListener('pointerdown', start);
  field.addEventListener('click', activate);
  expect(touch(field, 'pointerdown', 158)).toBe(false);
  expect(touch(field, 'click', 158)).toBe(false);
  expect(start).not.toHaveBeenCalled();
  expect(activate).not.toHaveBeenCalled();
  field.click();
  expect(activate).toHaveBeenCalledTimes(1);
  expect(touch(field, 'pointerdown', 210)).toBe(true);
  expect(touch(field, 'click', 210)).toBe(true);
  expect(start).toHaveBeenCalledOnce();
  expect(activate).toHaveBeenCalledTimes(2);
  // A new activation can now use the first location, as two different confirmation dialogs do.
  expect(touch(field, 'pointerdown', 150)).toBe(true);
  expect(touch(field, 'click', 150)).toBe(true);
});
