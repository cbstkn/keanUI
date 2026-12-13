import { ChangeDetectionStrategy, Component, EventEmitter, input, Output } from '@angular/core';
import type { CourtesyPageCopy, CourtesyStatus } from '@keanui/ui-core';

import { KeanuButton } from '../button/button';
import { KeanuCard } from '../card/card';
import { KeanuPageHeader } from '../layout/page-header';
import { KeanuStatusChip } from '../status/status-chip';

/** Present an unavailable route with explicit recovery commands. The application owns the HTTP response. */
@Component({
  selector: 'keanu-courtesy-page',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [KeanuButton, KeanuCard, KeanuPageHeader, KeanuStatusChip],
  host: { class: 'keanu-courtesy-page', '[attr.data-status]': 'status()' },
  template: `
    <div keanuCard class="keanu-courtesy-page-panel" surface="raised" padding="none">
      <div class="keanu-courtesy-page-content">
        <strong class="keanu-courtesy-page-brand">{{ copy().brand }}</strong>
        @if (status() === 'offline' ? copy().offline : status(); as label) {
          <keanu-status-chip [tone]="status() === 500 ? 'critical' : status() === 404 ? 'info' : 'attention'" icons="leading" [icon]="icons[status()]">
            {{ label }}
          </keanu-status-chip>
        }
        <keanu-page-header [title]="copy().heading" [description]="copy().description" phoneDetails />
        <div class="keanu-courtesy-page-actions">
          @if (copy().action; as primary) {
            <button keanuButton type="button" class="keanu-button-primary" icon="arrow-forward" icons="leading" [disabled]="!action.observed" (click)="action.emit()">{{ primary }}</button>
          }
          @if (copy().secondaryAction; as secondary) {
            <button keanuButton type="button" [disabled]="!secondaryAction.observed" (click)="secondaryAction.emit()">{{ secondary }}</button>
          }
        </div>
      </div>
    </div>
    <div class="keanu-courtesy-page-art"><ng-content /></div>
  `,
})
export class KeanuCourtesyPage {
  readonly copy = input.required<CourtesyPageCopy>();
  readonly status = input.required<CourtesyStatus>();
  @Output() readonly action = new EventEmitter<void>();
  @Output() readonly secondaryAction = new EventEmitter<void>();
  protected readonly icons = { 403: 'lock', 404: 'search-off', 500: 'error', 503: 'time', offline: 'offline' } as const;
}
