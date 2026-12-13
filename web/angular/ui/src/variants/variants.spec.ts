import { ApplicationRef, Component, signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { tokens } from '@keanui/design';

import { KeanuButton } from '../button/button';
import { KeanuPageHeader } from '../layout/page-header';
import { KeanuSheets } from '../sheet/sheets';
import { clearOverlays, onPhone } from '../testing/overlays';
import { KeanuDensity } from './density';
import { KeanuTooltip } from './tooltip';
import { KEANU_UI_OPTIONS, provideKeanuUi, type Icons } from './variants';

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
      <button type="button" class="keanu-icon-button" [keanuTooltip]="text()"><span class="keanu-visually-hidden">Filters</span></button>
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

describe('KeanuDensity', () => {
  @Component({
    imports: [KeanuDensity],
    template: `
      <div keanuDensity id="brand"></div>
      <section [keanuDensity]="density()" id="region">
        <div keanuDensity id="inner"></div>
        <div keanuDensity="comfortable" id="own"></div>
      </section>
    `,
  })
  class Host {
    readonly density = signal<'compact' | 'standard' | 'comfortable' | undefined>('compact');
  }

  function render() {
    const fixture = TestBed.createComponent(Host);
    fixture.detectChanges();
    const root = fixture.nativeElement as HTMLElement;
    const read = (id: string) => {
      const element = root.querySelector<HTMLElement>(`#${id}`)!;
      return {
        density: element.getAttribute('data-keanu-density'),
        block: element.style.getPropertyValue('--keanu-control-padding-block'),
        inline: element.style.getPropertyValue('--keanu-control-padding-inline'),
        gap: element.style.getPropertyValue('--keanu-gap'),
        row: element.style.getPropertyValue('--keanu-row-height'),
      };
    };
    return { fixture, read };
  }

  it('leaves the density of the brand where none is chosen', () => {
    expect(render().read('brand')).toEqual({ density: null, block: '', inline: '', gap: '', row: '' });
  });

  it('sets the sizes of a density of @keanui/design on its region, for the controls inside', () => {
    const compact = tokens.density.compact;
    expect(render().read('region')).toEqual({
      density: 'compact',
      block: `${compact.controlPaddingBlock}px`,
      inline: `${compact.controlPaddingInline}px`,
      gap: `${compact.gap}px`,
      row: `${compact.rowHeight}px`,
    });
  });

  it('passes its density to what is inside, which may choose its own', () => {
    const { read, fixture } = render();
    expect(read('inner').density).toBe('compact');
    expect(read('own').density).toBe('comfortable');
    fixture.componentInstance.density.set(undefined);
    fixture.detectChanges();
    expect([read('region').density, read('inner').density]).toEqual([null, null]);
  });

  it('never makes a target smaller than 44 px: no density has a row under it', () => {
    for (const density of Object.values(tokens.density)) expect(density.rowHeight).toBeGreaterThanOrEqual(tokens.targetSize);
  });
});

describe('KeanuButton', () => {
  @Component({
    imports: [KeanuButton, KeanuPageHeader],
    template: `
      <button type="button" keanuButton id="plain">Save</button>
      <button type="button" keanuButton id="button" class="keanu-button-primary" icon="add" [icons]="icons()">New project</button>
      <keanu-page-header title="Projects" [icons]="header()">
        <button type="button" keanuButton id="action" icon="filter">Filters</button>
        <button type="button" keanuButton id="worded" icon="add" icons="leading">Add</button>
      </keanu-page-header>
    `,
  })
  class Host {
    readonly icons = signal<Icons | undefined>(undefined);
    readonly header = signal<Icons | undefined>(undefined);
  }

  function render() {
    const fixture = TestBed.createComponent(Host);
    fixture.detectChanges();
    const root = fixture.nativeElement as HTMLElement;
    const read = (id: string) => {
      const button = root.querySelector<HTMLButtonElement>(`#${id}`)!;
      const label = button.querySelector('.keanu-button-label')!;
      return {
        button,
        icon: button.querySelector('svg')?.getAttribute('data-icon') ?? null,
        hidden: label.classList.contains('keanu-visually-hidden'),
        label: label.textContent?.trim(),
        only: button.classList.contains('keanu-button-icon-only'),
      };
    };
    return { fixture, read };
  }

  afterEach(clearOverlays);

  it('is a button of the set, with its icon leading its words', () => {
    const { read } = render();
    const button = read('button');
    expect(button.button.classList).toContain('keanu-button');
    expect(button.button.classList).toContain('keanu-button-primary');
    expect(button).toMatchObject({ icon: 'add', hidden: false, label: 'New project', only: false });
    expect(button.button.querySelector('svg')?.getAttribute('aria-hidden')).toBe('true');
    expect(read('plain')).toMatchObject({ icon: null, hidden: false, label: 'Save' });
  });

  it('drops its icon with icons="none"', () => {
    const { fixture, read } = render();
    fixture.componentInstance.icons.set('none');
    fixture.detectChanges();
    expect(read('button')).toMatchObject({ icon: null, hidden: false, only: false });
  });

  it('shows only its icon with icons="only", keeps its words as its name, and shows them in a tooltip on focus', async () => {
    const { fixture, read } = render();
    fixture.componentInstance.icons.set('only');
    fixture.detectChanges();
    const button = read('button');
    expect(button).toMatchObject({ icon: 'add', hidden: true, label: 'New project', only: true });
    tabTo(button.button);
    await settle();
    expect(tooltips()).toEqual(['New project']);
  });

  it('shows no tooltip while its words are shown', async () => {
    const { read } = render();
    tabTo(read('button').button);
    await settle();
    expect(tooltips()).toEqual([]);
  });

  it('keeps its words when it has no icon to show in their place', () => {
    const { fixture, read } = render();
    fixture.componentInstance.icons.set('only');
    fixture.detectChanges();
    expect(read('plain')).toMatchObject({ hidden: false, only: false });
  });

  it('takes the icons of the page header it is an action of, unless it chooses its own', () => {
    const { fixture, read } = render();
    fixture.componentInstance.header.set('only');
    fixture.detectChanges();
    expect(read('action')).toMatchObject({ icon: 'filter', hidden: true, only: true });
    expect(read('worded')).toMatchObject({ icon: 'add', hidden: false, only: false });
  });
});

describe('provideKeanuUi', () => {
  @Component({
    imports: [KeanuButton, KeanuPageHeader],
    template: `
      <keanu-page-header title="Projects"><button type="button" keanuButton icon="add">New project</button></keanu-page-header>
      <button type="button" keanuButton icon="filter" icons="leading" density="comfortable">Filters</button>
    `,
  })
  class Host {}

  beforeEach(() => onPhone(false));
  afterEach(clearOverlays);

  it('has no default of its own: every component keeps its own', () => {
    expect(TestBed.inject(KEANU_UI_OPTIONS)).toEqual({});
  });

  it('sets the density, the icons and the width every component takes unless it is given its own', async () => {
    TestBed.configureTestingModule({ providers: [provideKeanuUi({ density: 'compact', icons: 'only', width: 'wide' })] });
    const fixture = TestBed.createComponent(Host);
    fixture.detectChanges();
    const root = fixture.nativeElement as HTMLElement;
    const [action, own] = [...root.querySelectorAll('button')];
    expect(root.querySelector('keanu-page-header')?.getAttribute('data-keanu-density')).toBe('compact');
    expect(action?.classList).toContain('keanu-button-icon-only');
    expect([own?.classList.contains('keanu-button-icon-only'), own?.getAttribute('data-keanu-density')]).toEqual([false, 'comfortable']);

    TestBed.inject(KeanuSheets).openDialog(Host, {});
    await settle();
    expect(document.querySelector<HTMLElement>('.cdk-overlay-pane.keanu-dialog')?.style.width).toBe('720px');
  });
});

describe('the entry point', () => {
  it('exports the variants, the button, the tooltip and the provider', async () => {
    const api = await import('../public-api');
    expect(Object.keys(api)).toEqual(
      expect.arrayContaining(['KeanuButton', 'KeanuDensity', 'KeanuTooltip', 'KEANU_UI_OPTIONS', 'provideKeanuUi', 'WIDTHS', 'ICONS']),
    );
  });
});
