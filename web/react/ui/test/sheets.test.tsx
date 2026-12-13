// Dialogs, side sheets, bottom sheets and confirmations, ported from web/angular/ui/src/sheet/*.spec.ts.
import { act, fireEvent, waitFor } from '@testing-library/react';
import { userEvent } from '@testing-library/user-event';
import { useEffect } from 'react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import {
  DialogActions,
  DialogClose,
  DialogContent,
  DialogHeader,
  DialogTitle,
  isPhone,
  type SheetConfig,
  type SheetRef,
  type SheetsWithConfirm,
  useSheets,
} from '../src/index.ts';
import { clearOverlays, onPhone, renderWithUi } from '../src/testing/index.ts';

function ArchiveDialog() {
  return (
    <section>
      <DialogTitle>Archive “North”?</DialogTitle>
      <DialogContent>The data stay.</DialogContent>
      <DialogActions>
        <DialogClose result={false}>Keep</DialogClose>
        <DialogClose result={true}>Archive</DialogClose>
      </DialogActions>
    </section>
  );
}

function PlaceSheet() {
  return (
    <section>
      <DialogHeader>
        <DialogTitle>New place</DialogTitle>
      </DialogHeader>
      <DialogContent>
        <label>
          Name <input />
        </label>
      </DialogContent>
      <DialogActions>
        <DialogClose result="created">Create</DialogClose>
      </DialogActions>
    </section>
  );
}

function OnlyHeader() {
  return (
    <section>
      <DialogHeader>
        <DialogTitle>Details</DialogTitle>
      </DialogHeader>
      <DialogContent>Nothing to do here.</DialogContent>
    </section>
  );
}

let sheets!: SheetsWithConfirm;
const keep = (given: SheetsWithConfirm) => (sheets = given);
/** The page: a button, and the sheets of its tree handed to the test. */
function Holder() {
  const given = useSheets();
  useEffect(() => void keep(given));
  return <button type="button">Open</button>;
}

let trigger!: HTMLElement;
beforeEach(() => {
  renderWithUi(<Holder />);
  trigger = document.querySelector('button')!;
  trigger.focus();
});
afterEach(() => {
  clearOverlays();
  vi.unstubAllGlobals();
});

const pane = () => document.querySelector<HTMLElement>('.keanu-sheet')!;
const container = () => document.querySelector<HTMLElement>('.keanu-sheet-container')!;
const click = (label: string) =>
  act(() => [...pane().querySelectorAll('button')].find((button) => button.textContent?.trim() === label)!.click());

async function open<R>(how: (sheets: SheetsWithConfirm) => SheetRef<R>) {
  const result = vi.fn();
  let ref!: SheetRef<R>;
  await act(async () => {
    ref = how(sheets);
    void ref.closed.then(result);
  });
  return { ref, result, settled: () => act(() => new Promise((resolve) => setTimeout(resolve))) };
}

const dialog = (config: SheetConfig = {}) => open((s) => s.openDialog(ArchiveDialog, { name: 'North' }, config));
const sideSheet = (config: SheetConfig = {}) => open((s) => s.openSideSheet(PlaceSheet, null, config));

describe('isPhone', () => {
  it('is a phone below 600 px, and not where there is no matchMedia', () => {
    onPhone(true);
    expect(isPhone()).toBe(true);
    onPhone(false);
    expect(isPhone()).toBe(false);
  });
});

