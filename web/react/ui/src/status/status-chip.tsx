'use client';
/**
 * A status as a small label (`keanu-status-chip`): `<StatusChip tone="attention">Waiting</StatusChip>`. The screen maps
 * its own states to a label and a tone; the words keep statuses apart without the colour. Text, not a control: it
 * takes no focus and has no role.
 *
 * Variants: `icons="leading"` draws the icon of the tone (or `icon`) before the words; `icons="only"` draws it alone,
 * the words kept for assistive technology and shown in a tooltip on hover and focus, which is why only then the chip
 * takes the focus. `density` for its height.
 */
import type { IconName } from '@keanui/design';
import type { Density, Icons } from '@keanui/ui-core';
import type { ReactNode } from 'react';

import { classes, type DataAttributes, host } from '../host.ts';
import { Icon } from '../icon/icon.tsx';
import { useChosenDensity, useChosenIcons } from '../provider/options.ts';
import { DensityRegion } from '../variants/density.tsx';
import { densityProps } from '../variants/sizes.ts';
import { useTooltip } from '../variants/tooltip.tsx';

/** What a status means; each tone takes a pair of colour roles of the brand. */
export type StatusTone = 'positive' | 'attention' | 'critical' | 'info' | 'neutral';

const ICONS: Record<StatusTone, IconName> = {
  positive: 'check-circle',
  attention: 'warning',
  critical: 'error',
  info: 'info',
  neutral: 'remove',
};

export interface StatusChipProps extends DataAttributes {
  readonly tone: StatusTone;
  readonly icons?: Icons | undefined;
  /** An icon of the design set in place of the one of the tone. */
  readonly icon?: IconName | undefined;
  readonly density?: Density | '' | undefined;
  readonly children?: ReactNode;
}

export function StatusChip({ tone, icons, icon, density, children, ...data }: StatusChipProps): ReactNode {
  const shown = useChosenIcons(icons, 'none');
  const value = useChosenDensity(density);
  const tooltip = useTooltip('', shown === 'only');
  return (
    <>
      {host(
        'keanu-status-chip',
        {
          ...data,
          ref: tooltip.ref,
          className: 'keanu-status-chip',
          'data-tone': tone,
          'data-icons': shown,
          tabIndex: shown === 'only' ? 0 : undefined,
          ...densityProps(value),
        },
        <DensityRegion value={value}>
          {shown !== 'none' ? <Icon className="keanu-status-icon" name={icon ?? ICONS[tone]} /> : null}
          <span className={classes('keanu-status-label', shown === 'only' && 'keanu-visually-hidden')}>{children}</span>
        </DensityRegion>,
      )}
      {tooltip.pane}
    </>
  );
}
