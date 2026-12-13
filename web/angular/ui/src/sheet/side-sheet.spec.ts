import { DIALOG_DATA, Dialog } from '@angular/cdk/dialog';
import { ApplicationRef, Component, inject } from '@angular/core';
import { TestBed } from '@angular/core/testing';

import { KeanuDialogActions, KeanuDialogContent, KeanuDialogTitle } from './dialog-parts';
import { KeanuSheets } from './sheets';
import { clearOverlays, onPhone } from '../testing/overlays';

@Component({
  imports: [KeanuDialogTitle, KeanuDialogContent, KeanuDialogActions],
  template: `
    <h2 keanuDialogTitle>New place</h2>
    <div keanuDialogContent><input aria-label="Name" /></div>
    <div keanuDialogActions><button type="button">Create</button></div>
  `,
})
class PlaceSheet {
  readonly data = inject<{ id: string }>(DIALOG_DATA);
}

@Component({
  imports: [KeanuDialogTitle, KeanuDialogContent],
  template: `
    <h2 keanuDialogTitle>New place</h2>
    <div keanuDialogContent>
      <input aria-label="Code" />
      <input aria-label="Name" />
    </div>
  `,
})
class TwoFieldSheet {}

beforeEach(() => onPhone(false));
afterEach(clearOverlays);

async function open(component: typeof PlaceSheet | typeof TwoFieldSheet = PlaceSheet) {
  const dialog = TestBed.inject(Dialog);
  const spy = vi.spyOn(dialog, 'open');
  const ref = TestBed.inject(KeanuSheets).openSideSheet<string, { id: string }, PlaceSheet | TwoFieldSheet>(component, {
    id: 's-1',
  });
  await TestBed.inject(ApplicationRef).whenStable();
  const pane = document.querySelector<HTMLElement>('.cdk-overlay-pane')!;
  return { dialog, config: spy.mock.lastCall?.[1], ref, pane };
}

describe('KeanuSheets.openSideSheet', () => {
  it('opens the component as a full-height sheet anchored right, its width left to the mobile-first CSS', async () => {
    const { config, ref, pane } = await open();

    expect(ref.componentInstance).toBeInstanceOf(PlaceSheet);
    expect((ref.componentInstance as PlaceSheet).data).toEqual({ id: 's-1' });
    expect(config).toMatchObject({ maxWidth: '100vw', height: '100%', maxHeight: '100%', autoFocus: 'first-tabbable' });
    // No inline width: the styles make it the full width on a phone and 480 px from 600 px up.
    expect(config?.width).toBeUndefined();
    expect(pane.classList).toContain('keanu-side-sheet');
    expect(pane.style.width).toBe('');
    expect(pane.style.height).toBe('100%');
    expect(pane.querySelector('cdk-dialog-container')).not.toBeNull();
    // The global position strategy anchors the pane to the right edge of the viewport.
    expect((pane.parentElement as HTMLElement).style.justifyContent).toBe('flex-end');
  });

  it('opens the component as a bottom sheet on a phone: anchored at the bottom, the full width', async () => {
    onPhone(true);
    const { config, ref, pane } = await open();

    // The sheet itself takes the first focus, not its first field: the keyboard would cover it before it is read.
    expect(config).toMatchObject({ width: '100%', maxWidth: '100vw', autoFocus: 'dialog' });
    // Its height follows the content up to 90dvh: the styles cap it, no inline height.
    expect(config?.height).toBeUndefined();
    expect(config?.maxHeight).toBeUndefined();
    expect(pane.classList).toContain('keanu-bottom-sheet');
    expect(pane.classList).not.toContain('keanu-side-sheet');
    expect(pane.style.width).toBe('100%');
    expect(pane.style.height).toBe('');
    // The global position strategy anchors the pane to the bottom edge of the viewport.
    expect((pane.parentElement as HTMLElement).style.alignItems).toBe('flex-end');
    // Still a dialog labelled by its title, with the same result contract.
    const container = document.querySelector('cdk-dialog-container');
    expect(container?.getAttribute('role')).toBe('dialog');
    expect(document.getElementById(container?.getAttribute('aria-labelledby') ?? '')?.textContent).toBe('New place');
    const result = vi.fn();
    ref.closed.subscribe(result);
    ref.close('saved');
    expect(result).toHaveBeenCalledWith('saved');
  });

  it('on a phone keeps a field the user taps while the sheet opens: the first focus comes at once, not after', async () => {
    onPhone(true);
    await open(TwoFieldSheet);
    const container = document.querySelector('cdk-dialog-container')!;
    expect(document.activeElement).toBe(container);
    const second = container.querySelectorAll<HTMLInputElement>('input')[1]!;

    second.focus();
    await new Promise((resolve) => setTimeout(resolve, 400));

    expect(document.activeElement).toBe(second);
  });

  it('stays a dialog labelled by its title, not aria-modal, one entry in openDialogs', async () => {
    const { dialog } = await open();

    // Not aria-modal: the overlay panels a sheet opens (a list of options) render outside the
    // dialog and a screen reader could not reach them; the dialog hides the page behind it instead.
    const container = document.querySelector('cdk-dialog-container');
    expect(container?.getAttribute('role')).toBe('dialog');
    expect(container?.getAttribute('aria-modal')).toBe('false');
    const title = document.getElementById(container?.getAttribute('aria-labelledby') ?? '');
    expect(title?.textContent).toBe('New place');
    expect(dialog.openDialogs).toHaveLength(1);
  });

  it('on a phone keeps the first focus a caller asks for', async () => {
    onPhone(true);
    const dialog = TestBed.inject(Dialog);
    const spy = vi.spyOn(dialog, 'open');
    TestBed.inject(KeanuSheets).openSideSheet(TwoFieldSheet, null, { autoFocus: 'first-tabbable' });
    await TestBed.inject(ApplicationRef).whenStable();
    expect(spy.mock.lastCall?.[1]).toMatchObject({ autoFocus: 'first-tabbable' });
  });

  it('closes with nothing on Escape', async () => {
    const { ref } = await open();
    const result = vi.fn();
    ref.closed.subscribe(result);
    document
      .querySelector('cdk-dialog-container')!
      .dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', keyCode: 27, bubbles: true }));
    expect(result).toHaveBeenCalledWith(undefined);
  });
});