describe('openDialog', () => {
  it('opens a centred 520 px dialog from 600 px up, focusing the first action', async () => {
    onPhone(false);
    await dialog();
    expect(document.querySelector('.keanu-backdrop')).not.toBeNull();
    expect(pane().classList).toContain('keanu-dialog');
    expect(pane().style.width).toBe('520px');
    expect(pane().style.maxWidth).toBe('calc(-32px + 100vw)') // calc(100vw - 32px), as the browser writes it back;
    expect(pane().parentElement!.style.alignItems).toBe('center');
    expect(pane().parentElement!.style.justifyContent).toBe('center');
    expect(document.activeElement?.textContent).toBe('Keep');
  });

  it('keeps the caller’s own size and focus on a desktop', async () => {
    onPhone(false);
    await dialog({ width: undefined, maxWidth: '440px', autoFocus: '[data-none], button:last-child' });
    expect(pane().style.maxWidth).toBe('440px');
    expect(pane().style.width).toBe('');
    expect(document.activeElement?.textContent).toBe('Archive');
  });

  it('opens a bottom sheet on a phone: the full width, anchored at the bottom, labelled by its title', async () => {
    onPhone(true);
    await dialog({ maxWidth: '440px' });
    expect(pane().classList).toContain('keanu-bottom-sheet');
    expect(pane().style.width).toBe('100%');
    expect(pane().style.maxWidth).toBe('100vw');
    expect(pane().parentElement!.style.alignItems).toBe('flex-end');
    expect(container().getAttribute('role')).toBe('dialog');
    expect(container().getAttribute('aria-modal')).toBe('false');
    expect(document.getElementById(container().getAttribute('aria-labelledby')!)?.textContent).toBe('Archive “North”?');
  });

  it('on a phone focuses the bottom sheet itself, so the keyboard covers nothing before it is read', async () => {
    onPhone(true);
    await dialog();
    expect(document.activeElement).toBe(container());
  });

  it.each([false, true])('closes with the result of the action (phone: %s)', async (phone) => {
    onPhone(phone);
    const { result, settled } = await dialog();
    click('Archive');
    await settled();
    expect(result).toHaveBeenCalledWith(true);
    expect(document.querySelector('.keanu-sheet')).toBeNull();
  });

  it.each([false, true])('closes with nothing on the backdrop (phone: %s)', async (phone) => {
    onPhone(phone);
    const { result, settled } = await dialog();
    act(() => document.querySelector<HTMLElement>('.keanu-backdrop')!.click());
    await settled();
    expect(result).toHaveBeenCalledWith(undefined);
  });

  it('keeps an id the caller gives, and labels the dialog with the title under it', async () => {
    const { ref } = await dialog({ id: 'archive-north' });
    expect(ref.id).toBe('archive-north');
    expect(document.getElementById('archive-north-title')?.textContent).toBe('Archive “North”?');
  });
});

describe('widths and densities', () => {
  it.each([
    ['narrow', '400px'],
    ['regular', '520px'],
    ['wide', '720px'],
  ] as const)('opens a %s dialog %s wide from 600 px up, within the window', async (width, pixels) => {
    onPhone(false);
    await dialog({ width });
    expect(pane().style.width).toBe(pixels);
    expect(pane().style.maxWidth).toBe('calc(-32px + 100vw)') // calc(100vw - 32px), as the browser writes it back;
  });

  it('keeps a width the caller writes in CSS units', async () => {
    await dialog({ width: '600px' });
    expect(pane().style.width).toBe('600px');
  });

  it('opens every width as a bottom sheet on a phone', async () => {
    onPhone(true);
    await dialog({ width: 'wide' });
    expect(pane().classList).toContain('keanu-bottom-sheet');
    expect(pane().style.width).toBe('100%');
  });

  it.each([false, true])('gives the pane a density, for its spacing and its buttons (phone: %s)', async (phone) => {
    onPhone(phone);
    await dialog({ density: 'compact' });
    expect(pane().getAttribute('data-keanu-density')).toBe('compact');
    expect(pane().style.getPropertyValue('--keanu-control-padding-inline')).toBe('12px');
  });

  it('gives the pane no density of its own by default', async () => {
    await dialog();
    expect(pane().hasAttribute('data-keanu-density')).toBe(false);
  });

  it.each([
    ['narrow', '360px'],
    ['wide', '720px'],
  ] as const)('opens a %s side sheet %s wide from 600 px up', async (width, pixels) => {
    onPhone(false);
    await sideSheet({ width });
    expect(pane().classList).toContain('keanu-side-sheet');
    expect([pane().style.width, pane().style.maxWidth]).toEqual([pixels, '100vw']);
  });

  it('leaves a regular side sheet to the styles, 480 px', async () => {
    onPhone(false);
    await sideSheet({ width: 'regular' });
    expect(pane().style.width).toBe('');
  });
});

