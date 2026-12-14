import { NgTemplateOutlet } from '@angular/common';
import { ChangeDetectionStrategy, Component, computed, inject, input, numberAttribute } from '@angular/core';
import type { IconName } from '@keanui/design';

import { KeanuIcon } from '../icon/icon';
import { KeanuDensity } from '../variants/density';
import { chosenIcons, KEANU_UI_OPTIONS, type Icons } from '../variants/variants';

/**
 * Why a list is empty: nothing yet (`first-use`), nothing that matches the filters
 * (`filtered-empty`), no right to see it (`no-permission`), nothing to show at all (`no-data`).
 */
export type EmptyStateKind = 'first-use' | 'filtered-empty' | 'no-permission' | 'no-data';

const ICONS: Record<EmptyStateKind, IconName> = {
  'first-use': 'add',
  'filtered-empty': 'search-off',
  'no-permission': 'lock',
  'no-data': 'inbox',
};

/**
 * An empty list that says why it is empty, with the words of its kind or the screen's
 * own title; what goes with it (the button that adds the first item) goes inside.
 * In a grid it spans every column.
 *
 * Its title is a heading of level 2, or of the level of its place (`headingLevel`, 2 to 4): an empty list under
 * a section's h2 takes 3.
 *
 * Variants: `icons="none"` leaves out the icon (an empty state keeps its words, so `only` draws it above them);
 * `density` for its padding. With an action or without is what goes inside.
 */
@Component({
  selector: 'keanu-empty-state, div[kEmptyState]',
  host: { class: 'keanu-empty-state' },
  imports: [KeanuIcon, NgTemplateOutlet],
  changeDetection: ChangeDetectionStrategy.OnPush,
  hostDirectives: [{ directive: KeanuDensity, inputs: ['keanuDensity: density'] }],
  templateUrl: './empty-state.html',
})
export class KeanuEmptyState {
  readonly kind = input<EmptyStateKind>('first-use');
  /** The screen's own heading in place of the words of the kind (the help line then goes too). */
  readonly title = input('');
  /** An icon of the design set in place of the one of the kind. */
  readonly icon = input<IconName | undefined>(undefined);
  /** The level of its heading, from 2 to 4: one under the heading of the place it is in. */
  readonly headingLevel = input(2, { transform: numberAttribute });
  /** `none` leaves out the icon. */
  readonly icons = input<Icons | undefined>(undefined);
  private readonly options = inject(KEANU_UI_OPTIONS);
  protected readonly level = computed(() => Math.min(4, Math.max(2, Math.round(this.headingLevel()) || 2)));
  protected readonly shownIcon = computed(() => this.icon() ?? ICONS[this.kind()]);
  protected readonly shownIcons = computed(() => chosenIcons(this.icons(), this.options, 'leading'));
}
