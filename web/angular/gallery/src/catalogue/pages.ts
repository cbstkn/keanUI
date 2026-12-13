import { ChangeDetectionStrategy, Component, DestroyRef, inject, signal } from '@angular/core';
import { KeanuButton, KeanuCard, KeanuCarousel, KeanuConsent, KeanuCourtesyPage, KeanuLoginPage, KeanuNotice, KeanuPageHeader, KeanuSupportCode } from '@keanui/ui';
import { createConsent } from '@keanui/ui-core';

import { statuses, statusOf, studio, watchChoices } from './studio';

const copy = {
  brand: $localize`:@@gallery.pages.brand:North Studio`,
  heading: $localize`:@@gallery.pages.heading:Sign in to the studio`,
  description: $localize`:@@gallery.pages.description:Use made-up credentials for this preview.`,
  username: $localize`:@@gallery.pages.username:Username`,
  password: $localize`:@@gallery.pages.password:Password`,
  signIn: $localize`:@@gallery.pages.signIn:Sign in`,
  busy: $localize`:@@gallery.pages.busy:Signing in…`,
  showPassword: $localize`:@@gallery.pages.showPassword:Show password`,
  hidePassword: $localize`:@@gallery.pages.hidePassword:Hide password`,
  required: $localize`:@@gallery.pages.required:Required field`,
  reset: $localize`:@@gallery.pages.reset:Forgot your password?`,
  recovery: $localize`:@@gallery.pages.recovery:In this demo, any made-up password works.`,
  back: $localize`:@@gallery.pages.back:Back to the preview`,
  workspace: $localize`:@@gallery.pages.workspace:Studio collection`,
  heading403: $localize`:@@gallery.pages.heading403:This collection is private`,
  body403: $localize`:@@gallery.pages.body403:Ask the owner for access or browse the public collection.`,
  heading404: $localize`:@@gallery.pages.heading404:Print not found`,
  body404: $localize`:@@gallery.pages.body404:The link may have expired. Browse the collection to find another print.`,
  heading500: $localize`:@@gallery.pages.heading500:The preview could not load`,
  body500: $localize`:@@gallery.pages.body500:The original is safe. If this happens again, share the code below with support.`,
  heading503: $localize`:@@gallery.pages.heading503:Updating the archive`,
  body503: $localize`:@@gallery.pages.body503:New prints will be available shortly. You can still browse the last edition.`,
  headingoffline: $localize`:@@gallery.pages.headingoffline:You’re offline`,
  bodyoffline: $localize`:@@gallery.pages.bodyoffline:You can still browse the collection saved on this device.`,
  offline: $localize`:@@gallery.pages.offline:Offline`,
  action: $localize`:@@gallery.pages.action:Open collection`,
  scenario: $localize`:@@gallery.pages.scenario:Preview a page`,
  title: $localize`:@@gallery.pages.title:Your privacy choices`,
  consentBody: $localize`:@@gallery.pages.consentBody:Try your settings on the print below. This demo uses no cookies or external services. Reload to clear your choices.`,
  necessary: $localize`:@@gallery.pages.necessary:Essential functions`,
  analytics: $localize`:@@gallery.pages.analytics:Count print changes locally`,
  media: $localize`:@@gallery.pages.media:Show illustrations`,
  accept: $localize`:@@gallery.pages.accept:Allow all`,
  reject: $localize`:@@gallery.pages.reject:Essential only`,
  save: $localize`:@@gallery.pages.save:Save choices`,
  manage: $localize`:@@gallery.pages.manage:Privacy settings`,
  count: $localize`:@@gallery.pages.count:Print changes`,
  next: $localize`:@@gallery.pages.next:Next print`,
  locked: $localize`:@@gallery.pages.locked:Enable illustrations to see the artwork.`,
  ridge: $localize`:@@gallery.pages.ridge:Ridge`,
  ridgeAlt: $localize`:@@gallery.pages.ridgeAlt:Birds above the mountains at sunset`,
  ridgeBody: $localize`:@@gallery.pages.ridgeBody:Alpine light · No. 01 of 03`,
  lagoon: $localize`:@@gallery.pages.lagoon:Lagoon`,
  lagoonAlt: $localize`:@@gallery.pages.lagoonAlt:A white sailboat in a turquoise bay`,
  lagoonBody: $localize`:@@gallery.pages.lagoonBody:Coastal light · No. 02 of 03`,
  arcade: $localize`:@@gallery.pages.arcade:Arcade`,
  arcadeAlt: $localize`:@@gallery.pages.arcadeAlt:City rooftops seen through three arches at dusk`,
  arcadeBody: $localize`:@@gallery.pages.arcadeBody:City light · No. 03 of 03`,
};