describe('openSideSheet', () => {
  it('opens a full-height sheet anchored right, its width left to the styles', async () => {
    onPhone(false);
    await sideSheet();
    expect(pane().classList).toContain('keanu-side-sheet');
    expect([pane().style.height, pane().style.maxHeight, pane().style.maxWidth]).toEqual(['100%', '100%', '100vw']);
    expect([pane().parentElement!.style.justifyContent, pane().parentElement!.style.alignItems]).toEqual(['flex-end', 'flex-start']);
    expect([pane().style.marginTop, pane().style.marginRight]).toEqual(['0px', '0px']);
  });

  it('opens a bottom sheet on a phone, anchored at the bottom, the full width', async () => {
    onPhone(true);
    await sideSheet();
    expect(pane().classList).toContain('keanu-bottom-sheet');
    expect(pane().style.height).toBe('');
    expect([pane().style.marginLeft, pane().style.marginBottom, pane().style.marginRight]).toEqual(['0px', '0px', '0px']);
  });

  it('stays a dialog labelled by its title, not aria-modal, and hides the page behind it until it closes', async () => {
    const page = document.body.firstElementChild!;
    const { settled } = await sideSheet();
    expect(container().getAttribute('aria-modal')).toBe('false');
    expect(container().getAttribute('aria-labelledby')).toBe(`${container().id}-title`);
    expect(page.getAttribute('aria-hidden')).toBe('true');
    await userEvent.keyboard('{Escape}');
    await settled();
    expect(page.hasAttribute('aria-hidden')).toBe(false);
  });

  it('closes with nothing on Escape, gives the focus back and takes the key for itself', async () => {
    const { result, settled } = await sideSheet();
    const escape = new KeyboardEvent('keydown', { key: 'Escape', bubbles: true, cancelable: true });
    act(() => void container().dispatchEvent(escape));
    await settled();
    expect(escape.defaultPrevented).toBe(true);
    expect(result).toHaveBeenCalledExactlyOnceWith(undefined);
    expect(document.activeElement).toBe(trigger);
  });

  it('keeps the focus inside: Tab past the last control comes back to the first', async () => {
    onPhone(false);
    await sideSheet();
    expect(document.activeElement?.localName).toBe('input');
    await userEvent.tab();
    expect(document.activeElement?.textContent).toBe('Create');
    await userEvent.tab();
    expect(document.activeElement?.getAttribute('aria-label')).toBe('Close');
    await userEvent.tab({ shift: true });
    expect(document.activeElement?.textContent).toBe('Create');
  });
});

describe('DialogHeader', () => {
  it('puts the title beside a close button, an icon named "Close"', async () => {
    await sideSheet();
    const header = pane().querySelector('header.keanu-dialog-header')!;
    expect(header.querySelector('h2.keanu-dialog-title')?.textContent).toBe('New place');
    const close = header.querySelector('button.keanu-icon-button.keanu-dialog-close')!;
    expect(close.getAttribute('aria-label')).toBe('Close');
    expect(close.querySelector('keanu-icon')).not.toBeNull();
  });

  it('closes with nothing, as Escape does, and gives the focus back', async () => {
    const { result, settled } = await sideSheet();
    act(() => pane().querySelector<HTMLElement>('.keanu-dialog-close')!.click());
    await settled();
    expect(result).toHaveBeenCalledWith(undefined);
    expect(document.activeElement).toBe(trigger);
  });

  it('takes the first focus when the sheet has nothing else to focus', async () => {
    onPhone(false);
    await open((s) => s.openDialog(OnlyHeader, null));
    expect(document.activeElement?.getAttribute('aria-label')).toBe('Close');
  });

  it('keeps the first focus a caller asks for', async () => {
    onPhone(false);
    await sideSheet({ autoFocus: 'button:not(.keanu-dialog-close)' });
    expect(document.activeElement?.textContent).toBe('Create');
  });

  it('offers no close button on a dialog that cannot be closed but by its actions', async () => {
    const { result } = await sideSheet({ disableClose: true });
    expect(pane().querySelector('.keanu-dialog-close')).toBeNull();
    act(() => document.querySelector<HTMLElement>('.keanu-backdrop')!.click());
    await userEvent.keyboard('{Escape}');
    expect(result).not.toHaveBeenCalled();
  });
});

