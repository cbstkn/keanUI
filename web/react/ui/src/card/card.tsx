import type { CardPadding, CardSurface } from '@keanui/ui-core';
import type { HTMLAttributes, ReactNode, Ref } from 'react';

import { classes, renderElement, type RenderProp } from '../host.ts';

export type { CardPadding, CardSurface } from '@keanui/ui-core';

export interface CardProps extends HTMLAttributes<HTMLElement> {
  readonly surface?: CardSurface | undefined;
  readonly padding?: CardPadding | undefined;
  readonly render?: RenderProp | undefined;
  readonly ref?: Ref<HTMLElement> | undefined;
}

/**
 * Group related content on a themed surface. Keep the host's semantics, e.g.
 * `<Card render={<article />} surface="raised">…</Card>`. Choose `padding="none"` for edge-to-edge content.
 */
export function Card({ surface = 'panel', padding = 'standard', render, className, ...rest }: CardProps): ReactNode {
  const props = { ...rest, className: classes('keanu-card', className), 'data-surface': surface, 'data-padding': padding };
  return renderElement(render, 'div', props);
}
