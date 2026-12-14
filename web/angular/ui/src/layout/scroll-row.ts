import {
  afterNextRender,
  DestroyRef,
  Directive,
  ElementRef,
  inject,
} from '@angular/core';
import { iconPath } from '@keanui/design';

/** Width of the part of the previous tab left showing when the current one is brought into view. */
const CONTEXT = 48;
/** How much of the row a scroll button moves: most of it, so the tab cut at the edge comes whole into view. */
const STEP = 0.75;
const SVG = 'http://www.w3.org/2000/svg';

type Direction = 'start' | 'end';

/** Whether the reader asked for reduced motion; no window to ask (a test, a server) is no. */
const reducedMotion = (): boolean => globalThis.matchMedia?.('(prefers-reduced-motion: reduce)').matches ?? false;

/**
 * Pairs with the `scroll-row()` mixin of `@keanui/ui/scss`. Marks which ends of the row have more tabs hidden past them
 * (`data-more-start`, `data-more-end`), so the row fades only where there is something to scroll to, and brings the
 * current tab (`aria-current`) into view with part of the previous one still showing, rather than flush against the
 * edge where a cut label reads as a typo. A tab that takes keyboard focus is kept clear of the fades as well.
 *
 * For a mouse, which cannot swipe the row, it adds a scroll button at each end (`.keanu-scroll-row-button`), shown
 * under a pointer that can rest (`@media (hover: hover)`) and only while there is more that way. They are out of the
 * tab order and hidden from assistive technology: the keyboard reaches every tab with Tab, which scrolls the row
 * itself, and a screen reader reads every tab. Otherwise purely visual: the row keeps its native scrolling, focus
 * order and semantics.
 */
@Directive({
  selector: '[kScrollRow], [keanuScrollRow]',
  host: {
    'data-keanu-scroll-row': '',
    '(scroll)': 'update()',
    '(focusin)': 'onFocus($event)',
  },
})
export class KeanuScrollRow {
  private readonly row =
    inject<ElementRef<HTMLElement>>(ElementRef).nativeElement;
  private current: Element | null = null;
  private revealed = false;
  private buttons: Record<Direction, HTMLButtonElement> | null = null;

  constructor() {
    const destroy = inject(DestroyRef);
    afterNextRender(() => {
      this.buttons = { start: this.button('start'), end: this.button('end') };
      this.placeButtons();
      const resize = new ResizeObserver(() => this.sync());
      const observeTabs = () => {
        resize.disconnect();
        resize.observe(this.row);
        for (const tab of this.tabs()) resize.observe(tab);
      };
      const mutations = new MutationObserver(() => {
        // Tabs added later go where the page puts them: the buttons stay at the ends.
        this.placeButtons();
        observeTabs();
        this.sync();
      });
      mutations.observe(this.row, {
        childList: true,
        subtree: true,
        attributes: true,
        attributeFilter: ['aria-current'],
      });
      observeTabs();
      this.sync();
      // Web fonts widen the labels once loaded: measure again.
      void this.row.ownerDocument.fonts?.ready.then(() => this.sync());
      destroy.onDestroy(() => {
        resize.disconnect();
        mutations.disconnect();
        this.buttons?.start.remove();
        this.buttons?.end.remove();
      });
    });
  }

  /** A scroll button for a mouse: a chevron that points its way, out of the tab order and of the accessibility tree. */
  private button(direction: Direction): HTMLButtonElement {
    const document = this.row.ownerDocument;
    const button = document.createElement('button');
    button.type = 'button';
    button.className = 'keanu-scroll-row-button';
    button.dataset['direction'] = direction;
    button.tabIndex = -1;
    button.hidden = true;
    button.setAttribute('aria-hidden', 'true');
    const svg = document.createElementNS(SVG, 'svg');
    svg.setAttribute('class', 'keanu-icon');
    svg.setAttribute('viewBox', '0 -960 960 960');
    svg.setAttribute('focusable', 'false');
    svg.setAttribute('aria-hidden', 'true');
    const path = document.createElementNS(SVG, 'path');
    path.setAttribute('d', iconPath(direction === 'start' ? 'chevron-left' : 'chevron-right'));
    svg.append(path);
    button.append(svg);
    // A press leaves the focus where it was: the button is not a stop of the keyboard.
    button.addEventListener('mousedown', (event) => event.preventDefault());
    button.addEventListener('click', () => this.step(direction));
    return button;
  }

