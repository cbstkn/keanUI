// The layout, ported from web/angular/ui/src/layout/*.spec.ts: the page header, the phone fold and the scroll row.
import { act, fireEvent, screen } from '@testing-library/react';
import { createRef } from 'react';
import { afterEach, describe, expect, it, vi } from 'vitest';

import { PageHeader, type PageHeaderHandle, type PageHeaderLayout } from '../src/layout/page-header.tsx';
import { PhoneFold } from '../src/layout/phone-fold.tsx';
import { ScrollRow } from '../src/layout/scroll-row.tsx';
import { clearOverlays, onPhone, renderWithUi } from '../src/testing/index.ts';

afterEach(clearOverlays);

describe('PageHeader', () => {
  function render(ref = createRef<PageHeaderHandle>()) {
    const result = renderWithUi(
      <PageHeader title="Projects" context="North / Sample" description="Every project of the team." ref={ref}>
        <button type="button">New project</button>
      </PageHeader>,
    );
    return { ...result, root: result.container, ref };
  }

  it('shows the title as the heading of the page, its context above and the actions beside it', () => {
    const { root } = render();
    expect(root.querySelector('h1')?.textContent).toBe('Projects');
    expect(root.querySelector('.keanu-page-header-context')?.textContent).toBe('North / Sample');
    expect(root.querySelector('.keanu-page-header-description')?.textContent).toBe('Every project of the team.');
    expect(root.querySelector('.keanu-page-header-actions button')?.textContent).toBe('New project');
  });

  it('is the element of the Angular header, part by part', () => {
    const { root } = render();
    const host = root.firstElementChild!;
    expect(host.tagName).toBe('KEANU-PAGE-HEADER');
    expect([host.getAttribute('class'), host.getAttribute('data-layout'), host.hasAttribute('data-phone-details')]).toEqual(['keanu-page-header', 'inline', false]);
    const outline = (element: Element): string =>
      `${element.tagName.toLowerCase()}.${element.getAttribute('class')}${element.children.length ? `(${[...element.children].map(outline).join(' ')})` : ''}`;
    expect(outline(host.firstElementChild!)).toBe(
      'header.keanu-page-header-row(div.keanu-page-header-heading(p.keanu-page-header-context h1.keanu-page-header-title) div.keanu-page-header-actions(button.null) p.keanu-page-header-description)',
    );
  });

  it('stands for the start of the page: its title takes the focus and comes into view', () => {
    const { root, ref } = render();
    const title = root.querySelector('h1')!;
    const scrolled = vi.fn();
    title.scrollIntoView = scrolled;

    ref.current!.scrollIntoView({ block: 'nearest' });
    act(() => ref.current!.focus({ preventScroll: true }));
    expect(scrolled).toHaveBeenCalledWith({ block: 'nearest' });
    expect(document.activeElement).toBe(title);
    // Reachable by a script only: the title is not a stop for the Tab key.
    expect(title.tabIndex).toBe(-1);
  });

  it('leaves out the context and the description it was not given', () => {
    const { container } = renderWithUi(<PageHeader title="Projects" />);
    expect(container.querySelector('.keanu-page-header-context')).toBeNull();
    expect(container.querySelector('.keanu-page-header-description')).toBeNull();
    expect(container.querySelector('.keanu-page-header-actions')?.childNodes).toHaveLength(0);
  });
});

describe('PageHeader variants', () => {
  function Variants({ layout }: { layout?: PageHeaderLayout }) {
    return (
      <PageHeader title="Projects" layout={layout} density="compact">
        <button type="button">New</button>
      </PageHeader>
    );
  }

  it('puts the actions beside the title by default, and under it when stacked', () => {
    const { container, rerender } = renderWithUi(<Variants />);
    const header = container.querySelector('keanu-page-header')!;
    expect(header.getAttribute('data-layout')).toBe('inline');
    rerender(<Variants layout="stacked" />);
    expect(header.getAttribute('data-layout')).toBe('stacked');
  });

  it('takes a density for its spacing and its actions', () => {
    const { container } = renderWithUi(<Variants />);
    expect(container.querySelector('keanu-page-header')?.getAttribute('data-keanu-density')).toBe('compact');
  });
});

describe('PageHeader on a phone', () => {
  it('leaves its context and description to a screen reader on a phone, unless asked to keep them shown', () => {
    const header = (details: boolean) => <PageHeader title="Projects" context="North" description="Every project." phoneDetails={details} />;
    const { container, rerender } = renderWithUi(header(false));
    const host = container.querySelector('keanu-page-header')!;
    expect(host.hasAttribute('data-phone-details')).toBe(false);
    rerender(header(true));
    expect(host.getAttribute('data-phone-details')).toBe('');
    expect(host.querySelector('.keanu-page-header-context')?.textContent).toBe('North');
  });
});

