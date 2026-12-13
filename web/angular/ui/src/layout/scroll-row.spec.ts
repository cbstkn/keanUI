import { Component } from '@angular/core';
import { TestBed } from '@angular/core/testing';

import { KeanuScrollRow } from './scroll-row';

@Component({
  imports: [KeanuScrollRow],
  template: `<nav keanuScrollRow>
    <a href="#a">First</a><a href="#b">Second</a><a href="#c" aria-current="page">Third</a>
  </nav>`,
})
class Host {}

/** Gives the row a width, a content width and a scroll position: jsdom lays nothing out. */
function measure(row: HTMLElement, { client, scroll, left }: { client: number; scroll: number; left: number }): void {
  Object.defineProperty(row, 'clientWidth', { configurable: true, value: client });
  Object.defineProperty(row, 'scrollWidth', { configurable: true, value: scroll });
  Object.defineProperty(row, 'scrollLeft', { configurable: true, writable: true, value: left });
}

describe('keanuScrollRow', () => {
  async function render() {
    const fixture = TestBed.createComponent(Host);
    await fixture.whenStable();
    return (fixture.nativeElement as HTMLElement).querySelector<HTMLElement>('nav')!;
  }

  it('marks the row, so the fades of the scroll-row() mixin follow it', async () => {
    const row = await render();
    expect(row.hasAttribute('data-keanu-scroll-row')).toBe(true);
  });

  it('fades only the ends that hide more tabs', async () => {
    const row = await render();
    measure(row, { client: 200, scroll: 500, left: 0 });
    row.dispatchEvent(new Event('scroll'));
    expect([row.hasAttribute('data-more-start'), row.hasAttribute('data-more-end')]).toEqual([false, true]);

    measure(row, { client: 200, scroll: 500, left: 150 });
    row.dispatchEvent(new Event('scroll'));
    expect([row.hasAttribute('data-more-start'), row.hasAttribute('data-more-end')]).toEqual([true, true]);

    measure(row, { client: 200, scroll: 500, left: 300 });
    row.dispatchEvent(new Event('scroll'));
    expect([row.hasAttribute('data-more-start'), row.hasAttribute('data-more-end')]).toEqual([true, false]);
  });

  it('fades nothing when every tab fits', async () => {
    const row = await render();
    measure(row, { client: 500, scroll: 500, left: 0 });
    row.dispatchEvent(new Event('scroll'));
    expect([row.hasAttribute('data-more-start'), row.hasAttribute('data-more-end')]).toEqual([false, false]);
  });

  it('counts a right-to-left row from its own start', async () => {
    const row = await render();
    // scrollLeft runs negative from the start in a right-to-left row.
    measure(row, { client: 200, scroll: 500, left: -300 });
    row.dispatchEvent(new Event('scroll'));
    expect([row.hasAttribute('data-more-start'), row.hasAttribute('data-more-end')]).toEqual([true, false]);
  });
});

describe('keanuScrollRow buttons', () => {
  async function render() {
    const fixture = TestBed.createComponent(Host);
    await fixture.whenStable();
    return (fixture.nativeElement as HTMLElement).querySelector<HTMLElement>('nav')!;
  }
  const buttons = (row: HTMLElement) => ({
    start: row.querySelector<HTMLButtonElement>('.keanu-scroll-row-button[data-direction=start]')!,
    end: row.querySelector<HTMLButtonElement>('.keanu-scroll-row-button[data-direction=end]')!,
  });

  it('adds a start and an end button for a mouse, out of the tab order and hidden from assistive technology', async () => {
    const row = await render();
    const { start, end } = buttons(row);
    for (const button of [start, end]) {
      expect(button.tagName).toBe('BUTTON');
      expect(button.getAttribute('type')).toBe('button');
      expect(button.getAttribute('aria-hidden')).toBe('true');
      expect(button.tabIndex).toBe(-1);
      expect(button.querySelector('svg')).not.toBeNull();
    }
    // At the ends of the row, so the tabs keep their order between them.
    expect(row.firstElementChild).toBe(start);
    expect(row.lastElementChild).toBe(end);
  });

  it('shows each only where there is more to scroll to, and scrolls that way by most of the row', async () => {
    const row = await render();
    const { start, end } = buttons(row);
    measure(row, { client: 200, scroll: 500, left: 0 });
    row.dispatchEvent(new Event('scroll'));
    expect([start.hidden, end.hidden]).toEqual([true, false]);
    const scrolled = vi.fn();
    row.scrollBy = scrolled;
    end.click();
    expect(scrolled).toHaveBeenCalledTimes(1);
    const { left } = scrolled.mock.calls[0]![0] as ScrollToOptions;
    expect(left).toBeGreaterThan(100);
    expect(left).toBeLessThan(200);

    measure(row, { client: 200, scroll: 500, left: 300 });
    row.dispatchEvent(new Event('scroll'));
    expect([start.hidden, end.hidden]).toEqual([false, true]);
    start.click();
    expect((scrolled.mock.calls[1]![0] as ScrollToOptions).left).toBeLessThan(-100);
  });

  it('keeps the focus where it was when pressed', async () => {
    const row = await render();
    const { end } = buttons(row);
    const event = new MouseEvent('mousedown', { bubbles: true, cancelable: true });
    end.dispatchEvent(event);
    expect(event.defaultPrevented).toBe(true);
  });
});
