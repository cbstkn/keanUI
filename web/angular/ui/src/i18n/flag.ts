import { ChangeDetectionStrategy, Component, input } from '@angular/core';

/** The flags of the languages the package ships. */
export type FlagCode = 'it' | 'gb';

let drawn = 0;

/**
 * A round flag beside a language's name. Decoration: hidden from assistive technology,
 * so it always sits next to the name. Its colours are the flag's, not the brand's;
 * the ring keeps a white edge visible on any surface. Drawn from flag-icons
 * (MIT, THIRD_PARTY_NOTICES.md).
 */
@Component({
  selector: 'keanu-flag, span[kFlag]',
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { class: 'keanu-flag', 'aria-hidden': 'true', '[attr.data-flag]': 'code()' },
  templateUrl: './flag.html',
})
export class KeanuFlag {
  readonly code = input.required<FlagCode>();
  protected readonly clip = `keanu-flag-${++drawn}`;
}