  private placeButtons(): void {
    if (!this.buttons) return;
    if (this.row.firstElementChild !== this.buttons.start) this.row.prepend(this.buttons.start);
    if (this.row.lastElementChild !== this.buttons.end) this.row.append(this.buttons.end);
  }

  /** Scrolls the row most of its width towards one end. */
  private step(direction: Direction): void {
    const rtl = getComputedStyle(this.row).direction === 'rtl';
    const distance = Math.max(this.row.clientWidth * STEP, CONTEXT) * (direction === 'start' ? -1 : 1);
    this.row.scrollBy({ left: rtl ? -distance : distance, behavior: reducedMotion() ? 'instant' : 'smooth' });
  }

  /** The tabs: every child but the scroll buttons. */
  private tabs(): Element[] {
    return Array.from(this.row.children).filter((child) => !child.classList.contains('keanu-scroll-row-button'));
  }

  /** Brings a newly current tab into view, then refreshes the fades. */
  private sync(): void {
    const current = this.row.querySelector(
      '[aria-current]:not([aria-current=false])',
    );
    if (current instanceof HTMLElement && this.overflows()) {
      if (current !== this.current || !this.revealed) {
        // The first placement is instant; later ones follow the tap unless motion is reduced.
        this.reveal(current, this.revealed ? 'smooth' : 'instant');
        this.revealed = true;
      }
      this.current = current;
    }
    this.update();
  }

  protected update(): void {
    const max = this.row.scrollWidth - this.row.clientWidth;
    // scrollLeft runs negative from the start in a right-to-left row.
    const offset = Math.abs(this.row.scrollLeft);
    const more = { start: max > 1 && offset > 1, end: max > 1 && offset < max - 1 };
    this.row.toggleAttribute('data-more-start', more.start);
    this.row.toggleAttribute('data-more-end', more.end);
    if (this.buttons) {
      this.buttons.start.hidden = !more.start;
      this.buttons.end.hidden = !more.end;
    }
  }

  protected onFocus(event: FocusEvent): void {
    const tab = this.tabOf(event.target);
    if (tab && this.overflows()) this.reveal(tab, 'instant', true);
  }

  /** Scrolls so the tab sits clear of both fades with `CONTEXT` px of its neighbour before it. */
  private reveal(
    tab: HTMLElement,
    motion: 'smooth' | 'instant',
    nearest = false,
  ): void {
    // The end fade, and a scroll button where one shows: a tab brought into view stops clear of both.
    const cover = (direction: Direction): number => {
      const button = this.buttons?.[direction];
      return button && !button.hidden ? button.getBoundingClientRect().width : 0;
    };
    const fade = (parseFloat(getComputedStyle(this.row).paddingInlineEnd) || 0) + cover('end');
    const row = this.row.getBoundingClientRect();
    const box = tab.getBoundingClientRect();
    const rtl = getComputedStyle(this.row).direction === 'rtl';
    // Distances in the row's reading direction, from its visible start.
    const start = rtl ? row.right - box.right : box.left - row.left;
    const end = start + box.width;
    const room = row.width;
    const lead = Math.min(CONTEXT + cover('start'), Math.max(0, (room - box.width) / 2));
    let delta = 0;
    if (start < lead) delta = start - lead;
    else if (end > room - fade)
      delta = nearest ? end - (room - fade) : start - lead;
    if (Math.abs(delta) < 1) return;
    this.row.scrollBy({
      left: rtl ? -delta : delta,
      behavior: motion === 'smooth' && !reducedMotion() ? 'smooth' : 'instant',
    });
  }

  private tabOf(target: EventTarget | null): HTMLElement | null {
    let node = target instanceof HTMLElement && !target.classList.contains('keanu-scroll-row-button') ? target : null;
    while (node && node.parentElement !== this.row) node = node.parentElement;
    return node;
  }

  private overflows(): boolean {
    return this.row.scrollWidth > this.row.clientWidth + 1;
  }
}
