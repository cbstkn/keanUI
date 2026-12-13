import { ChangeDetectionStrategy, Component, computed, input } from '@angular/core';
import { iconPath, type IconName } from '@keanui/design';

/**
 * An icon of the @keanui/design set, drawn inline so it takes the colour of the text
 * around it (`.keanu-icon` of the design's base styles sizes it). Decoration by
 * default; with a `label` it is an image with that name, for an icon that is the
 * only label of what it sits in.
 */
@Component({
  selector: 'keanu-icon',
  host: { class: 'keanu-icon-host' },
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `<svg
    class="keanu-icon"
    viewBox="0 -960 960 960"
    fill="currentColor"
    focusable="false"
    [attr.data-icon]="name()"
    [attr.aria-hidden]="label() ? null : 'true'"
    [attr.role]="label() ? 'img' : null"
    [attr.aria-label]="label() || null"
  >
    <path [attr.d]="path()" />
  </svg>`,
})
export class KeanuIcon {
  readonly name = input.required<IconName>();
  readonly label = input<string | undefined>(undefined);
  protected readonly path = computed(() => iconPath(this.name()));
}
