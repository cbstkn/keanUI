import { ApplicationRef, Component } from '@angular/core';
import { TestBed } from '@angular/core/testing';

import { KeanuDialogActions, KeanuDialogClose, KeanuDialogContent, KeanuDialogTitle } from './dialog-parts';
import { KeanuSheets } from './sheets';
import { clearOverlays } from '../testing/overlays';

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
class ArchiveDialog {}

/** The window's media: a phone or not, and reduced motion or not; jsdom has no matchMedia of its own. */
function media({ phone = false, reduced = false }: { phone?: boolean; reduced?: boolean }): void {
  vi.stubGlobal('matchMedia', (query: string) => ({
    matches: (phone && query === '(max-width: 599.98px)') || (reduced && query === '(prefers-reduced-motion: reduce)'),
    media: query,
    addEventListener: () => undefined,
    removeEventListener: () => undefined,
    addListener: () => undefined,
    removeListener: () => undefined,
  }));
}

let trigger: HTMLButtonElement;
beforeEach(() => {
  trigger = document.createElement('button');
  trigger.textContent = 'Archive the project';
  document.body.append(trigger);
  trigger.focus();
});
afterEach(() => {
  trigger.remove();
  clearOverlays();
});

/**
 * Opens a dialog whose exit animation the spec ends when it chooses: jsdom runs no animation, so the container
 * reports one, as a browser does once the closing class gives it its exit keyframes.
 */
async function open(kind: 'dialog' | 'side-sheet') {
  const sheets = TestBed.inject(KeanuSheets);
  const ref =
    kind === 'dialog'
      ? sheets.openDialog<boolean, null, ArchiveDialog>(ArchiveDialog, null)
      : sheets.openSideSheet<boolean, null, ArchiveDialog>(ArchiveDialog, null);
  const result = vi.fn();
  ref.closed.subscribe(result);
  await TestBed.inject(ApplicationRef).whenStable();
  const pane = ref.overlayRef.overlayElement;
  const container = pane.querySelector<HTMLElement>('cdk-dialog-container')!;
  let finish!: () => void;
  const finished = new Promise<void>((resolve) => (finish = resolve));
  const getAnimations = vi.fn(() => (pane.classList.contains('keanu-sheet-closing') ? [{ finished } as unknown as Animation] : []));
  Object.assign(container, { getAnimations });
  const click = (label: string) =>
    [...pane.querySelectorAll('button')].find((button) => button.textContent?.trim() === label)!.click();
  const escape = () =>
    container.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', keyCode: 27, bubbles: true }));
  return { ref, pane, container, result, click, escape, finish, getAnimations };
}

const settled = () => new Promise((resolve) => setTimeout(resolve));

describe('KeanuSheets: the exit animation', () => {
  it.each([
    ['dialog', false],
    ['side-sheet', false],
    ['dialog', true],
  ] as const)('plays before the %s leaves (phone: %s), then closes with the result and gives the focus back', async (kind, phone) => {
    media({ phone });
    const { ref, pane, result, click, finish, getAnimations } = await open(kind);

    click('Archive');

    // Leaving: the pane takes the closing class and stops the pointer; the dialog is still there, and so is the focus.
    expect(pane.classList).toContain('keanu-sheet-closing');
    expect(getAnimations).toHaveBeenCalled();
    expect(result).not.toHaveBeenCalled();
    expect(document.getElementById(ref.id)).not.toBeNull();
    expect(document.querySelector('.keanu-backdrop')?.classList).toContain('keanu-backdrop-closing');

    finish();
    await settled();

    expect(result).toHaveBeenCalledExactlyOnceWith(true);
    expect(document.getElementById(ref.id)).toBeNull();
    expect(document.activeElement).toBe(trigger);
  });

  it('keeps the first result: Escape, the backdrop or another action while it leaves change nothing', async () => {
    media({});
    const { result, click, escape, finish } = await open('dialog');

    click('Archive');
    escape();
    document.querySelector<HTMLElement>('.cdk-overlay-backdrop')?.click();
    click('Keep');
    finish();
    await settled();

    expect(result).toHaveBeenCalledExactlyOnceWith(true);
  });

  it('closes with nothing on Escape, after the animation', async () => {
    media({});
    const { pane, result, escape, finish } = await open('side-sheet');

    escape();
    expect(pane.classList).toContain('keanu-sheet-closing');
    expect(result).not.toHaveBeenCalled();
    finish();
    await settled();

    expect(result).toHaveBeenCalledExactlyOnceWith(undefined);
    expect(document.activeElement).toBe(trigger);
  });

  it('closes at once with reduced motion', async () => {
    media({ reduced: true });
    const { ref, result, click } = await open('dialog');

    click('Archive');

    expect(result).toHaveBeenCalledExactlyOnceWith(true);
    expect(document.getElementById(ref.id)).toBeNull();
    expect(document.activeElement).toBe(trigger);
  });

  it('closes at once where nothing animates (no styles, or a browser without animations)', async () => {
    media({});
    const { ref, result, click, getAnimations } = await open('dialog');
    getAnimations.mockReturnValue([]);

    click('Keep');

    expect(result).toHaveBeenCalledExactlyOnceWith(false);
    expect(document.getElementById(ref.id)).toBeNull();
  });

  it('closes in the end even if the animation never says it ended', async () => {
    media({});
    const { ref, result, click } = await open('dialog');

    click('Archive');
    await new Promise((resolve) => setTimeout(resolve, 700));

    expect(result).toHaveBeenCalledExactlyOnceWith(true);
    expect(document.getElementById(ref.id)).toBeNull();
  });

  it('closes at once a dialog whose overlay was taken away', async () => {
    media({});
    const { ref, result } = await open('dialog');

    ref.overlayRef.detach();

    expect(result).toHaveBeenCalledExactlyOnceWith(undefined);
  });
});
