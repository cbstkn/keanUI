import { InteractivityChecker } from '@angular/cdk/a11y';
import { ApplicationRef, Component } from '@angular/core';
import { TestBed } from '@angular/core/testing';

import { KeanuDialogActions, KeanuDialogClose, KeanuDialogContent, KeanuDialogHeader, KeanuDialogTitle } from './dialog-parts';
import { KeanuSheets, type SheetConfig } from './sheets';
import { clearOverlays, onPhone } from '../testing/overlays';

@Component({
  imports: [KeanuDialogHeader, KeanuDialogTitle, KeanuDialogContent, KeanuDialogActions, KeanuDialogClose],
  template: `
    <header keanuDialogHeader><h2 keanuDialogTitle>New place</h2></header>
    <div keanuDialogContent><input aria-label="Name" /></div>
    <div keanuDialogActions><button type="button" [keanuDialogClose]="'created'">Create</button></div>
  `,
})
class PlaceSheet {}

@Component({
  imports: [KeanuDialogHeader, KeanuDialogTitle, KeanuDialogContent],
  template: `
    <header keanuDialogHeader><h2 keanuDialogTitle>About the place</h2></header>
    <div keanuDialogContent>The place opens at nine.</div>
  `,
})
class AboutSheet {}

/**
 * jsdom lays nothing out, so the CDK finds nothing visible to focus first; here every element is visible, as in a
 * browser, and the focus trap chooses as it does there.
 */
const visible: Partial<InteractivityChecker> = {
  isVisible: () => true,
  isDisabled: (element) => element.hasAttribute('disabled'),
  isTabbable: (element) => element.tabIndex >= 0 && !element.hasAttribute('disabled'),
  isFocusable: (element) =>
    (element.matches('button, input, select, textarea, a[href]') || element.hasAttribute('tabindex')) &&
    !element.hasAttribute('disabled'),
};

beforeEach(() => {
  onPhone(false);
  TestBed.configureTestingModule({ providers: [{ provide: InteractivityChecker, useValue: visible }] });
});
afterEach(clearOverlays);

async function open(component: typeof PlaceSheet | typeof AboutSheet = PlaceSheet, config: SheetConfig<null, string, unknown> = {}) {
  const ref = TestBed.inject(KeanuSheets).openSideSheet<string, null, unknown>(component, null, config);
  const result = vi.fn();
  ref.closed.subscribe(result);
  await TestBed.inject(ApplicationRef).whenStable();
  const pane = ref.overlayRef.overlayElement;
  return { ref, pane, result, close: pane.querySelector<HTMLButtonElement>('.keanu-dialog-header button') };
}

describe('KeanuDialogHeader', () => {
  it('puts the title beside a close button, an icon named "Close" with the tooltip of the package', async () => {
    const { pane, close } = await open();

    const header = pane.querySelector('.keanu-dialog-header')!;
    expect(header.querySelector('.keanu-dialog-title')?.textContent).toBe('New place');
    expect(close?.type).toBe('button');
    expect(close?.classList).toContain('keanu-icon-button');
    expect(close?.classList).toContain('keanu-dialog-close');
    expect(close?.getAttribute('aria-label')).toBe('Close');
    expect(close?.querySelector('keanu-icon')).not.toBeNull();
    // The dialog is still named by its title, inside the header.
    const container = pane.querySelector('cdk-dialog-container')!;
    expect(document.getElementById(container.getAttribute('aria-labelledby')!)?.textContent).toBe('New place');

    close!.dispatchEvent(new PointerEvent('pointerenter', { pointerType: 'mouse' }));
    // A mouse pointer has to rest on the control before its tooltip shows (300 ms).
    await new Promise((resolve) => setTimeout(resolve, 350));
    await TestBed.inject(ApplicationRef).whenStable();
    expect([...document.querySelectorAll('.keanu-tooltip')].map((tip) => tip.textContent?.trim())).toEqual(['Close']);
  });

  it('closes with nothing, as Escape does, and gives the focus back', async () => {
    const trigger = document.createElement('button');
    document.body.append(trigger);
    trigger.focus();
    try {
      const { ref, result, close } = await open();
      close!.click();
      expect(result).toHaveBeenCalledExactlyOnceWith(undefined);
      expect(document.getElementById(ref.id)).toBeNull();
      expect(document.activeElement).toBe(trigger);
    } finally {
      trigger.remove();
    }
  });

  it('leaves the first focus where it was without a header: the first field, not the close button', async () => {
    const { pane } = await open();
    expect(document.activeElement).toBe(pane.querySelector('input'));
  });

  it('takes the first focus when the sheet has nothing else to focus', async () => {
    const { close } = await open(AboutSheet);
    expect(document.activeElement).toBe(close);
  });

  it('keeps the first focus a caller asks for', async () => {
    const { pane } = await open(PlaceSheet, { autoFocus: 'button[type=button]:not(.keanu-dialog-close)' });
    expect(document.activeElement).toBe(pane.querySelector('.keanu-dialog-actions button'));
  });

  it('offers no close button on a dialog that cannot be closed but by its actions', async () => {
    const { pane, close } = await open(PlaceSheet, { disableClose: true });
    expect(close).toBeNull();
    expect(pane.querySelector('.keanu-dialog-header .keanu-dialog-title')).not.toBeNull();
  });
});