@Component({
  selector: 'gallery-pages',
  imports: [KeanuButton, KeanuCard, KeanuCarousel, KeanuConsent, KeanuCourtesyPage, KeanuLoginPage, KeanuNotice, KeanuPageHeader, KeanuSupportCode],
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { class: 'gallery-studio' },
  template: `
    @if (open()) {
      <keanu-page-header [title]="copy.workspace" />
      <keanu-carousel [label]="copy.workspace" [slides]="view.slides" [(index)]="index" />
      <button type="button" class="keanu-button" data-gallery-return keanuButton (click)="open.set(false)">{{ copy.back }}</button>
    } @else {
      @switch (view.name) {
        @case ('login-page') {
          <keanu-login-page [copy]="copy" (resetPassword)="help.set(true)" (signIn)="enter()">
            @if (help()) { <keanu-notice [message]="copy.recovery" /> }
            <keanu-carousel layout="poster" [label]="copy.workspace" [slides]="view.slides" [(index)]="index" />
          </keanu-login-page>
        }
        @case ('courtesy-page') {
          <keanu-courtesy-page [copy]="view.status(status())" [status]="status()" (action)="enter()">
            @if (status() === 404 || status() === 'offline') {
              <keanu-carousel [label]="copy.workspace" [slides]="view.slides" [(index)]="index" />
            } @else if (status() === 500) {
              <keanu-support-code code="ST-4827" />
            }
          </keanu-courtesy-page>
          @if (view.showPicker) {
            <label class="keanu-field">
              <span class="keanu-field-label">{{ copy.scenario }}</span>
              <select #chooser data-gallery-status class="keanu-select" (change)="status.set(statusOf(chooser.value))">
                @for (id of statuses; track id) {
                  <option [value]="id" [selected]="id === status()">{{ id === 'offline' ? copy.offline : id }} · {{ view.status(id).heading }}</option>
                }
              </select>
            </label>
          }
        }
        @case ('carousel') {
          <keanu-carousel [label]="copy.workspace" [slides]="view.slides" [layout]="view.layout" />
        }
        @case ('consent') {
          <keanu-consent [controller]="consent" [labels]="labels" />
          @let print = view.slides[index()];
          @if (print) {
            <article keanuCard class="gallery-print">
              @if (media()) {
                <img data-gallery-media [src]="print.image" [alt]="print.alt" />
              } @else {
                <small>{{ copy.locked }}</small>
              }
              <div aria-live="polite">
                <strong>{{ print.title }}</strong>
                @if (count() !== null) { <small>{{ copy.count }} · {{ count() }}</small> }
              </div>
              <button type="button" class="keanu-button" keanuButton (click)="next()">{{ copy.next }}</button>
            </article>
          }
        }
      }
    }
  `,
})
export class PagesDemo {
  protected readonly copy = copy;
  protected readonly labels = { ...copy, description: copy.consentBody };
  protected readonly view = studio(location.search, copy);
  protected readonly statuses = statuses;
  protected readonly statusOf = statusOf;
  protected readonly status = signal(this.view.initial);
  protected readonly help = signal(false);
  protected readonly open = signal(false);
  protected readonly consent = createConsent({ version: 'v1', purposes: ['analytics', 'media'] });
  protected readonly index = signal(0);
  protected readonly media = signal(false);
  protected readonly count = signal<number | null>(null);

  constructor() {
    inject(DestroyRef).onDestroy(watchChoices(this.consent, (enabled) => this.media.set(enabled), (count) => this.count.set(count)));
  }

  protected enter(): void {
    this.help.set(false);
    this.open.set(true);
  }

  protected next(): void {
    this.index.update((index) => (index + 1) % this.view.slides.length);
    this.count.update((count) => count === null ? null : count + 1);
  }
}