describe('PhoneFold', () => {
  function render(phone: boolean) {
    onPhone(phone);
    const result = renderWithUi(
      <PhoneFold>
        <summary>Filters</summary>
        <p>State</p>
      </PhoneFold>,
    );
    return { details: result.container.querySelector('details')!, turn: (toPhone: boolean) => act(() => onPhone(toPhone)) };
  }

  it('is a disclosure', () => {
    expect(render(true).details.tagName).toBe('DETAILS');
  });

  it('starts folded on a phone', () => {
    expect(render(true).details.open).toBe(false);
  });

  it('is open on a wider screen', () => {
    expect(render(false).details.open).toBe(true);
  });

  it('opens when the phone turns on its side, where its summary may not be shown', () => {
    const { details, turn } = render(true);
    turn(false);
    expect(details.open).toBe(true);
  });

  it('never closes what is open: a window narrowed to a phone keeps it', () => {
    const { details, turn } = render(false);
    turn(true);
    expect(details.open).toBe(true);
  });

  it('leaves the reader to open and close it', () => {
    const { details } = render(true);
    act(() => void (details.open = true));
    act(() => void (details.open = false));
    expect(details.open).toBe(false);
  });
});

/** Gives the row a width, a content width and a scroll position: jsdom lays nothing out. */
function measure(row: HTMLElement, { client, scroll, left }: { client: number; scroll: number; left: number }): void {
  Object.defineProperty(row, 'clientWidth', { configurable: true, value: client });
  Object.defineProperty(row, 'scrollWidth', { configurable: true, value: scroll });
  Object.defineProperty(row, 'scrollLeft', { configurable: true, writable: true, value: left });
}

function renderRow() {
  const { container } = renderWithUi(
    <ScrollRow render={<nav />}>
      <a href="#a">First</a>
      <a href="#b">Second</a>
      <a href="#c" aria-current="page">
        Third
      </a>
    </ScrollRow>,
  );
  return container.querySelector<HTMLElement>('nav')!;
}
const ends = (row: HTMLElement) => [row.hasAttribute('data-more-start'), row.hasAttribute('data-more-end')];

describe('ScrollRow', () => {
  it('marks the row, so the fades of the scroll-row() mixin follow it', () => {
    expect(renderRow().getAttribute('data-keanu-scroll-row')).toBe('');
  });

  it('is a div unless given another element', () => {
    const { container } = renderWithUi(<ScrollRow>Tabs</ScrollRow>);
    expect(container.firstElementChild?.tagName).toBe('DIV');
  });

  it('fades only the ends that hide more tabs', () => {
    const row = renderRow();
    measure(row, { client: 200, scroll: 500, left: 0 });
    fireEvent.scroll(row);
    expect(ends(row)).toEqual([false, true]);

    measure(row, { client: 200, scroll: 500, left: 150 });
    fireEvent.scroll(row);
    expect(ends(row)).toEqual([true, true]);

    measure(row, { client: 200, scroll: 500, left: 300 });
    fireEvent.scroll(row);
    expect(ends(row)).toEqual([true, false]);
  });

  it('fades nothing when every tab fits', () => {
    const row = renderRow();
    measure(row, { client: 500, scroll: 500, left: 0 });
    fireEvent.scroll(row);
    expect(ends(row)).toEqual([false, false]);
  });

  it('counts a right-to-left row from its own start', () => {
    const row = renderRow();
    // scrollLeft runs negative from the start in a right-to-left row.
    measure(row, { client: 200, scroll: 500, left: -300 });
    fireEvent.scroll(row);
    expect(ends(row)).toEqual([true, false]);
  });

  it('brings the current tab into view when the row overflows, with part of the previous one showing', () => {
    // jsdom lays nothing out and scrolls nothing: every element measures as a row of 200 px holding 500 px of tabs.
    const scrolled = vi.fn();
    const sizes = { clientWidth: 200, scrollWidth: 500 };
    for (const [name, value] of Object.entries(sizes)) vi.spyOn(HTMLElement.prototype, name as 'clientWidth', 'get').mockReturnValue(value);
    vi.spyOn(HTMLElement.prototype, 'getBoundingClientRect').mockImplementation(function (this: HTMLElement) {
      return this.tagName === 'NAV' ? DOMRect.fromRect({ x: 0, width: 200, height: 44 }) : DOMRect.fromRect({ x: 300, width: 80, height: 44 });
    });
    Object.defineProperty(HTMLElement.prototype, 'scrollBy', { configurable: true, value: scrolled });
    try {
      renderRow();
      // The first placement is instant: 48 px of the previous tab stay in view before it.
      expect(scrolled).toHaveBeenCalledWith({ left: 300 - 48, behavior: 'instant' });
    } finally {
      vi.restoreAllMocks();
      Reflect.deleteProperty(HTMLElement.prototype, 'scrollBy');
    }
  });

  it('brings a tab that takes the keyboard focus clear of the fades', () => {
    const row = renderRow();
    measure(row, { client: 200, scroll: 500, left: 0 });
    const scrolled = vi.fn();
    row.scrollBy = scrolled;
    const third = screen.getByRole('link', { name: 'Third' });
    vi.spyOn(row, 'getBoundingClientRect').mockReturnValue(DOMRect.fromRect({ x: 0, y: 0, width: 200, height: 44 }));
    vi.spyOn(third, 'getBoundingClientRect').mockReturnValue(DOMRect.fromRect({ x: 300, y: 0, width: 80, height: 44 }));
    act(() => third.focus());
    expect(scrolled).toHaveBeenCalledTimes(1);
    expect((scrolled.mock.calls[0]![0] as ScrollToOptions).left).toBe(180);
    // A tab already in view stays where it is.
    vi.spyOn(third, 'getBoundingClientRect').mockReturnValue(DOMRect.fromRect({ x: 60, y: 0, width: 80, height: 44 }));
    act(() => third.blur());
    act(() => third.focus());
    expect(scrolled).toHaveBeenCalledTimes(1);
  });
});

