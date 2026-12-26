import { ChangeDetectionStrategy, Component, inject } from '@angular/core';
import { KeanuButton, KeanuNotice, KeanuPageHeader, type NoticeSurface, type NoticeTone } from '@keanui/ui';

import { LOOK, lookName } from '../look';

const TONES: readonly { tone: NoticeTone; message: string }[] = [
  { tone: 'info', message: $localize`:@@gallery.notices.info:The report is prepared every night.` },
  { tone: 'success', message: $localize`:@@gallery.notices.success:Every item was delivered.` },
  { tone: 'warning', message: $localize`:@@gallery.notices.warning:Two items wait for a reply.` },
  { tone: 'error', message: $localize`:@@gallery.notices.error:The list could not be saved.` },
  { tone: 'neutral', message: $localize`:@@gallery.notices.neutral:Nothing has changed since yesterday.` },
];

/**
 * Every tone of a notice on every surface. These are on the page when it loads, not
 * the outcome of something the reader did, so they are not announced.
 */
@Component({
  selector: 'gallery-notices',
  imports: [KeanuButton, KeanuNotice, KeanuPageHeader],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div kPageHeader
      data-first-view="status"
      title="Notices"
      i18n-title="@@gallery.notices.heading"
      [context]="lookName"
      description="A message at its severity: in a page, as a banner over a region, and floating."
      i18n-description="@@gallery.notices.description"></div>
    @for (surface of surfaces; track surface.id; let first = $first) {
      <section class="gallery-section" [attr.aria-labelledby]="surface.id + '-heading'">
        <h2 [id]="surface.id + '-heading'">{{ surface.name }}</h2>
        <div class="gallery-stack" [attr.data-gallery]="'notices-' + surface.id" [attr.data-first-view]="first ? 'status' : null">
          @for (item of tones; track item.tone) {
            <div kNotice
              [tone]="item.tone"
              [surface]="surface.id"
              [message]="item.message"
              [announce]="false"
              [dismissible]="surface.id === 'toast'"
              [code]="item.tone === 'error' && surface.id !== 'inline' ? 'GA-3C7E19A0B5D2F846' : undefined"
            >
              @if (item.tone === 'error' && surface.id !== 'inline') {
                <button type="button" kButton i18n="@@gallery.retry">Try again</button>
              }
            </div>
          }
        </div>
      </section>
    }
  `,
})
export class NoticesScreen {
  protected readonly lookName = lookName(inject(LOOK));
  protected readonly tones = TONES;
  protected readonly surfaces: readonly { id: NoticeSurface; name: string }[] = [
    { id: 'inline', name: $localize`:@@gallery.notices.inline:In a page` },
    { id: 'banner', name: $localize`:@@gallery.notices.banner:Banner` },
    { id: 'toast', name: $localize`:@@gallery.notices.toast:Floating` },
  ];
}
