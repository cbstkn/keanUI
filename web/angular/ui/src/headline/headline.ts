import { NgTemplateOutlet } from '@angular/common';
import { ChangeDetectionStrategy, Component, input } from '@angular/core';
import type { HeadlineAlign, HeadlineLevel, HeadlineSize } from '@keanui/ui-core';

export type { HeadlineAlign, HeadlineLevel, HeadlineSize } from '@keanui/ui-core';

/**
 * One thought in large type: `<div kHeadline size="display" [level]="1" heading="Every order in one place." quiet="You
 * always know the next." lead="…"><button type="button" kButton variant="primary">Start</button></div>`. Both sentences
 * are one heading; `quiet` only stands back. The actions go inside. A working screen has a `kPageHeader` instead.
 */
@Component({
  selector: 'keanu-headline, div[kHeadline]',
  imports: [NgTemplateOutlet],
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: {
    class: 'keanu-headline',
    '[attr.data-size]': 'size()',
    '[attr.data-align]': 'align()',
  },
  templateUrl: './headline.html',
})
export class KeanuHeadline {
  readonly heading = input.required<string>();
  /** A second sentence of the same heading, in a quieter ink. */
  readonly quiet = input<string>();
  /** One or two sentences under the heading. */
  readonly lead = input<string>();
  readonly size = input<HeadlineSize>('section');
  readonly align = input<HeadlineAlign>('start');
  /** The level of the heading in the page: 1 once, for its opening. */
  readonly level = input<HeadlineLevel>(2);
}
