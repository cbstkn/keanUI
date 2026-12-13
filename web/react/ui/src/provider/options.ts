'use client';
/**
 * The options a component takes: its own, then the region's around it (`IconsAround`, `Density`), then the
 * application's (`UiProvider options`), then its default; resolved by `chosenIcons` and `chosenDensity` of
 * `@keanui/ui-core`, never here.
 */
import { chosenDensity, chosenIcons, type Density, type Icons } from '@keanui/ui-core';
import { createContext, use } from 'react';

import { useUi } from './context.ts';

/** The icons a region chooses for the buttons inside it (`KeanuIconsAround`): the page header for its actions. */
export const IconsContext = createContext<{ readonly icons: Icons | undefined } | null>(null);

/** The density of the region around (`KeanuDensity` of the parent); none for the brand's. */
export const DensityContext = createContext<Density | undefined>(undefined);

/** The icons a component draws, from its own choice down to `fallback`. */
export function useChosenIcons(own: Icons | undefined, fallback: Icons): Icons {
  const { options } = useUi();
  return chosenIcons(own, options, fallback, use(IconsContext)?.icons);
}

/** The density in use: the component's own, the region's around it, the application's; none for the brand's. */
export function useChosenDensity(own: Density | '' | undefined): Density | undefined {
  const { options } = useUi();
  return chosenDensity(own, use(DensityContext), options);
}