describe('the exit animation', () => {
  /** jsdom runs no animation: the container reports one once the closing class gives it its exit keyframes. */
  function animate() {
    let finish!: () => void;
    const finished = new Promise<void>((resolve) => (finish = resolve));
    const getAnimations = vi.fn(() => (pane().classList.contains('keanu-sheet-closing') ? [{ finished } as unknown as Animation] : []));
    Object.assign(container(), { getAnimations });
    return { finish, getAnimations };
  }

  it.each([
    ['dialog', false],
    ['side-sheet', false],
    ['dialog', true],
  ] as const)('plays before the %s leaves (phone: %s), then closes with the result and gives the focus back', async (kind, phone) => {
    onPhone(phone);
    const { ref, result, settled } = kind === 'dialog' ? await dialog() : await sideSheet();
    const { finish, getAnimations } = animate();

    click(kind === 'dialog' ? 'Archive' : 'Create');

    expect(pane().classList).toContain('keanu-sheet-closing');
    expect(getAnimations).toHaveBeenCalled();
    expect(result).not.toHaveBeenCalled();
    expect(document.getElementById(ref.id)).not.toBeNull();
    expect(document.querySelector('.keanu-backdrop')?.classList).toContain('keanu-backdrop-closing');

    finish();
    await settled();

    expect(result).toHaveBeenCalledExactlyOnceWith(kind === 'dialog' ? true : 'created');
    expect(document.getElementById(ref.id)).toBeNull();
    expect(document.activeElement).toBe(trigger);
  });

  it('keeps the first result: Escape, the backdrop or another action while it leaves change nothing', async () => {
    const { result, settled } = await dialog();
    const { finish } = animate();
    click('Archive');
    await userEvent.keyboard('{Escape}');
    act(() => document.querySelector<HTMLElement>('.keanu-backdrop')!.click());
    click('Keep');
    finish();
    await settled();
    expect(result).toHaveBeenCalledExactlyOnceWith(true);
  });

  it('settles with its result when the overlay is taken away while it leaves', async () => {
    const { result, settled } = await dialog();
    const { finish } = animate();
    click('Archive');
    act(() => document.querySelector('[data-keanu-overlay]')!.remove());
    finish();
    await settled();
    expect(result).toHaveBeenCalledExactlyOnceWith(true);
  });

  it('settles with the result already chosen when its provider unmounts while it leaves', async () => {
    const provider = renderWithUi(<Holder />);
    const { result, settled } = await dialog();
    animate();
    click('Archive');
    await act(async () => provider.unmount());
    await settled();
    expect(result).toHaveBeenCalledExactlyOnceWith(true);
  });

  it('closes at once with reduced motion', async () => {
    vi.stubGlobal('matchMedia', (query: string) => ({ matches: query === '(prefers-reduced-motion: reduce)', media: query, addEventListener() {}, removeEventListener() {} }));
    const { ref, result, settled } = await dialog();
    animate();
    click('Archive');
    await settled();
    expect(result).toHaveBeenCalledExactlyOnceWith(true);
    expect(document.getElementById(ref.id)).toBeNull();
    expect(document.activeElement).toBe(trigger);
  });

  it('closes at once where nothing animates', async () => {
    const { ref, result, settled } = await dialog();
    click('Keep');
    await settled();
    expect(result).toHaveBeenCalledExactlyOnceWith(false);
    expect(document.getElementById(ref.id)).toBeNull();
  });

  it('closes in the end even if the animation never says it ended', async () => {
    const { ref, result } = await dialog();
    animate();
    click('Archive');
    await act(() => new Promise((resolve) => setTimeout(resolve, 700)));
    expect(result).toHaveBeenCalledExactlyOnceWith(true);
    expect(document.getElementById(ref.id)).toBeNull();
  });
});

