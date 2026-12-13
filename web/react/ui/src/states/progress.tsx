'use client';
/**
 * A named progress bar for an operation that runs (`keanu-progress`): indeterminate until it knows how far it is (0 to
 * 100). With `percentage` it also shows how far in words at the end of its label ("40%"), in the digits of the locale
 * of its tree, for the eye: assistive technology reads the bar's own value.
 */
import type { ReactNode } from 'react';

import { type DataAttributes, host } from '../host.ts';
import { useUi } from '../provider/context.ts';

export interface ProgressProps extends DataAttributes {
  readonly label: string;
  readonly value?: number | null | undefined;
  /** Shows how far it is in words beside the label, where the value is known. */
  readonly percentage?: boolean | undefined;
}

export function Progress({ label, value = null, percentage = false, ...data }: ProgressProps): ReactNode {
  const { locale } = useUi();
  const shown =
    !percentage || value === null || !Number.isFinite(value)
      ? ''
      : new Intl.NumberFormat(locale, { style: 'percent', maximumFractionDigits: 0 }).format(Math.min(100, Math.max(0, value)) / 100);
  return host(
    'keanu-progress',
    { ...data, className: 'keanu-progress' },
    <label className="keanu-progress-field">
      <span className="keanu-progress-label">
        <span>{label}</span>
        {shown ? (
          <span className="keanu-progress-value" aria-hidden="true">
            {shown}
          </span>
        ) : null}
      </span>
      <progress className="keanu-progress-bar" max="100" value={value ?? undefined} />
    </label>,
  );
}
