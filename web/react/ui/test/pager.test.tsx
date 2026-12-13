// The pager, ported from web/angular/ui/src/pagination/pager.spec.ts.
import { act, fireEvent } from '@testing-library/react';
import { useEffect, useState } from 'react';
import { afterEach, describe, expect, it, vi } from 'vitest';

import { type Density, type Icons, Pager, type PagerLayout } from '../src/index.ts';
import { clearOverlays, renderWithUi } from '../src/testing/index.ts';

afterEach(clearOverlays);

type State = Partial<{ page: number; size: number; total: number; sizes: readonly number[] }>;

/** The list around the pager: it holds the page and the size, as a screen does. */
function Host({ initial, onState, bind }: { readonly initial: Required<State>; readonly onState: (state: { page: number; size: number }) => void; readonly bind: (set: (page: number) => void) => void }) {
  const [page, setPage] = useState(initial.page);
  const [size, setSize] = useState(initial.size);
  const [top, setTop] = useState<HTMLElement | null>(null);
  useEffect(() => onState({ page, size }), [onState, page, size]);
  useEffect(() => bind(setPage), [bind]);
  return (
    <>
      <h2 ref={setTop} tabIndex={-1}>
        Items
      </h2>
      <Pager label="Pages of the items" page={page} onPageChange={setPage} size={size} onSizeChange={setSize} total={initial.total} sizes={initial.sizes} top={top} />
    </>
  );
}

function render(state: State = {}) {
  const current = { page: 0, size: 25 };
  let setPage: (page: number) => void = () => undefined;
  const onState = (next: { page: number; size: number }) => void Object.assign(current, next);
  const bind = (set: (page: number) => void) => void (setPage = set);
  const initial = { page: 0, size: 25, total: 143, sizes: [10, 25, 50, 100], ...state };
  const result = renderWithUi(<Host initial={initial} onState={onState} bind={bind} />);
  const root = result.container;
  const control = <T extends HTMLElement>(name: string) => root.querySelector<T>(`[data-pager="${name}"]`);
  return {
    root,
    current,
    /** Changes what the list holds, as a new response does. */
    set(next: State) {
      if (next.page !== undefined) act(() => setPage(next.page!));
      result.rerender(<Host initial={{ ...initial, ...next }} onState={onState} bind={bind} />);
    },
    nav: () => root.querySelector('nav'),
    range: () => root.querySelector('.keanu-pager-range')?.textContent?.replace(/\s+/g, ' ').trim(),
    previous: () => control<HTMLButtonElement>('previous'),
    next: () => control<HTMLButtonElement>('next'),
    pageField: () => control<HTMLSelectElement | HTMLInputElement>('page'),
    sizeField: () => control<HTMLSelectElement>('size'),
    /** Chooses an option or types a value, as a reader does: the browser's `change` event. */
    enter(field: HTMLSelectElement | HTMLInputElement, value: string) {
      act(() => {
        field.value = value;
        field.dispatchEvent(new Event('change', { bubbles: true }));
      });
    },
    click(button: HTMLButtonElement) {
      act(() => button.click());
    },
  };
}

const key = (field: HTMLElement, name: string) => act(() => void field.dispatchEvent(new KeyboardEvent('keydown', { key: name, bubbles: true })));

