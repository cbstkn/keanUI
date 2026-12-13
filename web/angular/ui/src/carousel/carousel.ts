import { ChangeDetectionStrategy, Component, computed, ElementRef, inject, input, LOCALE_ID, model } from '@angular/core';
import type { IconName } from '@keanui/design';
import {
  carouselImage,
  carouselIndex,
  carouselKey,
  type CarouselLayout,
  type CarouselSlide as Slide,
  carouselSwipe,
} from '@keanui/ui-core';

import { KeanuButton } from '../button/button';
import { KeanuCard } from '../card/card';
import { KeanuIcon } from '../icon/icon';

export type { CarouselLayout } from '@keanui/ui-core';
export type CarouselSlide = Slide<IconName>;

/**
 * Browse a small ordered collection at the reader's pace. Supply local image paths and a label for the group.
 * `<keanu-carousel label="Projects" [slides]="projects" />` manages its own position. Bind `[(index)]` to
 * synchronize a zero-based position with the application. Arrow keys, Home and End work on either button.
 */
@Component({
  selector: 'keanu-carousel',
  imports: [KeanuButton, KeanuCard, KeanuIcon],
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: {
    class: 'keanu-carousel',
    '[attr.data-layout]': 'layout()',
    '[attr.role]': "slide() ? 'group' : null",
    '[attr.aria-label]': 'slide() ? label() : null',
    '[attr.aria-roledescription]': 'slide() ? role : null',
    '(keydown)': 'keydown($event)',
  },
  template: `
    @if (slide(); as item) {
      <div keanuCard surface="raised" padding="none">
        <div class="keanu-carousel-slide" role="group" aria-roledescription="slide" i18n-aria-roledescription="@@keanu.carousel.slide"
          [attr.aria-label]="position()" (touchstart)="begin($event)" (touchend)="end($event)" (touchcancel)="cancel()">
          @if (image(); as src) {
            <img class="keanu-carousel-image" [src]="src" [alt]="item.alt ?? ''" draggable="false" />
          } @else if (item.icon) {
            <div class="keanu-carousel-image"><keanu-icon [name]="item.icon" /></div>
          }
          <div class="keanu-carousel-content">
            <strong class="keanu-carousel-title">{{ item.title }}</strong>
            @if (item.description) { <p class="keanu-carousel-description">{{ item.description }}</p> }
          </div>
        </div>
        @if (slides().length > 1) {
          <div class="keanu-carousel-controls">
            <button type="button" keanuButton icon="chevron-left" icons="only" class="keanu-icon-button"
              [attr.aria-disabled]="current() === 0" (click)="select(current() - 1)" i18n="@@keanu.carousel.previous">Previous slide</button>
            <span class="keanu-carousel-position" role="status" aria-atomic="true">
              {{ position() }}<span class="keanu-visually-hidden"> · {{ item.title }}</span>
              <progress class="keanu-carousel-progress" [value]="current() + 1" [max]="slides().length" aria-hidden="true"></progress>
            </span>
            <button type="button" keanuButton icon="chevron-right" icons="only" class="keanu-icon-button"
              [attr.aria-disabled]="current() === slides().length - 1" (click)="select(current() + 1)" i18n="@@keanu.carousel.next">Next slide</button>
          </div>
        }
      </div>
    }
  `,
})
export class KeanuCarousel {
  readonly label = input.required<string>();
  readonly slides = input.required<readonly CarouselSlide[]>();
  readonly index = model(0);
  readonly layout = input<CarouselLayout>('feature');

  private readonly element = inject<ElementRef<HTMLElement>>(ElementRef).nativeElement;
  private readonly numbers = new Intl.NumberFormat(inject(LOCALE_ID));
  private start: Touch | undefined;
  protected readonly role = $localize`:@@keanu.carousel.role:carousel`;
  protected readonly current = computed(() => carouselIndex(this.index(), this.slides().length));
  protected readonly slide = computed(() => this.slides()[this.current()]);
  protected readonly image = computed(() => carouselImage(this.slide()?.image));
  protected readonly position = computed(() => {
    const position = this.numbers.format(this.current() + 1);
    const total = this.numbers.format(this.slides().length);
    return $localize`:@@keanu.pager.position:${position}:position: of ${total}:total:`;
  });

  // Keep the focused button available at the boundary, including while a screen reader announces a slide.
  protected select(target: number): void {
    const next = carouselIndex(target, this.slides().length);
    if (next !== this.current()) this.index.set(next);
  }

  protected keydown(event: KeyboardEvent): void {
    const target = carouselKey(event, this.current(), this.slides().length, getComputedStyle(this.element).direction === 'rtl');
    if (target === undefined) return;
    event.preventDefault();
    this.select(target);
  }

  protected begin(event: TouchEvent): void {
    this.start = event.touches.length === 1 ? event.touches[0] : undefined;
  }

  protected cancel(): void {
    this.start = undefined;
  }

  protected end(event: TouchEvent): void {
    const step = carouselSwipe(this.start, event.changedTouches[0], getComputedStyle(this.element).direction === 'rtl');
    this.cancel();
    if (step) this.select(this.current() + step);
  }
}
