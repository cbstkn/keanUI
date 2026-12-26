import { ApplicationRef } from '@angular/core';
import { TestBed } from '@angular/core/testing';

import { KeanuSheets } from './sheets';
import { clearOverlays, onPhone } from '../testing/overlays';

afterEach(clearOverlays);

describe('KeanuSheets.confirm', () => {
  it.each([false, true])(
    'labels a confirmation, focuses cancel and confirms only on request (phone: %s)',
    async (phone) => {
      onPhone(phone);
      const ref = TestBed.inject(KeanuSheets).confirm({
        title: 'Remove the item?',
        message: 'The item will be removed from the draft.',
        confirmLabel: 'Remove',
        destructive: true,
      });
      const result = vi.fn();
      ref.closed.subscribe(result);
      await TestBed.inject(ApplicationRef).whenStable();
      const container = document.querySelector<HTMLElement>('[role="alertdialog"]')!;
      expect(document.getElementById(container.getAttribute('aria-labelledby')!)?.textContent).toContain(
        'Remove the item?',
      );
      expect(document.getElementById(container.getAttribute('aria-describedby')!)?.textContent).toContain(
        'The item will be removed from the draft.',
      );
      const buttons = container.querySelectorAll('button');
      expect(buttons[0]!.textContent?.trim()).toBe('Cancel');
      expect(buttons[1]!.textContent?.trim()).toBe('Remove');
      // A destructive action reads as one: the danger colours of the brand.
      expect(buttons[1]!.classList).toContain('keanu-button-danger');
      await vi.waitFor(() => expect(document.activeElement).toBe(buttons[0]));
      if (phone) buttons[0]!.click();
      else buttons[1]!.click();
      expect(result).toHaveBeenCalledWith(!phone);
    },
  );

  it('takes the words of the cancel button from the caller when given', async () => {
    onPhone(false);
    TestBed.inject(KeanuSheets).confirm({
      title: 'Leave the page?',
      message: 'The changes are not saved.',
      confirmLabel: 'Leave',
      cancelLabel: 'Stay',
    });
    await TestBed.inject(ApplicationRef).whenStable();
    const buttons = document.querySelectorAll('[role="alertdialog"] button');
    expect([...buttons].map((button) => button.textContent?.trim())).toEqual(['Stay', 'Leave']);
    expect(buttons[1]!.classList).not.toContain('keanu-button-danger');
  });

  it('keeps repeated clicks on a dismissed confirmation from activating the page underneath', async () => {
    onPhone(true);
    const underlying = document.createElement('button');
    document.body.append(underlying);
    const activate = vi.fn();
    underlying.addEventListener('click', activate);
    try {
      const ref = TestBed.inject(KeanuSheets).confirm({
        title: 'Approve?',
        message: 'The list takes effect.',
        confirmLabel: 'Approve',
      });
      await TestBed.inject(ApplicationRef).whenStable();
      const confirm = document.querySelector<HTMLButtonElement>('[role=alertdialog] .keanu-button-primary')!;
      const click = (target: HTMLElement, x: number, detail: number) =>
        target.dispatchEvent(new MouseEvent('click', { bubbles: true, cancelable: true, clientX: x, clientY: 629, detail }));
      click(confirm, 259, 1);
      await vi.waitFor(() => expect(document.getElementById(ref.id)).toBeNull());
      click(underlying, 259, 2);
      click(underlying, 259, 3);
      expect(activate).not.toHaveBeenCalled();
      click(underlying, 85, 1);
      underlying.click();
      expect(activate).toHaveBeenCalledTimes(2);
    } finally {
      underlying.remove();
    }
  });
});
