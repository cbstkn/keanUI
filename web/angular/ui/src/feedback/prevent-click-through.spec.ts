import { Component, signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { KeanuPreventClickThrough } from './prevent-click-through';

@Component({
  imports: [KeanuPreventClickThrough],
  template: `
    @if (open()) {
      <button keanuPreventClickThrough (click)="open.set(false)">Confirm</button>
    }
    <input />
  `,
})
class OverlayExample {
  open = signal(true);
}

it('absorbs a repeat touch with finger drift before an underlying input receives pointerdown', () => {
  const fixture = TestBed.createComponent(OverlayExample);
  fixture.detectChanges();
  const dismiss = fixture.nativeElement.querySelector('button') as HTMLElement;
  const field = fixture.nativeElement.querySelector('input') as HTMLElement;
  const touch = (target: HTMLElement, type: string, x: number) =>
    target.dispatchEvent(
      new PointerEvent(type, {
        bubbles: true,
        cancelable: true,
        detail: type === 'click' ? 1 : 0,
        pointerType: 'touch',
        clientX: x,
        clientY: 600,
        button: 0,
      }),
    );
  touch(dismiss, 'pointerdown', 150);
  touch(dismiss, 'click', 150);
  fixture.detectChanges();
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
