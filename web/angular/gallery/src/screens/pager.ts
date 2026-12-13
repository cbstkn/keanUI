import { ChangeDetectionStrategy, Component, inject, signal } from '@angular/core';
import { KeanuPageHeader, KeanuPager } from '@keanui/ui';

import { LOOK, lookName } from '../look';

/** One pager in each position: each keeps its own page, so all can be turned. */
@Component({
  selector: 'gallery-pager',
  imports: [KeanuPageHeader, KeanuPager],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <keanu-page-header
      data-first-view="status"
      title="Pager"
      i18n-title="@@gallery.pager.heading"
      [context]="lookName"
      description="Under a list: the range, the results per page and the page. On a phone, two rows."
      i18n-description="@@gallery.pager.description"
    />
    <div class="gallery-pagers" data-gallery="pagers">
      <section class="gallery-section" aria-labelledby="first-heading">
        <h2 id="first-heading" #first tabindex="-1" i18n="@@gallery.pager.first">First page</h2>
        <keanu-pager
          data-first-view="action"
          label="Pages of the first example"
          i18n-label="@@gallery.pager.firstLabel"
          [(page)]="firstPage"
          [(size)]="firstSize"
          [total]="95"
          [sizes]="[10, 25, 50]"
          [top]="first"
        />
      </section>
      <section class="gallery-section" aria-labelledby="middle-heading">
        <h2 id="middle-heading" #middle tabindex="-1" i18n="@@gallery.pager.middle">A middle page</h2>
        <keanu-pager
          label="Pages of the second example"
          i18n-label="@@gallery.pager.middleLabel"
          [(page)]="middlePage"
          [(size)]="middleSize"
          [total]="95"
          [sizes]="[10, 25, 50]"
          [top]="middle"
        />
      </section>
      <section class="gallery-section" aria-labelledby="last-heading">
        <h2 id="last-heading" #last tabindex="-1" i18n="@@gallery.pager.last">Last page</h2>
        <keanu-pager
          label="Pages of the third example"
          i18n-label="@@gallery.pager.lastLabel"
          [(page)]="lastPage"
          [(size)]="lastSize"
          [total]="95"
          [sizes]="[10, 25, 50]"
          [top]="last"
        />
      </section>
    </div>
    <section class="gallery-section" aria-labelledby="many-heading">
      <h2 id="many-heading" #many tabindex="-1" i18n="@@gallery.pager.many">Many pages</h2>
      <p class="gallery-note" i18n="@@gallery.pager.many.note">Past a hundred pages the page is typed, not chosen from a list.</p>
      <keanu-pager
        label="Pages of the fourth example"
        i18n-label="@@gallery.pager.manyLabel"
        [(page)]="manyPage"
        [(size)]="manySize"
        [total]="2400"
        [top]="many"
      />
    </section>
    <section class="gallery-section" aria-labelledby="one-heading">
      <h2 id="one-heading" #one tabindex="-1" i18n="@@gallery.pager.one">One page</h2>
      <p class="gallery-note" i18n="@@gallery.pager.one.note">Seven results fit on the smallest page: the pager stays hidden.</p>
      <keanu-pager
        label="Pages of the fifth example"
        i18n-label="@@gallery.pager.oneLabel"
        [(page)]="onePage"
        [(size)]="oneSize"
        [total]="7"
        [sizes]="[10, 25, 50]"
        [top]="one"
      />
    </section>
  `,
})
export class PagerScreen {
  protected readonly lookName = lookName(inject(LOOK));
  protected readonly firstPage = signal(0);
  protected readonly firstSize = signal(10);
  protected readonly middlePage = signal(4);
  protected readonly middleSize = signal(10);
  protected readonly lastPage = signal(9);
  protected readonly lastSize = signal(10);
  protected readonly manyPage = signal(119);
  protected readonly manySize = signal(10);
  protected readonly onePage = signal(0);
  protected readonly oneSize = signal(10);
}
