import { booleanAttribute, ChangeDetectionStrategy, Component, type ElementRef, forwardRef, input, viewChild } from '@angular/core';

import { KeanuDensity } from '../variants/density';
import { KeanuIconsAround, type Icons } from '../variants/variants';

/** The actions beside the title, at the end of its line (`inline`), or on a line of their own under it (`stacked`). */
export type PageHeaderLayout = 'inline' | 'stacked';

/**
 * The heading of a screen and its actions in one accessible layout. The actions go
 * inside the element, beside the title at the end of its line:
 * `<div kPageHeader title="Projects"><button>New project</button></div>`.
 * The actions stay beside the title while it keeps at least 8 of its letters' widths
 * (8em); with less room they go to the line under it, so a title never breaks into
 * syllables. On a phone it is one line where it fits, the title and the action; the
 * context and the description stay for a screen reader, unless `phoneDetails` keeps
 * them shown. The header can stand for the start of the page (`[top]="header"` on a
 * pager): its title takes the focus and comes into view.
 *
 * Variants: `layout="stacked"` puts the actions under the title, the description between them; `icons` chooses
 * for the `kButton` actions inside (`only` for icons with their words in a tooltip); `density` for its spacing
 * and its buttons.
 */
@Component({
  selector: 'keanu-page-header, div[kPageHeader]',
  changeDetection: ChangeDetectionStrategy.OnPush,
  hostDirectives: [{ directive: KeanuDensity, inputs: ['keanuDensity: density'] }],
  providers: [{ provide: KeanuIconsAround, useExisting: forwardRef(() => KeanuPageHeader) }],
  host: { class: 'keanu-page-header', '[attr.data-layout]': 'layout()', '[attr.data-phone-details]': "phoneDetails() ? '' : null" },
  templateUrl: './page-header.html',
})
export class KeanuPageHeader {
  readonly title = input.required<string>();
  /** A line above the title: where the screen is (an area, a parent record). */
  readonly context = input('');
  readonly description = input('');
  readonly layout = input<PageHeaderLayout>('inline');
  /** Keeps the context and the description shown on a phone, where the header otherwise leaves them to a screen reader. */
  readonly phoneDetails = input(false, { transform: booleanAttribute });
  /** The icons of the `kButton` actions inside; each button's own, or the application's, without it. */
  readonly icons = input<Icons | undefined>(undefined);
  private readonly heading = viewChild.required<ElementRef<HTMLElement>>('heading');

  focus(options?: FocusOptions): void {
    this.heading().nativeElement.focus(options);
  }

  scrollIntoView(options?: ScrollIntoViewOptions): void {
    this.heading().nativeElement.scrollIntoView(options);
  }
}