describe('Pager', () => {
  it('stays out of the way while every result fits in the smallest page', () => {
    const view = render({ total: 10 });
    expect(view.nav()).toBeNull();
    view.set({ total: 11 });
    expect(view.nav()).not.toBeNull();
  });

  it('shows on a later page even when the list is short, so the reader can go back', () => {
    const view = render({ total: 4, page: 1 });
    expect(view.nav()).not.toBeNull();
    expect(view.previous()!.disabled).toBe(false);
  });

  it('says which results are on the page and how many pages there are', () => {
    const view = render({ page: 1 });
    expect(view.root.firstElementChild?.nextElementSibling?.getAttribute('class')).toBe('keanu-pager');
    expect(view.nav()!.getAttribute('aria-label')).toBe('Pages of the items');
    expect(view.nav()!.getAttribute('class')).toBe('keanu-pager-nav');
    expect(view.range()).toBe('26–50 of 143');
    const pages = view.pageField() as HTMLSelectElement;
    expect([...pages.options].map((option) => option.textContent.trim())).toEqual(['1', '2', '3', '4', '5', '6']);
    expect(pages.selectedOptions[0]!.textContent.trim()).toBe('2');
    expect(view.root.querySelector('.keanu-pager-of')!.textContent.trim()).toBe('of 6');
    expect(pages.labels[0]!.textContent).toContain('Page');
  });

  it('turns to the next and to the previous page', () => {
    const view = render({ page: 1 });
    view.click(view.next()!);
    expect(view.current.page).toBe(2);
    expect(view.range()).toBe('51–75 of 143');
    view.click(view.previous()!);
    view.click(view.previous()!);
    expect(view.current.page).toBe(0);
    expect(view.previous()!.disabled).toBe(true);
    expect(view.next()!.disabled).toBe(false);
  });

  it('stops at the last page', () => {
    const view = render({ page: 5 });
    expect(view.range()).toBe('126–143 of 143');
    expect(view.next()!.disabled).toBe(true);
    expect(view.previous()!.disabled).toBe(false);
  });

  it('names the two arrows for a screen reader, and shows the name in a tooltip to a pointer and the keyboard', () => {
    const view = render({ page: 1 });
    expect(view.previous()!.getAttribute('aria-label')).toBe('Previous page');
    expect(view.next()!.getAttribute('aria-label')).toBe('Next page');
    expect(view.next()!.type).toBe('button');
    expect(view.next()!.getAttribute('class')).toBe('keanu-pager-next keanu-icon-button');
    // The browser's own tooltip (title) shows to a pointer only, late: the package's shows on the focus too.
    expect(view.next()!.hasAttribute('title')).toBe(false);
    act(() => void document.body.dispatchEvent(new KeyboardEvent('keydown', { key: 'Tab', bubbles: true })));
    act(() => view.next()!.focus());
    expect(document.querySelector('.keanu-tooltip')?.textContent?.trim()).toBe('Next page');
  });

  it('jumps to a page chosen from the list of pages', () => {
    const view = render();
    view.enter(view.pageField()!, '5');
    expect(view.current.page).toBe(4);
    expect(view.range()).toBe('101–125 of 143');
  });

  it('changes the results per page and keeps the first result of the page in view', () => {
    const view = render({ page: 2 });
    expect(view.range()).toBe('51–75 of 143');
    const sizes = view.sizeField()!;
    expect([...sizes.options].map((option) => option.value)).toEqual(['10', '25', '50', '100']);
    expect(sizes.value).toBe('25');
    expect(sizes.labels[0]!.textContent).toContain('Results per page');

    view.enter(sizes, '10');
    expect(view.current.size).toBe(10);
    expect(view.current.page).toBe(5);
    expect(view.range()).toBe('51–60 of 143');

    view.enter(view.sizeField()!, '100');
    expect(view.current.size).toBe(100);
    expect(view.current.page).toBe(0);
    expect(view.range()).toBe('1–100 of 143');
  });

  it('lists the size in use even when it is not one of the sizes offered', () => {
    const view = render({ size: 20 });
    expect([...view.sizeField()!.options].map((option) => option.value)).toEqual(['10', '20', '25', '50', '100']);
    expect(view.sizeField()!.value).toBe('20');
  });

  it('offers no size choice for a list with one size', () => {
    const view = render({ sizes: [] });
    expect(view.sizeField()).toBeNull();
    expect(view.next()).not.toBeNull();
    // Without a choice the pager shows only when there is a second page.
    view.set({ total: 25 });
    expect(view.nav()).toBeNull();
  });

  it('keeps the size choice and drops the page controls when there is one page', () => {
    const view = render({ total: 18 });
    expect(view.range()).toBe('1–18 of 18');
    expect(view.sizeField()).not.toBeNull();
    expect(view.previous()).toBeNull();
    expect(view.next()).toBeNull();
    expect(view.pageField()).toBeNull();
  });

  it('counts a single result and an empty page plainly', () => {
    const view = render({ total: 126, page: 5 });
    expect(view.range()).toBe('126 of 126');
    // A page past the end (rows removed meanwhile): nothing on it, and the way back.
    view.set({ page: 7 });
    expect(view.range()).toBe('0 of 126');
    expect(view.previous()!.disabled).toBe(false);
    expect(view.next()!.disabled).toBe(true);
    expect((view.pageField() as HTMLSelectElement).selectedOptions[0]!.textContent.trim()).toBe('8');
  });

  it('writes large counts as the reader does', () => {
    const view = render({ total: 12345, size: 100, sizes: [100] });
    expect(view.range()).toBe('1–100 of 12,345');
  });

  it('takes a typed page number once the list of pages would be too long', () => {
    const view = render({ total: 2500, size: 10 });
    const field = view.pageField() as HTMLInputElement;
    expect(field.tagName).toBe('INPUT');
    expect(field.type).toBe('number');
    expect(field.min).toBe('1');
    expect(field.max).toBe('250');
    expect(field.value).toBe('1');
    expect(view.root.querySelector('.keanu-pager-of')!.textContent.trim()).toBe('of 250');

    view.enter(field, '200');
    expect(view.current.page).toBe(199);

    // Past the end: the last page. Not a number: the page stays, and the field says so again.
    view.enter(view.pageField()!, '999');
    expect(view.current.page).toBe(249);
    view.enter(view.pageField()!, '');
    expect(view.current.page).toBe(249);
    expect(view.pageField()!.value).toBe('250');
    view.enter(view.pageField()!, '0');
    expect(view.current.page).toBe(0);
  });

  it('does not take a page while it is typed, only once the field is left or confirmed', () => {
    const view = render({ total: 2500, size: 10 });
    const field = view.pageField() as HTMLInputElement;
    fireEvent.input(field, { target: { value: '2' } });
    expect(view.current.page).toBe(0);
  });

  it('leaves the focus on a list the reader steps through with the keyboard', () => {
    // On Windows and Linux an arrow key on a closed list changes it at once: the list of results follows, and the
    // focus stays for the next key.
    const view = render();
    const sizes = view.sizeField()!;
    act(() => sizes.focus());
    key(sizes, 'ArrowDown');
    view.enter(sizes, '50');
    expect(view.current.size).toBe(50);
    expect(document.activeElement).toBe(sizes);
    key(sizes, 'ArrowDown');
    view.enter(sizes, '100');
    expect(view.current.size).toBe(100);
    expect(document.activeElement).toBe(sizes);

    const pages = view.pageField()!;
    act(() => pages.focus());
    key(pages, 'ArrowDown');
    view.enter(pages, '2');
    expect(view.current.page).toBe(1);
    expect(document.activeElement).toBe(pages);

    // The same list chosen with a pointer or a finger is one choice: reading starts again from the top.
    act(() => void pages.dispatchEvent(new MouseEvent('pointerdown', { bubbles: true })));
    view.enter(pages, '1');
    expect(document.activeElement).toBe(view.root.querySelector('h2'));
  });

  it('goes to the top for a page number confirmed with Enter, and stays for one stepped or left', () => {
    const view = render({ total: 2500, size: 10 });
    const top = view.root.querySelector('h2')!;
    const field = view.pageField() as HTMLInputElement;
    expect(field.getAttribute('enterkeyhint')).toBe('go');
    // No digits-only keypad: on an iPhone it has no key to confirm with.
    expect(field.hasAttribute('inputmode')).toBe(false);

    act(() => field.focus());
    key(field, 'ArrowUp');
    view.enter(field, '2');
    expect(view.current.page).toBe(1);
    expect(document.activeElement).toBe(field);

    key(field, '7');
    view.enter(field, '7');
    expect(view.current.page).toBe(6);
    expect(document.activeElement).toBe(field);

    key(field, 'Enter');
    view.enter(field, '200');
    expect(view.current.page).toBe(199);
    expect(document.activeElement).toBe(top);
  });

  it('moves the focus to the top of the list on a page turn and on a new size', () => {
    const view = render();
    const top = view.root.querySelector('h2')!;
    const scrolled = vi.fn();
    top.scrollIntoView = scrolled;
    view.click(view.next()!);
    expect(document.activeElement).toBe(top);
    expect(scrolled).toHaveBeenCalledWith({ block: 'nearest' });
    act(() => view.sizeField()!.focus());
    view.enter(view.sizeField()!, '50');
    expect(document.activeElement).toBe(top);
    expect(scrolled).toHaveBeenCalledTimes(2);
  });

  it('writes its range in the digits of the locale', () => {
    const { container } = renderWithUi(<Pager label="Pages" page={0} onPageChange={() => undefined} size={10} total={12345} />, { locale: 'it' });
    expect(container.querySelector('.keanu-pager-range')?.textContent?.trim()).toBe('1–10 di 12.345');
  });
});

