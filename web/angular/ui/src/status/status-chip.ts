import { ChangeDetectionStrategy, Component, computed, effect, inject, input } from '@angular/core';
import type { IconName } from '@keanui/design';

import { KeanuIcon } from '../icon/icon';
import { KeanuDensity } from '../variants/density';
import { KeanuTooltip } from '../variants/tooltip';
import { chosenIcons, KEANU_UI_OPTIONS, type Icons } from '../variants/variants';

/** What a status means; each tone takes a pair of colour roles of the brand. */
export type StatusTone = 'positive' | 'attention' | 'critical' | 'info' | 'neutral';

const ICONS: Record<StatusTone, IconName> = {
  positive: 'check-circle',
  attention: 'warning',
  critical: 'error',
  info: 'info',
  neutral: 'remove',
};

/**
 * A status as a small label: `<keanu-status-chip tone="attention">Waiting</keanu-status-chip>`.
 * The screen maps its own states to a label and a tone; the words keep statuses
 * apart without the colour. Text, not a control: it takes no focus and has no role.
 *
 * Variants: `icons="leading"` draws the icon of the tone (or `icon`) before the words; `icons="only"` draws it
 * alone, the words kept for assistive technology and shown in a tooltip on hover and focus, which is why only then
 * the chip takes the focus. `density` for its height.
 */
@Component({
  selector: 'keanu-status-chip',
  imports: [KeanuIcon],
  changeDetection: ChangeDetectionStrategy.OnPush,
  hostDirectives: [{ directive: KeanuDensity, inputs: ['keanuDensity: density'] }, KeanuTooltip],
  host: {
    class: 'keanu-status-chip',
    '[attr.data-tone]': 'tone()',
    '[attr.data-icons]': 'shown()',
    '[attr.tabindex]': "shown() === 'only' ? 0 : null",
  },
  template: `@if (shown() !== 'none') {
      <keanu-icon class="keanu-status-icon" [name]="icon() ?? toneIcons[tone()]" />
    }<span class="keanu-status-label" [class.keanu-visually-hidden]="shown() === 'only'"><ng-content /></span>`,
})
export class KeanuStatusChip {
  readonly tone = input.required<StatusTone>();
  readonly icons = input<Icons | undefined>(undefined);
  /** An icon of the design set in place of the one of the tone. */
  readonly icon = input<IconName | undefined>(undefined);
  private readonly options = inject(KEANU_UI_OPTIONS);
  protected readonly shown = computed(() => chosenIcons(this.icons(), this.options, 'none'));
  protected readonly toneIcons = ICONS;

  constructor() {
    const tooltip = inject(KeanuTooltip, { self: true });
    effect(() => tooltip.enabled.set(this.shown() === 'only'));
  }
}
