'use client';
import type { IconName } from '@keanui/design';
import {
  carouselImage,
  carouselIndex,
  carouselKey,
  type CarouselLayout,
  type CarouselSlide as Slide,
  carouselSwipe,
} from '@keanui/ui-core';
import { type KeyboardEvent, type ReactNode, type Touch, type TouchEvent, useRef, useState } from 'react';

import { Button } from '../button/button.tsx';
import { Card } from '../card/card.tsx';
import { classes, type DataAttributes, host } from '../host.ts';
import { Icon } from '../icon/icon.tsx';
import { useLocale, useText } from '../provider/texts.ts';

export type { CarouselLayout } from '@keanui/ui-core';
export type CarouselSlide = Slide<IconName>;

export interface CarouselProps extends DataAttributes {
  readonly label: string;
  readonly slides: readonly CarouselSlide[];
  readonly index?: number | undefined;
  readonly onIndexChange?: ((index: number) => void) | undefined;
  readonly layout?: CarouselLayout | undefined;
  readonly className?: string | undefined;
}

/**
 * Browse a small ordered collection at the reader's pace. Supply local image paths and a label for the group.
 * `<Carousel label="Projects" slides={projects} />` manages its own position. Pass `index` and `onIndexChange` to
 * control the zero-based position. Arrow keys, Home and End work on either button.
 */
export function Carousel({ label, slides, index, onIndexChange, layout = 'feature', className, ...rest }: CarouselProps): ReactNode {
  const t = useText();
  const locale = useLocale();
  const [internal, setInternal] = useState(0);
  const start = useRef<Touch | undefined>(undefined);
  const current = carouselIndex(index ?? internal, slides.length);
  const item = slides[current];
  const image = carouselImage(item?.image);
  const numbers = new Intl.NumberFormat(locale);
  const position = t('keanu.pager.position', { position: numbers.format(current + 1), total: numbers.format(slides.length) });

  // Keep the focused button available at the boundary, including while a screen reader announces a slide.
  function select(target: number): void {
    const next = carouselIndex(target, slides.length);
    if (next === current) return;
    if (index === undefined) setInternal(next);
    onIndexChange?.(next);
  }

  function keydown(event: KeyboardEvent<HTMLElement>): void {
    const target = carouselKey(event, current, slides.length, getComputedStyle(event.currentTarget).direction === 'rtl');
    if (target === undefined) return;
    event.preventDefault();
    select(target);
  }

  function begin(event: TouchEvent): void {
    start.current = event.touches.length === 1 ? event.touches[0] : undefined;
  }

  function cancel(): void {
    start.current = undefined;
  }

  function end(event: TouchEvent): void {
    const step = carouselSwipe(start.current, event.changedTouches[0], getComputedStyle(event.currentTarget).direction === 'rtl');
    cancel();
    if (step) select(current + step);
  }

  return host(
    'keanu-carousel',
    {
      ...rest,
      className: classes('keanu-carousel', className),
      'data-layout': layout,
      role: item ? 'group' : undefined,
      'aria-label': item ? label : undefined,
      'aria-roledescription': item ? t('keanu.carousel.role') : undefined,
      onKeyDown: keydown,
    },
    item ? (
      <Card surface="raised" padding="none">
        <div className="keanu-carousel-slide" role="group" aria-roledescription={t('keanu.carousel.slide')}
          aria-label={position} onTouchStart={begin} onTouchEnd={end} onTouchCancel={cancel}>
          {image ? (
            <img className="keanu-carousel-image" src={image} alt={item.alt ?? ''} draggable={false} />
          ) : item.icon ? (
            <div className="keanu-carousel-image"><Icon name={item.icon} /></div>
          ) : null}
          <div className="keanu-carousel-content">
            <strong className="keanu-carousel-title">{item.title}</strong>
            {item.description ? <p className="keanu-carousel-description">{item.description}</p> : null}
          </div>
        </div>
        {slides.length > 1 ? (
          <div className="keanu-carousel-controls">
            <Button type="button" icon="chevron-left" icons="only" className="keanu-icon-button"
              aria-disabled={current === 0} onClick={() => select(current - 1)}>{t('keanu.carousel.previous')}</Button>
            <span className="keanu-carousel-position" role="status" aria-atomic="true">
              {position}<span className="keanu-visually-hidden"> · {item.title}</span>
              <progress className="keanu-carousel-progress" value={current + 1} max={slides.length} aria-hidden="true" />
            </span>
            <Button type="button" icon="chevron-right" icons="only" className="keanu-icon-button"
              aria-disabled={current === slides.length - 1} onClick={() => select(current + 1)}>{t('keanu.carousel.next')}</Button>
          </div>
        ) : null}
      </Card>
    ) : null,
  );
}