describe('Pager variants', () => {
  function variants(state: { layout?: PagerLayout; icons?: Icons; density?: Density }) {
    const { container } = renderWithUi(
      <Pager
        label="Pages of the items"
        page={1}
        onPageChange={() => undefined}
        size={25}
        onSizeChange={() => undefined}
        total={143}
        sizes={[10, 25, 50]}
        layout={state.layout}
        icons={state.icons}
        density={state.density ?? 'comfortable'}
      />,
    );
    const arrow = (name: string) => {
      const button = container.querySelector<HTMLButtonElement>(`[data-pager="${name}"]`)!;
      return {
        icon: button.querySelector('svg')?.getAttribute('data-icon') ?? null,
        words: button.querySelector('.keanu-pager-word')?.textContent?.trim() ?? null,
        name: button.getAttribute('aria-label'),
      };
    };
    return { root: container, arrow, pager: container.querySelector('keanu-pager')! };
  }

  it('offers the size, any page and the arrows by default; previous and next only when minimal, still with the range', () => {
    const full = variants({});
    expect(full.pager.getAttribute('data-layout')).toBe('full');
    expect(full.root.querySelector('[data-pager=size]')).not.toBeNull();
    expect(full.root.querySelector('[data-pager=page]')).not.toBeNull();
    clearOverlays();
    const minimal = variants({ layout: 'minimal' });
    expect(minimal.pager.getAttribute('data-layout')).toBe('minimal');
    expect(minimal.root.querySelector('[data-pager=size]')).toBeNull();
    expect(minimal.root.querySelector('[data-pager=page]')).toBeNull();
    expect(minimal.root.querySelector('.keanu-pager-range')?.textContent?.trim()).toBe('26–50 of 143');
    expect([...minimal.root.querySelectorAll('button')].map((button) => button.getAttribute('data-pager'))).toEqual(['previous', 'next']);
  });

  it('draws arrows by default, arrows and words with icons="leading", and words alone with icons="none"', () => {
    expect(variants({}).arrow('next')).toEqual({ icon: 'chevron-right', words: null, name: 'Next page' });
    clearOverlays();
    expect(variants({ icons: 'leading' }).arrow('previous')).toEqual({ icon: 'chevron-left', words: 'Previous', name: 'Previous page' });
    clearOverlays();
    expect(variants({ icons: 'none' }).arrow('next')).toEqual({ icon: null, words: 'Next', name: 'Next page' });
  });

  it('takes a density for its spacing', () => {
    expect(variants({}).pager.getAttribute('data-keanu-density')).toBe('comfortable');
  });
});
