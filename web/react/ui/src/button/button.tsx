'use client';
/**
 * A button of the set with an icon and words (`button[keanuButton]`): `<Button type="button" icon="add">New
 * project</Button>`, drawn as `keanu-button` (add `keanu-button-primary` or `keanu-button-danger` as before). `icons`
 * says where the icon goes: before the words (`leading`, the default when it has one), nowhere (`none`), or in their
 * place (`only`): a 44 px square whose words stay its name for assistive technology and show in a tooltip on hover
 * and focus. Without an icon it shows its words whatever it is asked. A page header chooses for the actions inside
 * it, the application for every button; the button's own prop wins. Also a link: `render={<a href="/x" />}`.
 */
import { useRender } from '@base-ui/react/use-render';
import type { IconName } from '@keanui/design';
import type { Density, Icons } from '@keanui/ui-core';
import type { ButtonHTMLAttributes, ReactNode, Ref } from 'react';

import { classes, type RenderProp } from '../host.ts';
import { Icon } from '../icon/icon.tsx';
import { useChosenDensity, useChosenIcons } from '../provider/options.ts';
import { DensityRegion } from '../variants/density.tsx';
import { densityProps } from '../variants/sizes.ts';
import { useTooltip } from '../variants/tooltip.tsx';

export interface ButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  /** An icon of the @keanui/design set. */
  readonly icon?: IconName | undefined;
  readonly icons?: Icons | undefined;
  readonly density?: Density | '' | undefined;
  readonly render?: RenderProp | undefined;
  readonly ref?: Ref<HTMLElement> | undefined;
}

export function Button({ icon, icons, density, render, ref, className, style, children, ...rest }: ButtonProps): ReactNode {
  const chosen = useChosenIcons(icons, 'leading');
  /** What it draws: with no icon to show, its words. */
  const shown: Icons = icon ? chosen : 'none';
  const value = useChosenDensity(density);
  const tooltip = useTooltip('', shown === 'only');
  const element = useRender({
    defaultTagName: 'button',
    render,
    ref: ref ? [ref, tooltip.ref] : tooltip.ref,
    props: {
      ...rest,
      className: classes('keanu-button keanu-button-host', shown === 'only' && 'keanu-button-icon-only', className),
      ...densityProps(value, style),
      children: (
        <DensityRegion value={value}>
          {shown !== 'none' && icon ? <Icon name={icon} /> : null}
          <span className={classes('keanu-button-label', shown === 'only' && 'keanu-visually-hidden')}>{children}</span>
        </DensityRegion>
      ),
    },
  });
  return (
    <>
      {element}
      {tooltip.pane}
    </>
  );
}
