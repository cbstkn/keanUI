import { computed, Directive, inject, input, type Signal } from '@angular/core';
import { type Density, tokens } from '@keanui/design';

import { KEANU_UI_OPTIONS } from './variants';

/** The custom properties of a density, from the tokens of @keanui/design, in pixels. */
function sizes(density: Density | undefined): { block: string | null; inline: string | null; gap: string | null; row: string | null } {
  const chosen = density ? tokens.density[density] : undefined;
  const px = (value: number | undefined) => (value === undefined ? null : `${value}px`);
  return {
    block: px(chosen?.controlPaddingBlock),
    inline: px(chosen?.controlPaddingInline),
    gap: px(chosen?.gap),
    row: px(chosen?.rowHeight),
  };
}

/**
 * A density of @keanui/design for a region and what is inside it: `<form kDensity="compact">`. It sets the
 * density's sizes (`--keanu-control-padding-block`, `-inline`, `--keanu-gap`, `--keanu-row-height`) on the element,
 * so the buttons and fields inside follow, and marks it `data-keanu-density` for the components' own spacing.
 * Without a value it takes the density of the region around it, then the application's (`provideKeanuUi`), then
 * leaves the brand's. Every component with a `density` input carries it. No density makes a target smaller than
 * 44 px.
 */
@Directive({
  selector: '[kDensity], [keanuDensity]',
  host: {
    '[attr.data-keanu-density]': 'value() ?? null',
    '[style.--keanu-control-padding-block]': 'sizes().block',
    '[style.--keanu-control-padding-inline]': 'sizes().inline',
    '[style.--keanu-gap]': 'sizes().gap',
    '[style.--keanu-row-height]': 'sizes().row',
  },
})
export class KeanuDensity {
  readonly kDensity = input<Density | ''>();
  readonly keanuDensity = input<Density | ''>();
  readonly density = computed(() => this.kDensity() ?? this.keanuDensity());
  private readonly around = inject(KeanuDensity, { optional: true, skipSelf: true });
  private readonly options = inject(KEANU_UI_OPTIONS);
  /** The density in use: this element's, the region's around it, the application's; none for the brand's. */
  readonly value: Signal<Density | undefined> = computed(() => this.density() || this.around?.value() || this.options.density);
  protected readonly sizes = computed(() => sizes(this.value()));
}

/** The density's sizes on an element outside any component: the pane of a dialog in the overlay. */
export function applyDensity(element: HTMLElement, density: Density | undefined): void {
  if (!density) return;
  const { block, inline, gap, row } = sizes(density);
  element.setAttribute('data-keanu-density', density);
  element.style.setProperty('--keanu-control-padding-block', block);
  element.style.setProperty('--keanu-control-padding-inline', inline);
  element.style.setProperty('--keanu-gap', gap);
  element.style.setProperty('--keanu-row-height', row);
}
