'use client';
/**
 * The pages of a list: which results are on screen and of how many, the results per page, and the way to another
 * page (the two arrows, or any page by its number). One row where there is room; in a narrow place (a phone, a
 * narrow column) the page controls take a row of their own, edge to edge, with "next" under the right thumb. On a
 * phone the controls are drawn without boxes.
 *
 * `<Pager label="Pages of projects" page={page} onPageChange={setPage} size={size} onSizeChange={setSize} total={total} sizes={sizes} top={heading} />`.
 * The pager shows only when it has something to offer: more results than the smallest page holds, or a page after the
 * first. A new size keeps the first result of the page in view. After a choice (an arrow, a list chosen with a pointer
 * or a finger, a typed number confirmed with Enter) the element given as `top` is brought into view and takes the
 * focus, so reading goes on from the first result. A list stepped through with the keyboard keeps the focus instead:
 * the screen must keep the pager in place while the next page loads.
 *
 * Variants: `layout="minimal"` offers previous and next only, beside the range; `icons` draws the arrows (`only`, the
 * default, named in a tooltip), the arrows with the words (`leading`) or the words (`none`); `density` for its spacing.
 *
 * The arithmetic is `pagerModel` of `@keanui/ui-core`; this module binds it to the elements.
 */
import { LISTED_PAGES, pageAfterResize, type PagerLayout, pagerModel, typedPage } from '@keanui/ui-core';
import type { Density, Icons } from '@keanui/ui-core';
import { type ReactNode, useEffect, useEffectEvent, useRef } from 'react';

import { classes, type DataAttributes, host } from '../host.ts';
import { Icon } from '../icon/icon.tsx';
import { useUi } from '../provider/context.ts';
import { useChosenDensity, useChosenIcons } from '../provider/options.ts';
import { useText } from '../provider/texts.ts';
import { DensityRegion } from '../variants/density.tsx';
import { densityProps } from '../variants/sizes.ts';
import { useTooltip } from '../variants/tooltip.tsx';

/** Every control (`full`): the size, any page and the arrows; or previous and next only (`minimal`), with the range. */
export type { PagerLayout } from '@keanui/ui-core';

/** Anything that can take the focus and be brought into view: the element where a list starts. */
export interface ListTop {
  focus(options?: FocusOptions): void;
  scrollIntoView?(options?: ScrollIntoViewOptions): void;
}

export interface PagerProps extends DataAttributes {
  /** The page on screen, counted from zero as the API does. */
  readonly page: number;
  readonly onPageChange: (page: number) => void;
  /** The results per page. */
  readonly size: number;
  readonly onSizeChange?: ((size: number) => void) | undefined;
  /** The results that match the list's search and filters. */
  readonly total: number;
  /** The sizes the reader can choose from; empty for a list with one size. */
  readonly sizes?: readonly number[] | undefined;
  /** The name of the navigation, e.g. "Pages of projects". */
  readonly label: string;
  /** Where the list starts: it takes the focus on a page turn, so reading goes on from the first result. */
  readonly top?: ListTop | null | undefined;
  readonly layout?: PagerLayout | undefined;
  /** How the two buttons that turn the page are drawn: arrows (`only`), arrows and words, or words (`none`). */
  readonly icons?: Icons | undefined;
  readonly density?: Density | '' | undefined;
}

const NONE: readonly number[] = [];

