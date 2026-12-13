'use client';
/**
 * A density of `@keanui/design` for a region and what is inside it (`[keanuDensity]`): `<Density value="compact"
 * render={<form />}>`. It sets the density's sizes on its element, so the buttons and fields inside follow, and marks
 * it `data-keanu-density` for the components' own spacing. Without a value it takes the density of the region around
 * it, then the application's, then leaves the brand's. Every component with a `density` prop carries it the same way.
 */
import type { Density as DensityName } from '@keanui/ui-core';
import { useRender } from '@base-ui/react/use-render';
import type { HTMLAttributes, ReactNode, Ref } from 'react';

import type { RenderProp } from '../host.ts';
import { DensityContext, useChosenDensity } from '../provider/options.ts';
import { densityProps } from './sizes.ts';

/** The densities of the tokens; without one a component takes the brand's. */
export type Density = DensityName;

export interface DensityProps extends HTMLAttributes<HTMLElement> {
  /** The density of the region; empty or none for the one around it. */
  readonly value?: Density | '' | undefined;
  readonly render?: RenderProp | undefined;
  readonly ref?: Ref<HTMLElement> | undefined;
  readonly children?: ReactNode;
}

export function Density({ value, render, ref, children, style, ...rest }: DensityProps): ReactNode {
  const chosen = useChosenDensity(value);
  const element = useRender({ defaultTagName: 'div', render, ref, props: { ...rest, ...densityProps(chosen, style), children } });
  return <DensityContext value={chosen}>{element}</DensityContext>;
}

/** The region a component with a `density` prop makes of itself: what is inside takes its density. */
export function DensityRegion({ value, children }: { readonly value: Density | undefined; readonly children?: ReactNode }): ReactNode {
  return <DensityContext value={value}>{children}</DensityContext>;
}
