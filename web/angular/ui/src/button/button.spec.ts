import { ApplicationRef, Component, signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';

import { KeanuPageHeader } from '../layout/page-header';
import { clearOverlays } from '../testing/overlays';
import type { Icons } from '../variants/variants';
import { KeanuButton } from './button';

@Component({
  imports: [KeanuButton],
  template: `
    <button kButton variant="primary" icon="add">New project</button>
    <a kButton href="#help" class="help" [variant]="variant()">Help</a>
    <button kButton type="button" disabled>Save</button>
    <button keanuButton class="keanu-button-danger">Delete</button>
  `,
})
class Host {
  readonly variant = signal<'primary' | 'secondary' | 'plain' | 'danger'>('plain');
}

describe('KeanuButton variants', () => {
  it('styles a native button and keeps the projected label, icon and default form behaviour', () => {
    const fixture = TestBed.createComponent(Host);
    fixture.detectChanges();
    const root = fixture.nativeElement as HTMLElement;
    const add = root.querySelector('button')!;
    expect(add.classList).toContain('keanu-button-primary');
    expect(add.type).toBe('submit');
    expect(add.querySelector('svg')?.getAttribute('data-icon')).toBe('add');
    expect(add.querySelector('.keanu-button-label')?.textContent).toBe('New project');
    const save = root.querySelector<HTMLButtonElement>('button[disabled]')!;
    expect(save.classList).toContain('keanu-button');
    expect(save.matches('.keanu-button-primary, .keanu-button-danger, .keanu-button-plain')).toBe(false);
    expect(root.querySelector('button[keanuButton]')?.classList).toContain('keanu-button-danger');
  });

  it('changes variants without stale modifiers or losing link semantics and application classes', () => {
    const fixture = TestBed.createComponent(Host);
    const root = fixture.nativeElement as HTMLElement;
    for (const variant of ['plain', 'danger', 'primary', 'secondary'] as const) {
      fixture.componentInstance.variant.set(variant);
      fixture.detectChanges();
      const link = root.querySelector('a')!;
      expect(link.hash).toBe('#help');
      expect(link.classList).toContain('help');
      expect(link.classList).toContain('keanu-button');
      expect([...link.classList].filter(name => /^keanu-button-(plain|primary|danger)$/.test(name)))
        .toEqual(variant === 'secondary' ? [] : ['keanu-button-' + variant]);
    }
  });
});

/** What the reader sees of the tooltips: the text of each one shown. */
const tooltips = () => [...document.querySelectorAll<HTMLElement>('.keanu-tooltip')].map((tip) => tip.textContent?.trim());

/** Focus as the keyboard gives it: a key pressed first, so the focus is seen as the keyboard's. */
function tabTo(element: HTMLElement): void {
  document.body.dispatchEvent(new KeyboardEvent('keydown', { key: 'Tab', bubbles: true }));
  element.focus();
}

const settle = () => TestBed.inject(ApplicationRef).whenStable();

describe('KeanuButton', () => {
  @Component({
    imports: [KeanuButton, KeanuPageHeader],
    template: `
      <button type="button" kButton id="plain">Save</button>
      <button type="button" kButton id="button" variant="primary" icon="add" [icons]="icons()">New project</button>
      <keanu-page-header title="Projects" [icons]="header()">
        <button type="button" kButton id="action" icon="filter">Filters</button>
        <button type="button" kButton id="worded" icon="add" icons="leading">Add</button>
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
