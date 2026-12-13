import { ChangeDetectionStrategy, Component, LOCALE_ID, computed, inject, input, model } from '@angular/core';
import { LISTED_PAGES, pageAfterResize, type PagerLayout, pagerModel, typedPage } from '@keanui/ui-core';

import { KeanuIcon } from '../icon/icon';
import { KeanuDensity } from '../variants/density';
import { KeanuTooltip } from '../variants/tooltip';
import { chosenIcons, KEANU_UI_OPTIONS, type Icons } from '../variants/variants';

/** Every control (`full`): the size, any page and the arrows; or previous and next only (`minimal`), with the range. */
export type { PagerLayout } from '@keanui/ui-core';

/** Anything that can take the focus and be brought into view: the element where a list starts. */
export interface ListTop {
  focus(options?: FocusOptions): void;
  scrollIntoView?(options?: ScrollIntoViewOptions): void;
}

/**
 * The pages of a list: which results are on screen and of how many, the results per page, and the way to another
 * page (the two arrows, or any page by its number). One row where there is room; in a narrow place (a phone, a
 * narrow column) the page controls take a row of their own, edge to edge, with "next" under the right thumb. On a
 * phone the controls are drawn without boxes.
 *
 * `<keanu-pager label="Pages of projects" [(page)]="page" [(size)]="size" [total]="result.total" [sizes]="sizes"
 * [top]="heading" />`. The pager shows only when it has something to offer: more results than the smallest page
 * holds, or a page after the first. A new size keeps the first result of the page in view. After a choice (an arrow,
 * a list chosen with a pointer or a finger, a typed number confirmed with Enter) the element given as `top` is
 * brought into view and takes the focus, so reading goes on from the first result. A list stepped through with the
 * keyboard keeps the focus instead: the screen must keep the pager in place while the next page loads.
 *
 * Variants: `layout="minimal"` offers previous and next only, beside the range; `icons` draws the arrows (`only`,
 * the default, named in a tooltip), the arrows with the words (`leading`) or the words (`none`); `density` for its
 * spacing.
 */
@Component({
  selector: 'keanu-pager',
  imports: [KeanuIcon, KeanuTooltip],
  changeDetection: ChangeDetectionStrategy.OnPush,
  hostDirectives: [{ directive: KeanuDensity, inputs: ['keanuDensity: density'] }],
  host: { class: 'keanu-pager', '[attr.data-layout]': 'layout()', '[attr.data-icons]': 'arrows()' },
  template: `
    @if (shown()) {
      <nav class="keanu-pager-nav" [attr.aria-label]="label()">
        <p class="keanu-pager-range">{{ range() }}</p>
        @if (options().length > 1 && layout() === 'full') {
          <label class="keanu-pager-label">
            <span class="keanu-pager-name" i18n="@@keanu.pager.perPage">Results per page</span>
            <select
              class="keanu-pager-field"
              #perPage
              data-pager="size"
              (pointerdown)="keys = false"
              (keydown)="keys = true"
              (change)="resize(+perPage.value)"
            >
              @for (option of options(); track option) {
                <option [value]="option" [selected]="option === size()">{{ option }}</option>
              }
            </select>
          </label>
        }
        @if (last() > 1) {
          <div class="keanu-pager-turn">
            <button
              type="button"
              class="keanu-pager-previous"
              [class.keanu-icon-button]="arrows() === 'only'"
              [class.keanu-button]="arrows() !== 'only'"
              data-pager="previous"
              aria-label="Previous page"
              i18n-aria-label="@@keanu.pager.previous"
              [keanuTooltip]="arrows() === 'only' ? '' : null"
              [disabled]="page() === 0"
              (click)="turn(page() - 1)"
            >
              @if (arrows() !== 'none') {
                <keanu-icon name="chevron-left" />
              }
              @if (arrows() !== 'only') {
                <span class="keanu-pager-word" i18n="@@keanu.pager.previousWord">Previous</span>
              }
            </button>
            @if (layout() === 'full') {
            <span class="keanu-pager-jump">
              @if (last() <= listed) {
                <label class="keanu-pager-label">
                  <span class="keanu-pager-name" i18n="@@keanu.pager.page">Page</span>
                  <select
                    class="keanu-pager-field"
                    #chosen
                    data-pager="page"
                    (pointerdown)="keys = false"
                    (keydown)="keys = true"
                    (change)="choose(+chosen.value - 1, !keys)"
                  >
                    @for (index of pages(); track index) {
                      <option [selected]="index === page()">{{ index + 1 }}</option>
                    }
                  </select>
                </label>
              } @else {
                <label class="keanu-pager-label">
                  <span class="keanu-pager-name" i18n="@@keanu.pager.page">Page</span>
                  <!-- No digits-only keypad (inputmode): on an iPhone it has no key to confirm the number with. -->
                  <!-- The handler ends in true: Angular cancels a key whose handler returns false, which the
                       assignment alone would do for every key but Enter (#44). -->
                  <input
                    class="keanu-pager-field"
                    #typed
                    data-pager="page"
                    type="number"
                    enterkeyhint="go"
                    min="1"
                    [max]="count()"
                    [value]="page() + 1"
                    (keydown)="confirmed = $event.key === 'Enter'; true"
                    (change)="type(typed)"
                  />
                </label>
              }
              <span class="keanu-pager-of" i18n="@@keanu.pager.of">of {{ number(count()) // i18n(ph="count") }}</span>
            </span>
            }
            <button
              type="button"
              class="keanu-pager-next"
              [class.keanu-icon-button]="arrows() === 'only'"
              [class.keanu-button]="arrows() !== 'only'"
              data-pager="next"
              aria-label="Next page"
              i18n-aria-label="@@keanu.pager.next"
              [keanuTooltip]="arrows() === 'only' ? '' : null"
              [disabled]="page() >= count() - 1"
              (click)="turn(page() + 1)"
            >
              @if (arrows() !== 'only') {
                <span class="keanu-pager-word" i18n="@@keanu.pager.nextWord">Next</span>
              }
              @if (arrows() !== 'none') {
                <keanu-icon name="chevron-right" />
              }
            </button>
          </div>
        }
      </nav>
    }
  `,
})
export class KeanuPager {
  /** The page on screen, counted from zero as the API does. */
  readonly page = model.required<number>();
  /** The results per page. */
  readonly size = model.required<number>();
  /** The results that match the list's search and filters. */
  readonly total = input.required<number>();
  /** The sizes the reader can choose from; empty for a list with one size. */
  readonly sizes = input<readonly number[]>([]);
  /** The name of the navigation, e.g. "Pages of projects". */
  readonly label = input.required<string>();
  /** Where the list starts: it takes the focus on a page turn, so reading goes on from the first result. */
  readonly top = input<ListTop>();
  readonly layout = input<PagerLayout>('full');
  /** How the two buttons that turn the page are drawn: arrows (`only`), arrows and words, or words (`none`). */
  readonly icons = input<Icons | undefined>(undefined);

