import { ChangeDetectionStrategy, Component, inject, LOCALE_ID, signal } from '@angular/core';
import { KeanuHomeConfirmation, KeanuHomePanel, MANIFEST } from '@keanui/home-ui';
import { KeanuButton, KeanuPageHeader } from '@keanui/ui';

import { LOOK, lookName } from '../../look';
import { demoClock, demoConfirmation, demoSource } from './demo';

@Component({
  selector: 'gallery-home-ui',
  imports: [KeanuButton, KeanuPageHeader, KeanuHomePanel, KeanuHomeConfirmation],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div kPageHeader
      data-first-view="status"
      title="Home panel"
      i18n-title="@@gallery.home.heading"
      [context]="lookName"
      description="Rooms, energy and activity in a synthetic home."
      i18n-description="@@gallery.home.description"></div>
    <div kHomePanel [source]="source" [clock]="clock">
      <section home-assistant>
        <h2 i18n="@@gallery.home.assistant">Home assistant</h2>
        <button kButton type="button" (click)="open.set(true)" i18n="@@gallery.home.confirmation">Confirm home action</button>
      </section>
    </div>
    <div kHomeConfirmation
      [request]="request" [open]="open()" [clock]="clock" [stepUp]="source.stepUp"
      [busy]="confirmationState === 'busy'" [failed]="confirmationState === 'error'"
      (decision)="open.set(false)" (dismissed)="open.set(false)"></div>
  `,
})
export class HomeUiScreen {
  private readonly italian = inject(LOCALE_ID).startsWith('it');
  private readonly query = new URLSearchParams(location.search);

  protected readonly lookName = lookName(inject(LOOK));
  protected readonly clock = demoClock;
  protected readonly panelState = this.readState(MANIFEST[0].states, 'panel', 'ready');
  protected readonly confirmationState = this.readState(MANIFEST[1].states, 'confirmation', 'absent');
  protected readonly source = demoSource(this.panelState, this.italian);
  protected readonly request = demoConfirmation(this.confirmationState === 'absent' ? 'pending' : this.confirmationState);
  protected readonly open = signal(this.confirmationState !== 'absent');

  private readState<T extends string>(states: readonly T[], key: string, fallback: T): T {
    return states.find((state) => state === this.query.get(key)) ?? fallback;
  }
}
