import { ApplicationRef, Component, LOCALE_ID, signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import type { Icons } from '../variants/variants';
import { KeanuPager, type PagerLayout } from './pager';

@Component({
  imports: [KeanuPager],
  template: `
    <h2 #top tabindex="-1">Items</h2>
    <keanu-pager
      label="Pages of the items"
      [(page)]="page"
      [(size)]="size"
      [total]="total()"
      [sizes]="sizes()"
      [top]="top"
    />
  `,
})
class Host {
  readonly page = signal(0);
  readonly size = signal(25);
  readonly total = signal(143);
  readonly sizes = signal<readonly number[]>([10, 25, 50, 100]);
}

type State = Partial<{ page: number; size: number; total: number; sizes: readonly number[] }>;

async function render(state: State = {}) {
  TestBed.configureTestingModule({ providers: [{ provide: LOCALE_ID, useValue: 'en' }] });
  const fixture = TestBed.createComponent(Host);
  const host = fixture.componentInstance;
  if (state.page !== undefined) host.page.set(state.page);
  if (state.size !== undefined) host.size.set(state.size);
  if (state.total !== undefined) host.total.set(state.total);
  if (state.sizes !== undefined) host.sizes.set(state.sizes);
  await fixture.whenStable();
  const root = fixture.nativeElement as HTMLElement;
  const control = <T extends HTMLElement>(name: string) =>
    root.querySelector<T>('[data-pager="' + name + '"]');
  return {
    host,
    root,
    /** Changes what the list holds, as a new response does. */
    async set(next: State) {
      if (next.page !== undefined) host.page.set(next.page);
      if (next.size !== undefined) host.size.set(next.size);
      if (next.total !== undefined) host.total.set(next.total);
      await fixture.whenStable();
    },
    nav: () => root.querySelector('nav'),
    range: () => root.querySelector('.keanu-pager-range')?.textContent?.replace(/\s+/g, ' ').trim(),
    previous: () => control<HTMLButtonElement>('previous'),
    next: () => control<HTMLButtonElement>('next'),
    pageField: () => control<HTMLSelectElement | HTMLInputElement>('page'),
    sizeField: () => control<HTMLSelectElement>('size'),
    /** Chooses an option or types a value, as a reader does. */
    async enter(field: HTMLSelectElement | HTMLInputElement, value: string) {
      field.value = value;
      field.dispatchEvent(new Event('change', { bubbles: true }));
      await fixture.whenStable();
    },
    async click(button: HTMLButtonElement) {
      button.click();
      await fixture.whenStable();
    },
  };
}

describe('Pager', () => {
  it('stays out of the way while every result fits in the smallest page', async () => {
    const view = await render({ total: 10 });
    expect(view.nav()).toBeNull();
    await view.set({ total: 11 });
    expect(view.nav()).not.toBeNull();
  });

  it('shows on a later page even when the list is short, so the reader can go back', async () => {
    const view = await render({ total: 4, page: 1 });
    expect(view.nav()).not.toBeNull();
    expect(view.previous()!.disabled).toBe(false);
  });

  it('says which results are on the page and how many pages there are', async () => {
    const view = await render({ page: 1 });
    expect(view.nav()!.getAttribute('aria-label')).toBe("Pages of the items");
    expect(view.range()).toBe('26–50 of 143');
    const pages = view.pageField() as HTMLSelectElement;
    expect([...pages.options].map((option) => option.textContent.trim())).toEqual(['1', '2', '3', '4', '5', '6']);
    expect(pages.selectedOptions[0]!.textContent.trim()).toBe('2');
    expect(view.root.querySelector('.keanu-pager-of')!.textContent.trim()).toBe('of 6');
    expect(pages.labels[0]!.textContent).toContain('Page');
  });

  it('turns to the next and to the previous page', async () => {
    const view = await render({ page: 1 });
    await view.click(view.next()!);
    expect(view.host.page()).toBe(2);
    expect(view.range()).toBe('51–75 of 143');
    await view.click(view.previous()!);
    await view.click(view.previous()!);
    expect(view.host.page()).toBe(0);
    expect(view.previous()!.disabled).toBe(true);
    expect(view.next()!.disabled).toBe(false);
  });

  it('stops at the last page', async () => {
    const view = await render({ page: 5 });
    expect(view.range()).toBe('126–143 of 143');
    expect(view.next()!.disabled).toBe(true);
    expect(view.previous()!.disabled).toBe(false);
  });

  it('names the two arrows for a screen reader, and shows the name in a tooltip to a pointer and the keyboard', async () => {
    const view = await render({ page: 1 });
    expect(view.previous()!.getAttribute('aria-label')).toBe('Previous page');
    expect(view.next()!.getAttribute('aria-label')).toBe('Next page');
    expect(view.next()!.type).toBe('button');
    // The browser's own tooltip (title) shows to a pointer only, late: the package's shows on the focus too.
    expect(view.next()!.hasAttribute('title')).toBe(false);
    document.body.dispatchEvent(new KeyboardEvent('keydown', { key: 'Tab', bubbles: true }));
    view.next()!.focus();
    await TestBed.inject(ApplicationRef).whenStable();
    expect(document.querySelector('.keanu-tooltip')?.textContent?.trim()).toBe('Next page');
    document.querySelectorAll('.cdk-overlay-container').forEach((container) => (container.innerHTML = ''));
  });

  it('jumps to a page chosen from the list of pages', async () => {
    const view = await render();
    await view.enter(view.pageField()!, '5');
    expect(view.host.page()).toBe(4);
    expect(view.range()).toBe('101–125 of 143');
  });

  it('changes the results per page and keeps the first result of the page in view', async () => {
    const view = await render({ page: 2 });
    expect(view.range()).toBe('51–75 of 143');
    const sizes = view.sizeField()!;
    expect([...sizes.options].map((option) => option.value)).toEqual(['10', '25', '50', '100']);
    expect(sizes.value).toBe('25');
    expect(sizes.labels[0]!.textContent).toContain('Results per page');

    await view.enter(sizes, '10');
    expect(view.host.size()).toBe(10);
    expect(view.host.page()).toBe(5);
    expect(view.range()).toBe('51–60 of 143');

    await view.enter(view.sizeField()!, '100');
    expect(view.host.size()).toBe(100);
    expect(view.host.page()).toBe(0);
    expect(view.range()).toBe('1–100 of 143');
  });

  it('lists the size in use even when it is not one of the sizes offered', async () => {
    const view = await render({ size: 20 });
    expect([...view.sizeField()!.options].map((option) => option.value)).toEqual(['10', '20', '25', '50', '100']);
    expect(view.sizeField()!.value).toBe('20');
  });

  it('offers no size choice for a list with one size', async () => {
    const view = await render({ sizes: [] });
    expect(view.sizeField()).toBeNull();
    expect(view.next()).not.toBeNull();
    // Without a choice the pager shows only when there is a second page.
    await view.set({ total: 25 });
    expect(view.nav()).toBeNull();
  });

  it('keeps the size choice and drops the page controls when there is one page', async () => {
    const view = await render({ total: 18 });
    expect(view.range()).toBe('1–18 of 18');
    expect(view.sizeField()).not.toBeNull();
    expect(view.previous()).toBeNull();
    expect(view.next()).toBeNull();
    expect(view.pageField()).toBeNull();
  });

  it('counts a single result and an empty page plainly', async () => {
    const view = await render({ total: 126, page: 5 });
    expect(view.range()).toBe('126 of 126');
    // A page past the end (rows removed meanwhile): nothing on it, and the way back.
    await view.set({ page: 7 });
    expect(view.range()).toBe('0 of 126');
    expect(view.previous()!.disabled).toBe(false);
    expect(view.next()!.disabled).toBe(true);
    expect((view.pageField() as HTMLSelectElement).selectedOptions[0]!.textContent.trim()).toBe('8');
  });

  it('writes large counts as the reader does', async () => {
    const view = await render({ total: 12345, size: 100, sizes: [100] });
    expect(view.range()).toBe('1–100 of 12,345');
  });

  it('takes a typed page number once the list of pages would be too long', async () => {
    const view = await render({ total: 2500, size: 10 });
    const field = view.pageField() as HTMLInputElement;
    expect(field.tagName).toBe('INPUT');
    expect(field.type).toBe('number');
    expect(field.min).toBe('1');
    expect(field.max).toBe('250');
    expect(field.value).toBe('1');
    expect(view.root.querySelector('.keanu-pager-of')!.textContent.trim()).toBe('of 250');

    await view.enter(field, '200');
    expect(view.host.page()).toBe(199);

    // Past the end: the last page. Not a number: the page stays, and the field says so again.
    await view.enter(view.pageField()!, '999');
    expect(view.host.page()).toBe(249);
    await view.enter(view.pageField()!, '');
    expect(view.host.page()).toBe(249);
    expect(view.pageField()!.value).toBe('250');
    await view.enter(view.pageField()!, '0');
    expect(view.host.page()).toBe(0);
  });

  it('leaves the focus on a list the reader steps through with the keyboard', async () => {
    // On Windows and Linux an arrow key on a closed list changes it at once: the list of results follows, and the
    // focus stays for the next key.
    const view = await render();
    const key = (field: HTMLElement, name: string) =>
      field.dispatchEvent(new KeyboardEvent('keydown', { key: name, bubbles: true }));
    const sizes = view.sizeField()!;
    sizes.focus();
    key(sizes, 'ArrowDown');
    await view.enter(sizes, '50');
    expect(view.host.size()).toBe(50);
    expect(document.activeElement).toBe(sizes);
    key(sizes, 'ArrowDown');
    await view.enter(sizes, '100');
    expect(view.host.size()).toBe(100);
    expect(document.activeElement).toBe(sizes);

    const pages = view.pageField()!;
    pages.focus();
    key(pages, 'ArrowDown');
    await view.enter(pages, '2');
    expect(view.host.page()).toBe(1);
    expect(document.activeElement).toBe(pages);

    // The same list chosen with a pointer or a finger is one choice: reading starts again from the top.
    pages.dispatchEvent(new MouseEvent('pointerdown', { bubbles: true }));
    await view.enter(pages, '1');
    expect(document.activeElement).toBe(view.root.querySelector('h2'));
  });

  it.each([
    { key: '3' },
    { key: 'Tab' },
    { key: 'Tab', shiftKey: true },
  ])('allows the browser to handle $key in the numeric page field ($shiftKey)', async (key) => {
    const view = await render({ total: 2500, size: 10, page: 119 });
    const field = view.pageField()!;
    const event = new KeyboardEvent('keydown', { ...key, bubbles: true, cancelable: true });
    field.dispatchEvent(event);
    expect(event.defaultPrevented).toBe(false);
  });

  it('goes to the top for a page number confirmed with Enter, and stays for one stepped or left', async () => {
    const view = await render({ total: 2500, size: 10 });
    const top = view.root.querySelector('h2')!;
    const field = view.pageField() as HTMLInputElement;
    const key = (name: string) => field.dispatchEvent(new KeyboardEvent('keydown', { key: name, bubbles: true }));
    expect(field.getAttribute('enterkeyhint')).toBe('go');
    // No digits-only keypad: on an iPhone it has no key to confirm with.
    expect(field.hasAttribute('inputmode')).toBe(false);

    field.focus();
    key('ArrowUp');
    await view.enter(field, '2');
    expect(view.host.page()).toBe(1);
    expect(document.activeElement).toBe(field);

    key('7');
    await view.enter(field, '7');
    expect(view.host.page()).toBe(6);
    expect(document.activeElement).toBe(field);

    key('Enter');
    await view.enter(field, '200');
    expect(view.host.page()).toBe(199);
    expect(document.activeElement).toBe(top);
  });

  it('moves the focus to the top of the list on a page turn and on a new size', async () => {
    const view = await render();
    const top = view.root.querySelector('h2')!;
    const scrolled = vi.fn();
    top.scrollIntoView = scrolled;
    await view.click(view.next()!);
    expect(document.activeElement).toBe(top);
    expect(scrolled).toHaveBeenCalledWith({ block: 'nearest' });
    view.sizeField()!.focus();
    await view.enter(view.sizeField()!, '50');
    expect(document.activeElement).toBe(top);
    expect(scrolled).toHaveBeenCalledTimes(2);
  });
});

describe('Pager variants', () => {
  @Component({
    imports: [KeanuPager],
    template: `<keanu-pager
      label="Pages of the items"
      [(page)]="page"
      [(size)]="size"
      [total]="143"
      [sizes]="[10, 25, 50]"
      [layout]="layout()"
      [icons]="icons()"
      density="comfortable"
    />`,
  })
  class Variants {
    readonly page = signal(1);
    readonly size = signal(25);
    readonly layout = signal<PagerLayout>('full');
    readonly icons = signal<Icons | undefined>(undefined);
  }

  beforeEach(() => TestBed.configureTestingModule({ providers: [{ provide: LOCALE_ID, useValue: 'en' }] }));

  function variants(state: { layout?: PagerLayout; icons?: Icons }) {
    const fixture = TestBed.createComponent(Variants);
    if (state.layout) fixture.componentInstance.layout.set(state.layout);
    if (state.icons) fixture.componentInstance.icons.set(state.icons);
    fixture.detectChanges();
    const root = fixture.nativeElement as HTMLElement;
    const arrow = (name: string) => {
      const button = root.querySelector<HTMLButtonElement>(`[data-pager="${name}"]`)!;
      return {
        icon: button.querySelector('svg')?.getAttribute('data-icon') ?? null,
        words: button.querySelector('.keanu-pager-word')?.textContent?.trim() ?? null,
        name: button.getAttribute('aria-label'),
      };
    };
    return { fixture, root, arrow, pager: root.querySelector('keanu-pager')! };
  }

  it('offers the size, any page and the arrows by default; previous and next only when minimal, still with the range', () => {
    const full = variants({});
    expect(full.pager.getAttribute('data-layout')).toBe('full');
    expect(full.root.querySelector('[data-pager=size]')).not.toBeNull();
    expect(full.root.querySelector('[data-pager=page]')).not.toBeNull();
    const minimal = variants({ layout: 'minimal' });
    expect(minimal.pager.getAttribute('data-layout')).toBe('minimal');
    expect(minimal.root.querySelector('[data-pager=size]')).toBeNull();
    expect(minimal.root.querySelector('[data-pager=page]')).toBeNull();
    expect(minimal.root.querySelector('.keanu-pager-range')?.textContent?.trim()).toBe('26–50 of 143');
    expect([...minimal.root.querySelectorAll('button')].map((button) => button.getAttribute('data-pager'))).toEqual(['previous', 'next']);
  });

  it('draws arrows by default, arrows and words with icons="leading", and words alone with icons="none"', () => {
    expect(variants({}).arrow('next')).toEqual({ icon: 'chevron-right', words: null, name: 'Next page' });
    expect(variants({ icons: 'leading' }).arrow('previous')).toEqual({ icon: 'chevron-left', words: 'Previous', name: 'Previous page' });
    expect(variants({ icons: 'none' }).arrow('next')).toEqual({ icon: null, words: 'Next', name: 'Next page' });
  });

  it('takes a density for its spacing', () => {
    expect(variants({}).pager.getAttribute('data-keanu-density')).toBe('comfortable');
  });
});
