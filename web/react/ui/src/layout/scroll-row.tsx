'use client';
/**
 * A row of tabs that scrolls sideways (`[keanuScrollRow]`), paired with the `scroll-row()` mixin of `@keanui/ui-css`. It
 * marks which ends of the row have more tabs hidden past them (`data-more-start`, `data-more-end`), so the row fades
 * only where there is something to scroll to, and brings the current tab (`aria-current`) into view with part of the
 * previous one still showing. A tab that takes keyboard focus is kept clear of the fades as well.
 *
 * For a mouse, which cannot swipe the row, it has a scroll button at each end (`.keanu-scroll-row-button`), shown under
 * a pointer that can rest and only while there is more that way. They are out of the tab order and hidden from
 * assistive technology. As in the Angular directive, the measures and the marks are written on the elements as the
 * row scrolls, without a render.
 */
import { useRender } from '@base-ui/react/use-render';
import { iconPath } from '@keanui/design';
import { type HTMLAttributes, type ReactNode, type Ref, useEffect, useRef } from 'react';

import type { RenderProp } from '../host.ts';

/** Width of the part of the previous tab left showing when the current one is brought into view. */
const CONTEXT = 48;
/** How much of the row a scroll button moves: most of it, so the tab cut at the edge comes whole into view. */
const STEP = 0.75;

type Direction = 'start' | 'end';

/** Whether the reader asked for reduced motion; no window to ask is no. */
const reducedMotion = (): boolean => globalThis.matchMedia?.('(prefers-reduced-motion: reduce)').matches ?? false;

const rtl = (row: HTMLElement): boolean => getComputedStyle(row).direction === 'rtl';

/** Scrolls the row most of its width towards one end. */
function step(row: HTMLElement, direction: Direction): void {
  const distance = Math.max(row.clientWidth * STEP, CONTEXT) * (direction === 'start' ? -1 : 1);
  row.scrollBy({ left: rtl(row) ? -distance : distance, behavior: reducedMotion() ? 'instant' : 'smooth' });
}

/** A scroll button for a mouse: a chevron that points its way, out of the tab order and of the accessibility tree. */
function ScrollButton({ direction, ref }: { direction: Direction; ref: Ref<HTMLButtonElement> }): ReactNode {
  return (
    <button
      ref={ref}
      type="button"
      className="keanu-scroll-row-button"
      data-direction={direction}
      tabIndex={-1}
      hidden
      aria-hidden="true"
      // A press leaves the focus where it was: the button is not a stop of the keyboard.
      onMouseDown={(event) => event.preventDefault()}
    >
      <svg className="keanu-icon" viewBox="0 -960 960 960" focusable="false" aria-hidden="true">
        <path d={iconPath(direction === 'start' ? 'chevron-left' : 'chevron-right')} />
      </svg>
    </button>
  );
}

export interface ScrollRowProps extends HTMLAttributes<HTMLElement> {
  readonly render?: RenderProp | undefined;
  readonly ref?: Ref<HTMLElement> | undefined;
}

