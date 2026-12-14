import { ChangeDetectionStrategy, Component, computed, effect, inject, input } from '@angular/core';
import type { IconName } from '@keanui/design';

import { KeanuIcon } from '../icon/icon';
import { KeanuDensity } from '../variants/density';
import { KeanuTooltip } from '../variants/tooltip';
import { chosenIcons, KEANU_UI_OPTIONS, KeanuIconsAround, type Icons } from '../variants/variants';

/** The shared button styles. The unmodified button is secondary. */
export type ButtonVariant = 'secondary' | 'primary' | 'danger' | 'plain';

/**
 * Native button or link, e.g. `<button kButton variant="primary" icon="add">New project</button>`.
 * With icons="only", the projected text remains the accessible name and keyboard tooltip.
 * The local icon preference wins over the page header and application defaults.
 */
@Component({
  // An attribute: a button stays a button (its type, its form, its focus), and a link a link.
  // eslint-disable-next-line @angular-eslint/component-selector
  selector: 'button[kButton], a[kButton], button[keanuButton], a[keanuButton]',
  imports: [KeanuIcon],
  changeDetection: ChangeDetectionStrategy.OnPush,
  hostDirectives: [{ directive: KeanuDensity, inputs: ['keanuDensity: density'] }, KeanuTooltip],
  host: {
    class: 'keanu-button keanu-button-host',
    '[class.keanu-button-primary]': "variant() === 'primary'",
    '[class.keanu-button-danger]': "variant() === 'danger'",
    '[class.keanu-button-plain]': "variant() === 'plain'",
    '[class.keanu-button-icon-only]': "shown() === 'only'",
  },
  templateUrl: './button.html',
  styleUrl: './button.scss',
})
export class KeanuButton {
  readonly variant = input<ButtonVariant>('secondary');
  /** An icon of the @keanui/design set. */
  readonly icon = input<IconName | undefined>(undefined);
  readonly icons = input<Icons | undefined>(undefined);
  private readonly options = inject(KEANU_UI_OPTIONS);
  private readonly around = inject(KeanuIconsAround, { optional: true });
  /** What it draws: with no icon to show, its words. */
  protected readonly shown = computed<Icons>(() =>
    this.icon() ? chosenIcons(this.icons(), this.options, 'leading', this.around?.icons()) : 'none',
  );

  constructor() {
    const tooltip = inject(KeanuTooltip, { self: true });
    effect(() => tooltip.enabled.set(this.shown() === 'only'));
  }
}