describe('confirm', () => {
  it.each([false, true])('asks with an alert dialog whose cancel button has the focus (destructive: %s)', async (destructive) => {
    onPhone(false);
    let answer!: Promise<boolean | undefined>;
    await act(async () => {
      answer = sheets.confirm({ title: 'Archive the project?', message: 'It stays readable.', confirmLabel: 'Archive', destructive });
    });
    expect(container().getAttribute('role')).toBe('alertdialog');
    expect(container().id).toMatch(/^keanu-confirmation-\d+$/);
    expect(document.getElementById(container().getAttribute('aria-describedby')!)?.textContent).toBe('It stays readable.');
    expect(pane().querySelector('keanu-confirmation')).not.toBeNull();
    const cancel = document.activeElement as HTMLElement;
    expect(cancel.hasAttribute('data-keanu-cancel')).toBe(true);
    expect(cancel.textContent).toBe('Cancel');
    const confirm = [...pane().querySelectorAll('button')].at(-1)!;
    expect(confirm.classList.contains('keanu-button-danger')).toBe(destructive);
    act(() => confirm.click());
    await expect(answer).resolves.toBe(true);
  });

  it('resolves false for cancel and nothing for Escape', async () => {
    let answer!: Promise<boolean | undefined>;
    await act(async () => {
      answer = sheets.confirm({ title: 'Archive?', message: 'Sure?', confirmLabel: 'Archive', cancelLabel: 'Not now' });
    });
    expect(document.activeElement?.textContent).toBe('Not now');
    click('Not now');
    await expect(answer).resolves.toBe(false);
    await act(async () => {
      answer = sheets.confirm({ title: 'Archive?', message: 'Sure?', confirmLabel: 'Archive' });
    });
    await userEvent.keyboard('{Escape}');
    await expect(answer).resolves.toBeUndefined();
  });
});

describe('a bottom sheet swiped down', () => {
  const pointer = (type: string, y: number, target: Element, at: number) =>
    act(() => {
      const event = new MouseEvent(type, { bubbles: true, clientY: y, button: 0 });
      Object.assign(event, { pointerId: 1, isPrimary: true });
      Object.defineProperty(event, 'timeStamp', { value: at });
      target.dispatchEvent(event);
    });

  it('has a handle at its top, hidden from assistive technology, and none from 600 px up', async () => {
    onPhone(true);
    const { settled } = await sideSheet();
    const handle = container().firstElementChild!;
    expect(handle.className).toBe('keanu-sheet-handle');
    expect(handle.getAttribute('aria-hidden')).toBe('true');
    await userEvent.keyboard('{Escape}');
    await settled();
    onPhone(false);
    await sideSheet();
    expect(container().querySelector('.keanu-sheet-handle')).toBeNull();
  });

  it('follows a finger down from the handle, and goes back when let go short of the threshold', async () => {
    onPhone(true);
    const { result } = await sideSheet();
    vi.spyOn(container(), 'getBoundingClientRect').mockReturnValue({ height: 600 } as DOMRect);
    const handle = container().querySelector('.keanu-sheet-handle')!;
    pointer('pointerdown', 100, handle, 0);
    expect(pane().classList).toContain('keanu-sheet-dragging');
    pointer('pointermove', 140, handle, 200);
    expect(container().style.transform).toBe('translateY(40px)');
    pointer('pointerup', 140, handle, 400);
    expect(container().style.transform).toBe('');
    expect(pane().classList).not.toContain('keanu-sheet-dragging');
    expect(result).not.toHaveBeenCalled();
  });

  it('closes with nothing when let go past a third of its height, and not from a field', async () => {
    onPhone(true);
    const { result, settled } = await sideSheet();
    vi.spyOn(container(), 'getBoundingClientRect').mockReturnValue({ height: 300 } as DOMRect);
    const field = container().querySelector('input')!;
    pointer('pointerdown', 100, field, 0);
    expect(pane().classList).not.toContain('keanu-sheet-dragging');
    const title = container().querySelector('.keanu-dialog-title')!;
    pointer('pointerdown', 100, title, 0);
    pointer('pointermove', 250, title, 300);
    pointer('pointerup', 250, title, 600);
    await settled();
    expect(result).toHaveBeenCalledWith(undefined);
  });
});

describe('the page behind', () => {
  it('is in its own overlay at the end of the body, in the top layer where the browser has one', async () => {
    await dialog();
    const overlay = document.body.lastElementChild as HTMLElement;
    expect(overlay.hasAttribute('data-keanu-overlay')).toBe(true);
    expect(overlay.style.position).toBe('fixed');
    expect(overlay.style.zIndex).toBe('1000');
    const wrapper = pane().parentElement!;
    expect(wrapper.getAttribute('popover')).toBe('manual');
    expect(wrapper.contains(document.querySelector('.keanu-backdrop'))).toBe(true);
  });

  it('opens one sheet over another; Escape closes the top one first', async () => {
    const first = await dialog();
    const second = await sideSheet();
    expect(document.querySelectorAll('.keanu-sheet')).toHaveLength(2);
    await userEvent.keyboard('{Escape}');
    await second.settled();
    expect(second.result).toHaveBeenCalledWith(undefined);
    expect(first.result).not.toHaveBeenCalled();
    await waitFor(() => expect(document.querySelectorAll('.keanu-sheet')).toHaveLength(1));
    fireEvent.keyDown(document.body, { key: 'Escape' });
    await first.settled();
    expect(first.result).toHaveBeenCalledWith(undefined);
  });
});