describe('ScrollRow buttons', () => {
  const buttons = (row: HTMLElement) => ({
    start: row.querySelector<HTMLButtonElement>('.keanu-scroll-row-button[data-direction=start]')!,
    end: row.querySelector<HTMLButtonElement>('.keanu-scroll-row-button[data-direction=end]')!,
  });

  it('adds a start and an end button for a mouse, out of the tab order and hidden from assistive technology', () => {
    const row = renderRow();
    const { start, end } = buttons(row);
    for (const button of [start, end]) {
      expect(button.tagName).toBe('BUTTON');
      expect(button.getAttribute('type')).toBe('button');
      expect(button.getAttribute('aria-hidden')).toBe('true');
      expect(button.tabIndex).toBe(-1);
      expect(button.hidden).toBe(true);
      const svg = button.querySelector('svg')!;
      expect([svg.getAttribute('class'), svg.getAttribute('viewBox'), svg.getAttribute('focusable'), svg.getAttribute('aria-hidden')]).toEqual([
        'keanu-icon',
        '0 -960 960 960',
        'false',
        'true',
      ]);
    }
    // At the ends of the row, so the tabs keep their order between them.
    expect(row.firstElementChild).toBe(start);
    expect(row.lastElementChild).toBe(end);
  });

  it('shows each only where there is more to scroll to, and scrolls that way by most of the row', () => {
    const row = renderRow();
    const { start, end } = buttons(row);
    measure(row, { client: 200, scroll: 500, left: 0 });
    fireEvent.scroll(row);
    expect([start.hidden, end.hidden]).toEqual([true, false]);
    const scrolled = vi.fn();
    row.scrollBy = scrolled;
    fireEvent.click(end);
    expect(scrolled).toHaveBeenCalledTimes(1);
    const { left } = scrolled.mock.calls[0]![0] as ScrollToOptions;
    expect(left).toBeGreaterThan(100);
    expect(left).toBeLessThan(200);

    measure(row, { client: 200, scroll: 500, left: 300 });
    fireEvent.scroll(row);
    expect([start.hidden, end.hidden]).toEqual([false, true]);
    fireEvent.click(start);
    expect((scrolled.mock.calls[1]![0] as ScrollToOptions).left).toBeLessThan(-100);
  });

  it('shows the start button as soon as a press has scrolled the row there, before the scroll event', () => {
    const row = renderRow();
    const { start, end } = buttons(row);
    measure(row, { client: 200, scroll: 500, left: 0 });
    fireEvent.scroll(row);
    // An instant scroll (reduced motion) moves the row at once; its scroll event comes with the next frame.
    row.scrollBy = ((options: ScrollToOptions) => measure(row, { client: 200, scroll: 500, left: row.scrollLeft + (options.left ?? 0) })) as typeof row.scrollBy;
    fireEvent.click(end);
    expect([start.hidden, end.hidden]).toEqual([false, false]);
    expect(ends(row)).toEqual([true, true]);
  });

  it('keeps the focus where it was when pressed', () => {
    const { end } = buttons(renderRow());
    const event = new MouseEvent('mousedown', { bubbles: true, cancelable: true });
    end.dispatchEvent(event);
    expect(event.defaultPrevented).toBe(true);
  });

  it('keeps the buttons at the ends when tabs are added later', () => {
    function Row({ count }: { count: number }) {
      return (
        <ScrollRow render={<nav />}>
          {Array.from({ length: count }, (_, index) => (
            <a key={index} href={`#${index}`}>
              {`Tab ${index}`}
            </a>
          ))}
        </ScrollRow>
      );
    }
    const { container, rerender } = renderWithUi(<Row count={2} />);
    rerender(<Row count={4} />);
    const row = container.querySelector('nav')!;
    expect(row.children).toHaveLength(6);
    expect(row.firstElementChild?.getAttribute('data-direction')).toBe('start');
    expect(row.lastElementChild?.getAttribute('data-direction')).toBe('end');
  });
});
