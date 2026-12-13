/**
 * Holds the place of a region until its data arrive (`keanu-skeleton`): grey rows, hidden from assistive technology,
 * under a label said politely ("Loading the list"). A pure component: a server component may render it.
 */
import type { ReactElement } from 'react';

import { type DataAttributes, host } from '../host.ts';

export interface SkeletonProps extends DataAttributes {
  readonly label: string;
  /** How many rows it holds, from 1 to 12; 3 without it. */
  readonly rows?: number | undefined;
}

export function Skeleton({ label, rows = 3, ...data }: SkeletonProps): ReactElement {
  const count = Math.max(1, Math.min(12, rows || 1));
  return host(
    'keanu-skeleton',
    { ...data, className: 'keanu-skeleton' },
    <span role="status" aria-live="polite">
      {label}
    </span>,
    ...Array.from({ length: count }, (_, index) => <div key={index} className="keanu-skeleton-row" aria-hidden="true" />),
  );
}
