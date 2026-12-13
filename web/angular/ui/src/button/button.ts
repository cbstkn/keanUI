import { ChangeDetectionStrategy, Component, computed, effect, inject, input } from '@angular/core';
import type { IconName } from '@keanui/design';

import { KeanuIcon } from '../icon/icon';
import { KeanuDensity } from '../variants/density';
import { KeanuTooltip } from '../variants/tooltip';
import { chosenIcons, KEANU_UI_OPTIONS, KeanuIconsAround, type Icons } from '../variants/variants';

/**
 * A button of the set with an icon and words: `<button type="button" keanuButton icon="add">New project</button>`,
 * drawn as `keanu-button` (add `keanu-button-primary` or `keanu-button-danger` as before). `icons` says where the
 * icon goes: before the words (`leading`, the default when it has one), nowhere (`none`), or in their place
 * (`only`): a 44 px square whose words stay its name for assistive technology and show in a tooltip on hover and
 * focus. Without an icon it shows its words whatever it is asked. A page header chooses for the actions inside it,
 * the application for every button (`provideKeanuUi`); the button's own input wins. Also on a link: `a[keanuButton]`.
 */
@Component({
  // An attribute: a button stays a button (its type, its form, its focus), and a link a link.
  // eslint-disable-next-line @angular-eslint/component-selector
  selector: 'button[keanuButton], a[keanuButton]',
  imports: [KeanuIcon],
  changeDetection: ChangeDetectionStrategy.OnPush,
  hostDirectives: [{ directive: KeanuDensity, inputs: ['keanuDensity: density'] }, KeanuTooltip],
  host: {
    class: 'keanu-button keanu-button-host',
    '[class.keanu-button-icon-only]': "shown() === 'only'",
  },
  template: `@if (shown() !== 'none') {
      <keanu-icon [name]="icon()!" />
    }<span class="keanu-button-label" [class.keanu-visually-hidden]="shown() === 'only'"><ng-content /></span>`,
})
export class KeanuButton {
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