export function ScrollRow({ render, ref, children, ...rest }: ScrollRowProps): ReactNode {
  const row = useRef<HTMLElement>(null);
  const start = useRef<HTMLButtonElement>(null);
  const end = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    const element = row.current;
    const buttons = { start: start.current, end: end.current };
    if (!element) return;
    let current: Element | null = null;
    let revealed = false;

    const overflows = (): boolean => element.scrollWidth > element.clientWidth + 1;
    /** The tabs: every child but the scroll buttons. */
    const tabs = (): Element[] => Array.from(element.children).filter((child) => !child.classList.contains('keanu-scroll-row-button'));

    const update = (): void => {
      const max = element.scrollWidth - element.clientWidth;
      // scrollLeft runs negative from the start in a right-to-left row.
      const offset = Math.abs(element.scrollLeft);
      const more = { start: max > 1 && offset > 1, end: max > 1 && offset < max - 1 };
      element.toggleAttribute('data-more-start', more.start);
      element.toggleAttribute('data-more-end', more.end);
      if (buttons.start) buttons.start.hidden = !more.start;
      if (buttons.end) buttons.end.hidden = !more.end;
    };

    /** Scrolls so the tab sits clear of both fades with `CONTEXT` px of its neighbour before it. */
    const reveal = (tab: HTMLElement, motion: 'smooth' | 'instant', nearest = false): void => {
      // The end fade, and a scroll button where one shows: a tab brought into view stops clear of both.
      const cover = (direction: Direction): number => {
        const button = buttons[direction];
        return button && !button.hidden ? button.getBoundingClientRect().width : 0;
      };
      const fade = (parseFloat(getComputedStyle(element).paddingInlineEnd) || 0) + cover('end');
      const box = element.getBoundingClientRect();
      const placed = tab.getBoundingClientRect();
      const backwards = rtl(element);
      // Distances in the row's reading direction, from its visible start.
      const from = backwards ? box.right - placed.right : placed.left - box.left;
      const to = from + placed.width;
      const room = box.width;
      const lead = Math.min(CONTEXT + cover('start'), Math.max(0, (room - placed.width) / 2));
      let delta = 0;
      if (from < lead) delta = from - lead;
      else if (to > room - fade) delta = nearest ? to - (room - fade) : from - lead;
      if (Math.abs(delta) < 1) return;
      element.scrollBy({ left: backwards ? -delta : delta, behavior: motion === 'smooth' && !reducedMotion() ? 'smooth' : 'instant' });
    };

    /** Brings a newly current tab into view, then refreshes the fades. */
    const sync = (): void => {
      const tab = element.querySelector('[aria-current]:not([aria-current=false])');
      if (tab instanceof HTMLElement && overflows()) {
        if (tab !== current || !revealed) {
          // The first placement is instant; later ones follow the tap unless motion is reduced.
          reveal(tab, revealed ? 'smooth' : 'instant');
          revealed = true;
        }
        current = tab;
      }
      update();
    };

    const tabOf = (target: EventTarget | null): HTMLElement | null => {
      let node = target instanceof HTMLElement && !target.classList.contains('keanu-scroll-row-button') ? target : null;
      while (node && node.parentElement !== element) node = node.parentElement;
      return node;
    };
    const focus = (event: FocusEvent): void => {
      const tab = tabOf(event.target);
      if (tab && overflows()) reveal(tab, 'instant', true);
    };

    const resize = new ResizeObserver(() => sync());
    const observeTabs = (): void => {
      resize.disconnect();
      resize.observe(element);
      for (const tab of tabs()) resize.observe(tab);
    };
    const mutations = new MutationObserver(() => {
      observeTabs();
      sync();
    });
    mutations.observe(element, { childList: true, subtree: true, attributes: true, attributeFilter: ['aria-current'] });
    // A press scrolls the row, and the buttons and fades follow at once: an instant scroll (reduced motion) has moved
    // the row already, while its scroll event comes with the next frame.
    const press = (direction: Direction) => (): void => {
      step(element, direction);
      update();
    };
    const presses = { start: press('start'), end: press('end') };
    buttons.start?.addEventListener('click', presses.start);
    buttons.end?.addEventListener('click', presses.end);
    element.addEventListener('scroll', update);
    element.addEventListener('focusin', focus);
    observeTabs();
    sync();
    // Web fonts widen the labels once loaded: measure again.
    let gone = false;
    void element.ownerDocument.fonts?.ready.then(() => {
      if (!gone) sync();
    });
    return () => {
      gone = true;
      resize.disconnect();
      mutations.disconnect();
      buttons.start?.removeEventListener('click', presses.start);
      buttons.end?.removeEventListener('click', presses.end);
      element.removeEventListener('scroll', update);
      element.removeEventListener('focusin', focus);
    };
  }, []);

  return useRender({
    defaultTagName: 'div',
    render,
    ref: ref ? [ref, row] : row,
    props: {
      ...rest,
      'data-keanu-scroll-row': '',
      children: (
        <>
          <ScrollButton direction="start" ref={start} />
          {children}
          <ScrollButton direction="end" ref={end} />
        </>
      ),
    },
  });
}
