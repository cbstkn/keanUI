/**
 * The sizes of a density of `@keanui/design` as the custom properties the buttons and fields read
 * (`--keanu-control-padding-block`, `-inline`, `--keanu-gap`, `--keanu-row-height`), in pixels. They are set through
 * the CSSOM (React's `style`, `style.setProperty`), which a strict content security policy allows.
 */
import { tokens } from '@keanui/design';
import type { Density } from '@keanui/ui-core';
import type { CSSProperties } from 'react';

const px = (value: number | undefined): string | undefined => (value === undefined ? undefined : `${value}px`);

/** The custom properties of a density; none for the brand's. */
export function densityStyle(density: Density | undefined): Readonly<Record<string, string>> {
  if (!density) return {};
  const sizes = tokens.density[density];
  const entries: [string, string | undefined][] = [
    ['--keanu-control-padding-block', px(sizes.controlPaddingBlock)],
    ['--keanu-control-padding-inline', px(sizes.controlPaddingInline)],
    ['--keanu-gap', px(sizes.gap)],
    ['--keanu-row-height', px(sizes.rowHeight)],
  ];
  return Object.fromEntries(entries.filter((entry): entry is [string, string] => entry[1] !== undefined));
}

/** What an element carries for a density: `data-keanu-density` and the sizes, after any style of its own. */
export function densityProps(density: Density | undefined, style?: CSSProperties): { 'data-keanu-density'?: Density; style?: CSSProperties } {
  if (!density) return style ? { style } : {};
  return { 'data-keanu-density': density, style: { ...style, ...densityStyle(density) } };
}

/** The density's sizes on an element outside any component: the pane of a dialog in the overlay. */
export function applyDensity(element: HTMLElement, density: Density | undefined): void {
  if (!density) return;
  element.setAttribute('data-keanu-density', density);
  for (const [name, value] of Object.entries(densityStyle(density))) element.style.setProperty(name, value);
}
