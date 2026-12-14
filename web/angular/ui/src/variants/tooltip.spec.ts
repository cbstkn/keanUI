import { ApplicationRef, Component, signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';

import { clearOverlays } from '../testing/overlays';
import { KeanuTooltip } from './tooltip';

/** What the reader sees of the tooltips: the text of each one shown. */
const tooltips = () => [...document.querySelectorAll<HTMLElement>('.keanu-tooltip')].map((tip) => tip.textContent?.trim());

/** A pointer event of a mouse, which jsdom builds without its pointer type. */
function pointer(type: string, target: Element): void {
  const event = new Event(type);
  Object.assign(event, { pointerType: 'mouse' });
  target.dispatchEvent(event);
}

/** Focus as the keyboard gives it: a key pressed first, so the focus is seen as the keyboard's. */
function tabTo(element: HTMLElement): void {
  document.body.dispatchEvent(new KeyboardEvent('keydown', { key: 'Tab', bubbles: true }));
  element.focus();
}

const settle = () => TestBed.inject(ApplicationRef).whenStable();

/** A mouse pointer resting on a control: longer than the tooltip waits before it shows. */
const rest = async () => {
  await new Promise((resolve) => setTimeout(resolve, 350));
  await settle();
};

describe('KeanuTooltip', () => {
  @Component({
    imports: [KeanuTooltip],
    template: `
      <button type="button" class="keanu-icon-button" aria-label="Close message" keanuTooltip>×</button>
      <button type="button" class="keanu-icon-button" [kTooltip]="text()"><span class="keanu-visually-hidden">Filters</span></button>
    `,
  })
  class Host {
    readonly text = signal<string | null>('');
  }

  function render() {
    const fixture = TestBed.createComponent(Host);
    fixture.detectChanges();
    const [named, labelled] = [...(fixture.nativeElement as HTMLElement).querySelectorAll('button')] as HTMLButtonElement[];
    return { fixture, named: named!, labelled: labelled! };
  }

  afterEach(clearOverlays);

  it('shows the name of an icon button under it when the keyboard focuses it, and leaves on blur', async () => {
    const { named } = render();
    tabTo(named);
    await settle();
    expect(tooltips()).toEqual(['Close message']);
    // The button is named already: the tooltip shows the name and is not read a second time.
    expect(document.querySelector('.keanu-tooltip')?.getAttribute('aria-hidden')).toBe('true');
    named.blur();
    await settle();
    expect(tooltips()).toEqual([]);
  });

  it('shows the words the button holds for assistive technology when it has no label of its own', async () => {
    const { labelled } = render();
    tabTo(labelled);
    await settle();
    expect(tooltips()).toEqual(['Filters']);
  });

  it('shows on a mouse pointer that rests a moment, and goes a moment after the pointer leaves', async () => {
    const { named } = render();
    pointer('pointerenter', named);
    await settle();
    // A pointer passing over the control on its way elsewhere shows nothing.
    expect(tooltips()).toEqual([]);
    await rest();
    expect(tooltips()).toEqual(['Close message']);
    pointer('pointerleave', named);
    await new Promise((resolve) => setTimeout(resolve, 250));
    await settle();
    expect(tooltips()).toEqual([]);
  });

  it('stays while the pointer moves onto it, so it can be read', async () => {
    const { named } = render();
    pointer('pointerenter', named);
    await rest();
    pointer('pointerleave', named);
    pointer('pointerenter', document.querySelector('.keanu-tooltip')!);
    await new Promise((resolve) => setTimeout(resolve, 250));
    expect(tooltips()).toEqual(['Close message']);
  });

  it('shows nothing for a pointer that leaves before it rests', async () => {
    const { named } = render();
    pointer('pointerenter', named);
    await new Promise((resolve) => setTimeout(resolve, 100));
    pointer('pointerleave', named);
    await rest();
    expect(tooltips()).toEqual([]);
  });

  it('shows at once on the next control while one is showing, and only that one', async () => {
    const { named, labelled } = render();
    pointer('pointerenter', named);
    await rest();
    pointer('pointerleave', named);
    pointer('pointerenter', labelled);
    await settle();
    expect(tooltips()).toEqual(['Filters']);
  });

  it('shows at once on the keyboard focus', async () => {
    const { named } = render();
    tabTo(named);
    await settle();
    expect(tooltips()).toEqual(['Close message']);
  });

  it('shows on focus moved with the arrow keys, as in a toolbar or a menu', async () => {
    const { named } = render();
    document.body.dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowRight', bubbles: true }));
    named.focus();
    await settle();
    expect(tooltips()).toEqual(['Close message']);
  });

  it('shows nothing when a script gives the focus back after Escape, as a menu or a dialog does as it closes', async () => {
    const { named, labelled } = render();
    tabTo(named);
    named.blur();
    document.body.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }));
    named.focus();
    await settle();
    expect(tooltips()).toEqual([]);
    // Enter on the button of a dialog that closes it is no move of the focus either.
    named.blur();
    document.body.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', bubbles: true }));
    named.focus();
    await settle();
    expect(tooltips()).toEqual([]);
    // The next Tab shows it again.
    tabTo(labelled);
    await settle();
    expect(tooltips()).toEqual(['Filters']);
  });

  it('shows nothing when the focus follows a press of a pointer', async () => {
    const { named } = render();
    document.body.dispatchEvent(new KeyboardEvent('keydown', { key: 'Tab', bubbles: true }));
    document.body.dispatchEvent(new MouseEvent('mousedown', { bubbles: true, buttons: 1, detail: 1 }));
    named.focus();
    await settle();
    expect(tooltips()).toEqual([]);
  });

  it('is dismissed with Escape without moving the focus', async () => {
    const { named } = render();
    tabTo(named);
    await settle();
    document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }));
    await settle();
    expect(tooltips()).toEqual([]);
    expect(document.activeElement).toBe(named);
  });

  it('shows nothing when it is turned off with null', async () => {
    const { fixture, labelled } = render();
    fixture.componentInstance.text.set(null);
    fixture.detectChanges();
    tabTo(labelled);
    await settle();
    expect(tooltips()).toEqual([]);
  });
});
