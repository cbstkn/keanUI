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
 * `<div kCarousel label="Projects" [slides]="projects"></div>` manages its own position. Bind `[(index)]` to
 * synchronize a zero-based position with the application. Arrow keys, Home and End work on either button.
 */
@Component({
  selector: 'keanu-carousel, div[kCarousel]',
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
  templateUrl: './carousel.html',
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
