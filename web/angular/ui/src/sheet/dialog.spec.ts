import { DIALOG_DATA, Dialog } from '@angular/cdk/dialog';
import { ApplicationRef, Component, inject } from '@angular/core';
import { TestBed } from '@angular/core/testing';

import { KeanuDialogActions, KeanuDialogClose, KeanuDialogContent, KeanuDialogTitle } from './dialog-parts';
import { isPhone, KeanuSheets } from './sheets';
import { clearOverlays, onPhone } from '../testing/overlays';

@Component({
  imports: [KeanuDialogTitle, KeanuDialogContent, KeanuDialogActions, KeanuDialogClose],
  template: `
    <h2 keanuDialogTitle>Archive “North”?</h2>
    <div keanuDialogContent>The data stay.</div>
    <div keanuDialogActions>
      <button type="button" [keanuDialogClose]="false">Keep</button>
      <button type="button" [keanuDialogClose]="true">Archive</button>
    </div>
  `,
})
class ArchiveDialog {
  readonly data = inject<{ name: string }>(DIALOG_DATA);
}

afterEach(clearOverlays);

async function open(phone: boolean, config = {}) {
  onPhone(phone);
  const dialog = TestBed.inject(Dialog);
  const spy = vi.spyOn(dialog, 'open');
  const ref = TestBed.inject(KeanuSheets).openDialog<boolean, { name: string }, ArchiveDialog>(
    ArchiveDialog,
    { name: 'North' },
    config,
  );
  const result = vi.fn();
  ref.closed.subscribe(result);
  await TestBed.inject(ApplicationRef).whenStable();
  const pane = document.querySelector<HTMLElement>('.cdk-overlay-pane')!;
  const click = (label: string) =>
    [...pane.querySelectorAll('button')].find((button) => button.textContent?.trim() === label)?.click();
  return { config: spy.mock.lastCall?.[1], pane, ref, result, click };
}

describe('isPhone', () => {
  it('is a phone below 600 px, and not where there is no matchMedia', () => {
    onPhone(true);
    expect(isPhone()).toBe(true);
    onPhone(false);
    expect(isPhone()).toBe(false);
    vi.stubGlobal('matchMedia', undefined);
    expect(isPhone()).toBe(false);
  });
});

describe('KeanuSheets.openDialog', () => {
  it('opens a centred 520 px dialog from 600 px up, focusing the first action', async () => {
    const { config, pane, ref } = await open(false);

    expect(document.querySelector('.keanu-backdrop')).not.toBeNull();
    expect(ref.componentInstance?.data).toEqual({ name: 'North' });
    expect(config).toMatchObject({ width: '520px', maxWidth: 'calc(100vw - 32px)', autoFocus: 'first-tabbable' });
    expect(pane.classList).toContain('keanu-dialog');
    expect(pane.style.width).toBe('520px');
    expect((pane.parentElement as HTMLElement).style.alignItems).toBe('center');
  });

  it('keeps the caller’s own size and focus on a desktop', async () => {
    const { config } = await open(false, { width: undefined, maxWidth: '440px', autoFocus: 'input' });

    expect(config).toMatchObject({ maxWidth: '440px', autoFocus: 'input' });
    expect(config?.width).toBeUndefined();
  });

  it('opens a bottom sheet on a phone: the full width, anchored at the bottom, with the same focus', async () => {
    const { config, pane, ref } = await open(true, { maxWidth: '440px', autoFocus: 'input' });

    expect(ref.componentInstance?.data).toEqual({ name: 'North' });
    expect(config).toMatchObject({ width: '100%', maxWidth: '100vw', autoFocus: 'input' });
    expect(pane.classList).toContain('keanu-bottom-sheet');
    expect(pane.style.width).toBe('100%');
    expect((pane.parentElement as HTMLElement).style.alignItems).toBe('flex-end');
    const container = pane.querySelector('cdk-dialog-container');
    expect(container?.getAttribute('role')).toBe('dialog');
    expect(document.getElementById(container?.getAttribute('aria-labelledby') ?? '')?.textContent).toBe(
      'Archive “North”?',
    );
  });

  it('on a phone focuses the bottom sheet itself, so the keyboard covers nothing before it is read', async () => {
    const { config, pane } = await open(true);

    expect(config).toMatchObject({ autoFocus: 'dialog' });
    await vi.waitFor(() => expect(document.activeElement).toBe(pane.querySelector('cdk-dialog-container')));
  });

  it.each([false, true])('closes with the result of the action (phone: %s)', async (phone) => {
    const { click, result } = await open(phone);
    click('Archive');
    expect(result).toHaveBeenCalledWith(true);
  });

  it.each([false, true])('closes with nothing on the backdrop (phone: %s)', async (phone) => {
    const { result } = await open(phone);
    [...document.querySelectorAll<HTMLElement>('.cdk-overlay-backdrop')].at(-1)?.click();
    expect(result).toHaveBeenCalledWith(undefined);
  });

  it('keeps an id the caller gives, and labels the dialog with the title under it', async () => {
    const { ref } = await open(false, { id: 'archive-north' });
    expect(ref.id).toBe('archive-north');
    expect(document.getElementById('archive-north-title')?.textContent).toBe('Archive “North”?');
  });
});

describe('KeanuSheets widths and densities', () => {
  it.each([
    ['narrow', '400px'],
    ['regular', '520px'],
    ['wide', '720px'],
  ] as const)('opens a %s dialog %s wide from 600 px up, within the window', async (width, pixels) => {
    const { config, pane } = await open(false, { width });
    expect(config).toMatchObject({ width: pixels, maxWidth: 'calc(100vw - 32px)' });
    expect(pane.style.width).toBe(pixels);
  });

  it('keeps a width the caller writes in CSS units', async () => {
    const { pane } = await open(false, { width: '600px' });
    expect(pane.style.width).toBe('600px');
  });

  it('opens every width as a bottom sheet on a phone', async () => {
    const { pane } = await open(true, { width: 'wide' });
    expect(pane.classList).toContain('keanu-bottom-sheet');
    expect(pane.style.width).toBe('100%');
  });

  it('gives the pane a density, for its spacing and its buttons, on a phone too', async () => {
    for (const phone of [false, true]) {
      const { pane } = await open(phone, { density: 'compact' });
      expect(pane.getAttribute('data-keanu-density')).toBe('compact');
      expect(pane.style.getPropertyValue('--keanu-control-padding-inline')).toBe('12px');
      clearOverlays();
    }
    const { pane } = await open(false);
    expect(pane.hasAttribute('data-keanu-density')).toBe(false);
  });

  it.each([
    ['narrow', '360px'],
    ['wide', '720px'],
  ] as const)('opens a %s side sheet %s wide from 600 px up', async (width, pixels) => {
    onPhone(false);
    TestBed.inject(KeanuSheets).openSideSheet(ArchiveDialog, { name: 'North' }, { width });
    await TestBed.inject(ApplicationRef).whenStable();
    const pane = document.querySelector<HTMLElement>('.cdk-overlay-pane')!;
    expect(pane.classList).toContain('keanu-side-sheet');
    expect([pane.style.width, pane.style.maxWidth]).toEqual([pixels, '100vw']);
  });

  it('leaves a regular side sheet to the styles, 480 px, as before', async () => {
    onPhone(false);
    TestBed.inject(KeanuSheets).openSideSheet(ArchiveDialog, { name: 'North' }, { width: 'regular' });
    await TestBed.inject(ApplicationRef).whenStable();
    expect(document.querySelector<HTMLElement>('.cdk-overlay-pane')!.style.width).toBe('');
  });
});