export function Pager({ page, onPageChange, size, onSizeChange, total, sizes = NONE, label, top, layout = 'full', icons, density, ...data }: PagerProps): ReactNode {
  const { locale } = useUi();
  const t = useText();
  const arrows = useChosenIcons(icons, 'only');
  const value = useChosenDensity(density);
  const model = pagerModel({ page, pageSize: size, total, sizes });
  const numbers = new Intl.NumberFormat(locale);
  const number = (n: number): string => numbers.format(n);
  const { ref: previousRef, pane: previousPane } = useTooltip('', arrows === 'only');
  const { ref: nextRef, pane: nextPane } = useTooltip('', arrows === 'only');

  /**
   * Whether the list in use is worked from the keyboard. On Windows and Linux an arrow key on a closed list changes
   * it at once: the results follow each step and the focus stays on the list, as it would not if every step sent the
   * reader to the top.
   */
  const keys = useRef(false);
  /** Whether the key before a typed page number took effect was Enter: only then is it a choice to go and read. */
  const confirmed = useRef(false);
  const typed = useRef<HTMLInputElement>(null);

  /** Brings the start of the list into view (only if it is out of it) and gives it the focus. */
  const arrive = (): void => {
    top?.scrollIntoView?.({ block: 'nearest' });
    top?.focus({ preventScroll: true });
  };
  /** Another page; `fromTop` when the choice was made once (a button, a pointer, Enter), not stepped through. */
  const choose = (to: number, fromTop: boolean): void => {
    if (fromTop) arrive();
    onPageChange(to);
  };
  /** A new size starts from the page that holds the first result now on screen. */
  const resize = (to: number): void => {
    const first = pageAfterResize(page, size, to);
    if (!keys.current) arrive();
    onSizeChange?.(to);
    onPageChange(first);
  };
  /**
   * A typed page number: past either end it is the nearest page; anything else leaves the page as it is. Confirmed
   * with Enter it is a choice to go and read; stepped with the arrows, or left with Tab or a tap elsewhere, it
   * changes the page and leaves the reader where they are.
   */
  const type = useEffectEvent((field: HTMLInputElement): void => {
    const to = typedPage(field.value, page, model.count);
    field.value = String(to + 1);
    if (to !== page) choose(to, confirmed.current);
  });

  // The typed number is taken when the field commits (the `change` event: Enter or leaving it), not at each key.
  const typing = model.shown && model.last > 1 && layout === 'full' && model.last > LISTED_PAGES;
  useEffect(() => {
    const field = typed.current;
    if (!typing || !field) return;
    const commit = (): void => type(field);
    field.addEventListener('change', commit);
    return () => field.removeEventListener('change', commit);
  }, [typing]);
  // The field shows the page on screen, whoever changed it.
  useEffect(() => {
    if (typed.current) typed.current.value = String(page + 1);
  }, [page, typing]);

  const turn = (to: number): void => choose(to, true);
  const range = ((): string => {
    const shown = model.range;
    if (shown.kind === 'position') return t('keanu.pager.position', { position: number(shown.position), total: number(shown.total) });
    return t('keanu.pager.range', { first: number(shown.first), last: number(shown.last), total: number(shown.total) });
  })();

  const arrowClass = classes(arrows === 'only' ? 'keanu-icon-button' : 'keanu-button');
  return (
    <>
      {host(
        'keanu-pager',
        { ...data, className: 'keanu-pager', 'data-layout': layout, 'data-icons': arrows, ...densityProps(value) },
        <DensityRegion value={value}>
          {model.shown ? (
            <nav className="keanu-pager-nav" aria-label={label}>
              <p className="keanu-pager-range">{range}</p>
              {model.options.length > 1 && layout === 'full' ? (
                <label className="keanu-pager-label">
                  <span className="keanu-pager-name">{t('keanu.pager.perPage')}</span>
                  <select
                    className="keanu-pager-field"
                    data-pager="size"
                    value={size}
                    onPointerDown={() => void (keys.current = false)}
                    onKeyDown={() => void (keys.current = true)}
                    onChange={(event) => resize(+event.currentTarget.value)}
                  >
                    {model.options.map((option) => (
                      <option key={option} value={option}>
                        {option}
                      </option>
                    ))}
                  </select>
                </label>
              ) : null}
              {model.last > 1 ? (
                <div className="keanu-pager-turn">
                  <button
                    type="button"
                    ref={previousRef}
                    className={classes('keanu-pager-previous', arrowClass)}
                    data-pager="previous"
                    aria-label={t('keanu.pager.previous')}
                    disabled={page === 0}
                    onClick={() => turn(page - 1)}
                  >
                    {arrows !== 'none' ? <Icon name="chevron-left" /> : null}
                    {arrows !== 'only' ? <span className="keanu-pager-word">{t('keanu.pager.previousWord')}</span> : null}
                  </button>
                  {layout === 'full' ? (
                    <span className="keanu-pager-jump">
                      {model.last <= LISTED_PAGES ? (
                        <label className="keanu-pager-label">
                          <span className="keanu-pager-name">{t('keanu.pager.page')}</span>
                          <select
                            className="keanu-pager-field"
                            data-pager="page"
                            value={String(page + 1)}
                            onPointerDown={() => void (keys.current = false)}
                            onKeyDown={() => void (keys.current = true)}
                            onChange={(event) => choose(+event.currentTarget.value - 1, !keys.current)}
                          >
                            {model.pages.map((index) => (
                              <option key={index}>{index + 1}</option>
                            ))}
                          </select>
                        </label>
                      ) : (
                        <label className="keanu-pager-label">
                          <span className="keanu-pager-name">{t('keanu.pager.page')}</span>
                          {/* No digits-only keypad (inputmode): on an iPhone it has no key to confirm the number with. */}
                          <input
                            className="keanu-pager-field"
                            ref={typed}
                            data-pager="page"
                            type="number"
                            enterKeyHint="go"
                            min="1"
                            max={model.count}
                            defaultValue={page + 1}
                            onKeyDown={(event) => void (confirmed.current = event.key === 'Enter')}
                          />
                        </label>
                      )}
                      <span className="keanu-pager-of">{t('keanu.pager.of', { COUNT: number(model.count) })}</span>
                    </span>
                  ) : null}
                  <button
                    type="button"
                    ref={nextRef}
                    className={classes('keanu-pager-next', arrowClass)}
                    data-pager="next"
                    aria-label={t('keanu.pager.next')}
                    disabled={page >= model.count - 1}
                    onClick={() => turn(page + 1)}
                  >
                    {arrows !== 'only' ? <span className="keanu-pager-word">{t('keanu.pager.nextWord')}</span> : null}
                    {arrows !== 'none' ? <Icon name="chevron-right" /> : null}
                  </button>
                </div>
              ) : null}
            </nav>
          ) : null}
        </DensityRegion>,
      )}
      {previousPane}
      {nextPane}
    </>
  );
}
