'use client';
/**
 * One choice of a few, as segments of one track: `<SegmentedControl label="View" options={views} value={view}
 * onValueChange={setView} />`. A radio group (APG radio) of native radios, each in the label that is its segment, so
 * the browser gives the keys: Tab reaches the chosen one, the arrows move and choose. `label` names the group,
 * visually hidden unless `showLabel`. Variants: `icons="leading"` draws each option's icon before its words, `fill`
 * shares the width of the row between the segments, `density` their padding. For more than five options, use a list.
 *
 * The twin of `keanu-segmented-control`: the same element, which takes no box (`display: contents`) and carries the
 * density's sizes for what is inside, around the fieldset that is the component. The segment reads its radio's own
 * state (`:checked`, `:disabled`), so no attribute mirrors it. Without `value` it keeps its own choice, from
 * `defaultValue`.
 */
import type { IconName } from '@keanui/design';
import { type Density, formatNumber } from '@keanui/ui-core';
import { type ReactNode, type Ref, useId, useState } from 'react';

import { classes, type DataAttributes, host } from '../host.ts';
import { Icon } from '../icon/icon.tsx';
import { useUi } from '../provider/context.ts';
import { useChosenDensity } from '../provider/options.ts';
import { DensityRegion } from '../variants/density.tsx';
import { densityProps } from '../variants/sizes.ts';

/** One option of a segmented control. */
export interface SegmentedOption {
  readonly value: string;
  readonly label: string;
  /** A count beside the label, written in the language of the page. */
  readonly count?: number | undefined;
  readonly icon?: IconName | undefined;
  readonly disabled?: boolean | undefined;
}

export interface SegmentedControlProps extends DataAttributes {
  /** The name of the group. */
  readonly label: string;
  readonly disabled?: boolean | undefined;
  readonly busy?: boolean | undefined;
  readonly invalid?: boolean | undefined;
  readonly describedBy?: string | undefined;
  readonly onBlur?: (() => void) | undefined;
  readonly inputRef?: Ref<HTMLInputElement> | undefined;
  readonly options: readonly SegmentedOption[];
  /** The value of the chosen option; none chosen while it matches no option. Leave it out to let the control keep it. */
  readonly value?: string | undefined;
  /** The choice the control starts with when it keeps its own. */
  readonly defaultValue?: string | undefined;
  readonly onValueChange?: ((value: string) => void) | undefined;
  readonly icons?: 'none' | 'leading' | undefined;
  readonly fill?: boolean | undefined;
  readonly showLabel?: boolean | undefined;
  /** The name of the radios; one is made up when none is given. */
  readonly name?: string | undefined;
  readonly density?: Density | '' | undefined;
}

export function SegmentedControl({
  label,
  options,
  value,
  defaultValue,
  onValueChange,
  icons = 'none',
  fill = false,
  showLabel = false,
  name,
  density,
  disabled,
  busy,
  invalid,
  describedBy,
  onBlur,
  inputRef,
  ...data
}: SegmentedControlProps): ReactNode {
  const { locale } = useUi();
  const chosenDensity = useChosenDensity(density);
  const [own, setOwn] = useState(defaultValue);
  // A name of the form Angular makes, from an id React keeps the same on the server and in the browser.
  const fallbackName = `keanu-segmented-control-${useId().replace(/[^\w-]/g, '')}`;
  const chosen = value === undefined ? own : value;
  const focusable = inputRef && (options.find((option) => option.value === chosen && !option.disabled)
    ?? options.find((option) => !option.disabled));
  const choose = (next: string) => {
    if (value === undefined) setOwn(next);
    onValueChange?.(next);
  };
  return host(
    'keanu-segmented-control',
    { ...data, ...densityProps(chosenDensity, { display: 'contents' }) },
    <DensityRegion value={chosenDensity}>
      <fieldset
        className="keanu-segmented-control"
        role="radiogroup"
        aria-busy={busy || undefined}
        aria-invalid={invalid || undefined}
        aria-describedby={describedBy}
        onBlur={(event) => {
          if (!event.currentTarget.contains(event.relatedTarget)) onBlur?.();
        }}
        data-keanu-density={chosenDensity}
        data-icons={icons}
        data-fill={fill ? '' : undefined}
        data-show-label={showLabel ? '' : undefined}
      >
        <legend className={classes('keanu-segmented-control-legend', !showLabel && 'keanu-visually-hidden')}>{label}</legend>
        {options.map((option) => (
          <label key={option.value} className="keanu-segmented-control-option">
            <input
              type="radio"
              className="keanu-segmented-control-input"
              name={name ?? fallbackName}
              value={option.value}
              checked={option.value === chosen}
              disabled={disabled || option.disabled || false}
              ref={option === focusable ? inputRef : undefined}
              onChange={() => choose(option.value)}
            />
            {icons === 'leading' && option.icon ? <Icon name={option.icon} /> : null}
            <span className="keanu-segmented-control-label">{option.label}</span>
            {option.count !== undefined ? <span className="keanu-segmented-control-count">{formatNumber(locale, option.count)}</span> : null}
          </label>
        ))}
      </fieldset>
    </DensityRegion>,
  );
}