describe('the page behind, held and hidden', () => {
  it('holds a page that scrolls where it is while a sheet is open, and gives its place back', async () => {
    const root = document.documentElement;
    Object.defineProperty(root, 'scrollHeight', { configurable: true, value: 5000 });
    Object.defineProperty(window, 'scrollY', { configurable: true, value: 300 });
    const scroll = vi.spyOn(window, 'scroll').mockImplementation(() => undefined);
    try {
      root.style.top = '7px';
      const { settled } = await dialog();
      expect([root.style.position, root.style.top, root.style.width, root.style.overflowY]).toEqual(['fixed', '-300px', '100%', 'scroll']);
      await userEvent.keyboard('{Escape}');
      await settled();
      expect([root.style.position, root.style.top]).toEqual(['', '7px']);
      expect(scroll).toHaveBeenCalledWith(0, 300);
    } finally {
      delete (root as { scrollHeight?: number }).scrollHeight;
      delete (window as { scrollY?: number }).scrollY;
      root.style.top = '';
    }
  });

  it('leaves scripts, styles, live regions and popovers as they are, and an element already hidden hidden', async () => {
    const kept = ['script', 'style'].map((tag) => document.body.appendChild(document.createElement(tag)));
    const live = document.body.appendChild(document.createElement('div'));
    live.setAttribute('aria-live', 'polite');
    const hiddenBefore = document.body.appendChild(document.createElement('div'));
    hiddenBefore.setAttribute('aria-hidden', 'false');
    try {
      const { settled } = await dialog();
      for (const element of [...kept, live]) expect(element.hasAttribute('aria-hidden')).toBe(false);
      expect(hiddenBefore.getAttribute('aria-hidden')).toBe('true');
      await userEvent.keyboard('{Escape}');
      await settled();
      expect(hiddenBefore.getAttribute('aria-hidden')).toBe('false');
    } finally {
      for (const element of [...kept, live, hiddenBefore]) element.remove();
    }
  });
});

describe('a bottom sheet swiped down, further', () => {
  const pointer = (type: string, y: number, target: Element, at: number, id = 1) =>
    act(() => {
      const event = new MouseEvent(type, { bubbles: true, clientY: y, button: 0 });
      Object.assign(event, { pointerId: id, isPrimary: true });
      Object.defineProperty(event, 'timeStamp', { value: at });
      target.dispatchEvent(event);
    });

  it('closes on a quick flick, even a short one', async () => {
    onPhone(true);
    const { result, settled } = await sideSheet();
    vi.spyOn(container(), 'getBoundingClientRect').mockReturnValue({ height: 600 } as DOMRect);
    const handle = container().querySelector('.keanu-sheet-handle')!;
    pointer('pointerdown', 100, handle, 1000);
    pointer('pointermove', 110, handle, 1010);
    pointer('pointerup', 130, handle, 1030);
    await settled();
    expect(result).toHaveBeenCalledWith(undefined);
  });

  it('goes back when the browser takes the gesture, and follows only its own pointer', async () => {
    onPhone(true);
    const { result } = await sideSheet();
    const handle = container().querySelector('.keanu-sheet-handle')!;
    pointer('pointerdown', 100, handle, 0);
    pointer('pointermove', 400, handle, 50, 2);
    expect(container().style.transform).toBe('');
    pointer('pointermove', 160, handle, 100);
    expect(container().style.transform).toBe('translateY(60px)');
    pointer('pointercancel', 160, handle, 120);
    expect(container().style.transform).toBe('');
    expect(pane().classList).not.toContain('keanu-sheet-dragging');
    expect(result).not.toHaveBeenCalled();
  });
});