  private readonly variants = inject(KEANU_UI_OPTIONS);
  protected readonly arrows = computed(() => chosenIcons(this.icons(), this.variants, 'only'));

  protected readonly listed = LISTED_PAGES;
  private readonly numbers = new Intl.NumberFormat(inject(LOCALE_ID));
  /** The arithmetic of the pages, from `@keanui/ui-core`. */
  private readonly model = computed(() =>
    pagerModel({ page: this.page(), pageSize: this.size(), total: this.total(), sizes: this.sizes() }),
  );
  /** The sizes on offer, with the one in use even when the list was asked for another. */
  protected readonly options = computed(() => [...this.model().options]);
  protected readonly count = computed(() => this.model().count);
  /** How many pages the reader can be on: every page there is, and the one on screen when its results have gone. */
  protected readonly last = computed(() => this.model().last);
  /** The pages to list, while they are few enough to choose from. */
  protected readonly pages = computed(() => [...this.model().pages]);
  /**
   * Whether the list in use is worked from the keyboard. On Windows and Linux an arrow key on a closed list changes
   * it at once: the results follow each step and the focus stays on the list, as it would not if every step sent
   * the reader to the top.
   */
  protected keys = false;
  /** Whether the key before a typed page number took effect was Enter: only then is it a choice to go and read. */
  protected confirmed = false;
  protected readonly shown = computed(() => this.model().shown);
  protected readonly range = computed(() => {
    const range = this.model().range;
    const total = this.number(range.total);
    if (range.kind === 'position') {
      const position = this.number(range.position);
      return $localize`:@@keanu.pager.position:${position}:position: of ${total}:total:`;
    }
    return $localize`:@@keanu.pager.range:${this.number(range.first)}:first:–${this.number(range.last)}:last: of ${total}:total:`;
  });

  protected number(value: number): string {
    return this.numbers.format(value);
  }

  /** One of the two arrows: reading goes on from the top of the list. */
  protected turn(page: number): void {
    this.choose(page, true);
  }

  /** Another page; `fromTop` when the choice was made once (a button, a pointer, Enter), not stepped through. */
  protected choose(page: number, fromTop: boolean): void {
    if (fromTop) this.arrive();
    this.page.set(page);
  }

  /** A new size starts from the page that holds the first result now on screen. */
  protected resize(size: number): void {
    const page = pageAfterResize(this.page(), this.size(), size);
    if (!this.keys) this.arrive();
    this.size.set(size);
    this.page.set(page);
  }

  /**
   * A typed page number: past either end it is the nearest page; anything else leaves the page as it is. Confirmed
   * with Enter it is a choice to go and read; stepped with the arrows, or left with Tab or a tap elsewhere, it
   * changes the page and leaves the reader where they are.
   */
  protected type(field: HTMLInputElement): void {
    const page = typedPage(field.value, this.page(), this.count());
    field.value = String(page + 1);
    if (page !== this.page()) this.choose(page, this.confirmed);
  }

  /** Brings the start of the list into view (only if it is out of it) and gives it the focus. */
  private arrive(): void {
    const top = this.top();
    top?.scrollIntoView?.({ block: 'nearest' });
    top?.focus({ preventScroll: true });
  }
}
