'use client';
/**
 * The heading of a screen and its actions in one accessible layout (`keanu-page-header`). The actions go inside, beside
 * the title at the end of its line; with less room than 8 letters' widths for the title they go to the line under it.
 * On a phone it is one line where it fits; the context and the description stay for a screen reader unless
 * `phoneDetails` keeps them shown. The header can stand for the start of the page: its handle focuses the title and
 * brings it into view.
 *
 * Variants: `layout="stacked"` puts the actions under the title; `icons` chooses for the `Button` actions inside;
 * `density` for its spacing and its buttons.
 */
import type { Density, Icons } from '@keanui/ui-core';
import { type ReactNode, type Ref, useImperativeHandle, useRef } from 'react';

import { type DataAttributes, host } from '../host.ts';
import { useChosenDensity } from '../provider/options.ts';
import { DensityRegion } from '../variants/density.tsx';
import { IconsAround } from '../variants/icons-around.tsx';
import { densityProps } from '../variants/sizes.ts';

/** The actions beside the title, at the end of its line (`inline`), or on a line of their own under it (`stacked`). */
export type PageHeaderLayout = 'inline' | 'stacked';

/** What a page does with its header as the start of the page. */
export interface PageHeaderHandle {
  focus(options?: FocusOptions): void;
  scrollIntoView(options?: ScrollIntoViewOptions): void;
}

export interface PageHeaderProps extends DataAttributes {
  readonly title: string;
  /** A line above the title: where the screen is (an area, a parent record). */
  readonly context?: string | undefined;
  readonly description?: string | undefined;
  readonly layout?: PageHeaderLayout | undefined;
  /** The icons of the `Button` actions inside; each button's own, or the application's, without it. */
  readonly icons?: Icons | undefined;
  readonly density?: Density | '' | undefined;
  /** Keeps the context and the description shown on a phone, where the header otherwise leaves them to a screen reader. */
  readonly phoneDetails?: boolean | undefined;
  readonly children?: ReactNode;
  readonly ref?: Ref<PageHeaderHandle> | undefined;
}

export function PageHeader({ title, context = '', description = '', layout = 'inline', icons, density, phoneDetails = false, children, ref, ...data }: PageHeaderProps): ReactNode {
  const heading = useRef<HTMLHeadingElement>(null);
  useImperativeHandle(ref, () => ({
    focus: (options) => heading.current?.focus(options),
    scrollIntoView: (options) => heading.current?.scrollIntoView(options),
  }));
  const value = useChosenDensity(density);
  return host(
    'keanu-page-header',
    { ...data, className: 'keanu-page-header', 'data-layout': layout, 'data-phone-details': phoneDetails ? '' : undefined, ...densityProps(value) },
    <header className="keanu-page-header-row">
      <div className="keanu-page-header-heading">
        {context ? <p className="keanu-page-header-context">{context}</p> : null}
        <h1 className="keanu-page-header-title" ref={heading} tabIndex={-1}>
          {title}
        </h1>
      </div>
      <div className="keanu-page-header-actions">
        <DensityRegion value={value}>
          <IconsAround icons={icons}>{children}</IconsAround>
        </DensityRegion>
      </div>
      {description ? <p className="keanu-page-header-description">{description}</p> : null}
    </header>,
  );
}