describe('as the CDK lays out its dialogs', () => {
  it('gives the box inside the pane the full size of the pane, at the weight of one class, so the styles of the set win', async () => {
    await dialog();
    const rules = document.adoptedStyleSheets.flatMap((sheet) => [...sheet.cssRules].map((rule) => rule.cssText));
    const rule = rules.find((text) => text.startsWith('.keanu-sheet-container'));
    expect(rule).toMatch(/width: 100%/);
    expect(rule).toMatch(/max-height: inherit/);
    expect(document.adoptedStyleSheets.filter((sheet) => [...sheet.cssRules].some((r) => r.cssText.startsWith('.keanu-sheet-container')))).toHaveLength(1);
  });

  it('on iOS lets a tap outside reach the page: the body takes a pointer cursor while a sheet is open', async () => {
    const agent = Object.getOwnPropertyDescriptor(Navigator.prototype, 'userAgent');
    Object.defineProperty(window.navigator, 'userAgent', { configurable: true, value: 'Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X)' });
    try {
      const { settled } = await dialog();
      expect(document.body.style.cursor).toBe('pointer');
      await userEvent.keyboard('{Escape}');
      await settled();
      expect(document.body.style.cursor).toBe('');
    } finally {
      if (agent) Object.defineProperty(window.navigator, 'userAgent', agent);
      else delete (window.navigator as { userAgent?: string }).userAgent;
    }
  });
});

it('leaves a bottom sheet its height limit of the styles: nothing on its pane but what the CDK writes there', async () => {
  onPhone(true);
  await sideSheet();
  expect(pane().style.maxHeight).toBe('');
  expect(pane().style.display).toBe('');
  const rules = document.adoptedStyleSheets.flatMap((sheet) => [...sheet.cssRules].map((rule) => rule.cssText));
  // jsdom writes max-width and max-height back as one `max-size`.
  expect(rules.find((text) => text.startsWith('.keanu-sheet {'))).toMatch(/display: flex; max-(height|size): 100%/);
});

it('gives dialogs in different providers distinct title ids', async () => {
  const first = sheets;
  renderWithUi(<Holder />);
  const second = sheets;

  await act(async () => {
    first.openDialog(ArchiveDialog, null);
    second.openDialog(PlaceSheet, null);
  });

  const titles = [...document.querySelectorAll('.keanu-sheet-container')].map((dialog) =>
    document.getElementById(dialog.getAttribute('aria-labelledby')!)?.textContent,
  );
  expect(titles).toEqual(['Archive “North”?', 'New place']);
});

it('dismisses every pending dialog and confirmation when their provider unmounts', async () => {
  const provider = renderWithUi(<Holder />);
  const confirm = vi.fn();
  const closed = vi.fn();
  await act(async () => {
    void sheets.confirm({ title: 'Archive?', message: 'Sure?', confirmLabel: 'Archive' }).then(confirm);
    void sheets.openDialog(PlaceSheet, null, { disableClose: true }).closed.then(closed);
  });

  await act(async () => provider.unmount());

  expect(confirm).toHaveBeenCalledExactlyOnceWith(undefined);
  expect(closed).toHaveBeenCalledExactlyOnceWith(undefined);
});

it('skips disabled fieldset controls for initial focus and forward wrapping', async () => {
  function DisabledFields() {
    return (
      <>
        <fieldset disabled>
          <input aria-label="Unavailable" />
        </fieldset>
        <DialogClose>Done</DialogClose>
      </>
    );
  }

  onPhone(false);
  await open((s) => s.openDialog(DisabledFields, null));
  const button = container().querySelector('button');
  expect(document.activeElement).toBe(button);

  (container().nextElementSibling as HTMLElement).focus();
  expect(document.activeElement).toBe(button);
});

it('skips controls hidden from assistive technology for backward wrapping', async () => {
  function HiddenAction() {
    return (
      <>
        <DialogClose>Done</DialogClose>
        <div aria-hidden="true">
          <DialogClose>Unavailable</DialogClose>
        </div>
      </>
    );
  }

  await open((s) => s.openDialog(HiddenAction, null));
  (container().previousElementSibling as HTMLElement).focus();
  expect(document.activeElement?.textContent).toBe('Done');
});
