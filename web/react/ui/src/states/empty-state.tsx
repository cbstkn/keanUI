'use client';
/**
 * An empty list that says why it is empty (`keanu-empty-state`), with the words of its kind or the screen's own title;
 * what goes with it (the button that adds the first item) goes inside. Its title is a heading of level 2, or of the
 * level of its place (`headingLevel`, 2 to 4).
 *
 * Variants: `icons="none"` leaves out the icon (an empty state keeps its words, so `only` draws it above them);
 * `density` for its padding.
 */
import type { IconName } from '@keanui/design';
import type { Density, Icons, MessageId } from '@keanui/ui-core';
import { createElement, type ReactNode } from 'react';

import { type DataAttributes, host } from '../host.ts';
import { Icon } from '../icon/icon.tsx';
import { useChosenDensity, useChosenIcons } from '../provider/options.ts';
import { useText } from '../provider/texts.ts';
import { DensityRegion } from '../variants/density.tsx';
import { densityProps } from '../variants/sizes.ts';

/**
 * Why a list is empty: nothing yet (`first-use`), nothing that matches the filters (`filtered-empty`), no right to see
 * it (`no-permission`), nothing to show at all (`no-data`).
 */
export type EmptyStateKind = 'first-use' | 'filtered-empty' | 'no-permission' | 'no-data';

const KINDS: Record<EmptyStateKind, { readonly icon: IconName; readonly title: MessageId; readonly help: MessageId }> = {
  'first-use': { icon: 'add', title: 'keanu.empty.firstUse.title', help: 'keanu.empty.firstUse.help' },
  'filtered-empty': { icon: 'search-off', title: 'keanu.empty.filtered.title', help: 'keanu.empty.filtered.help' },
  'no-permission': { icon: 'lock', title: 'keanu.empty.permission.title', help: 'keanu.empty.permission.help' },
  'no-data': { icon: 'inbox', title: 'keanu.empty.noData.title', help: 'keanu.empty.noData.help' },
};

export interface EmptyStateProps extends DataAttributes {
  readonly kind?: EmptyStateKind | undefined;
  /** The screen's own heading in place of the words of the kind (the help line then goes too). */
  readonly title?: string | undefined;
  /** An icon of the design set in place of the one of the kind. */
  readonly icon?: IconName | undefined;
  /** The level of its heading, from 2 to 4: one under the heading of the place it is in. */
  readonly headingLevel?: number | undefined;
  /** `none` leaves out the icon. */
  readonly icons?: Icons | undefined;
  readonly density?: Density | '' | undefined;
  readonly children?: ReactNode;
}

export function EmptyState({ kind = 'first-use', title = '', icon, headingLevel = 2, icons, density, children, ...data }: EmptyStateProps): ReactNode {
  const text = useText();
  const shownIcons = useChosenIcons(icons, 'leading');
  const value = useChosenDensity(density);
  const words = KINDS[kind];
  const level = Math.min(4, Math.max(2, Math.round(headingLevel) || 2));
  return host(
    'keanu-empty-state',
    { ...data, className: 'keanu-empty-state', ...densityProps(value) },
    <section className="keanu-empty-state-body">
      {shownIcons !== 'none' ? <Icon className="keanu-empty-state-icon" name={icon ?? words.icon} /> : null}
      {createElement(`h${level}`, { className: 'keanu-empty-state-heading' }, title || <span>{text(words.title)}</span>)}
      {title ? null : (
        <p className="keanu-empty-state-help">
          <span>{text(words.help)}</span>
        </p>
      )}
      <DensityRegion value={value}>{children}</DensityRegion>
    </section>,
  );
}
