import { Directive, input } from '@angular/core';
import type { CardPadding, CardSurface } from '@keanui/ui-core';

export type { CardPadding, CardSurface } from '@keanui/ui-core';

/**
 * Group related content on a themed surface. Keep the host's semantics, e.g.
 * `<article kCard surface="raised">…</article>`. Choose `padding="none"` for edge-to-edge content.
 */
@Directive({
  selector: '[kCard], [keanuCard]',
  host: {
    class: 'keanu-card',
    '[attr.data-surface]': 'surface()',
    '[attr.data-padding]': 'padding()',
  },
})
export class KeanuCard {
  readonly surface = input<CardSurface>('panel');
  readonly padding = input<CardPadding>('standard');
}
