import { ChangeDetectionStrategy, Component, EventEmitter, input, Output } from '@angular/core';
import type { CourtesyPageCopy, CourtesyStatus } from '@keanui/ui-core';

import { KeanuButton } from '../button/button';
import { KeanuCard } from '../card/card';
import { KeanuPageHeader } from '../layout/page-header';
import { KeanuStatusChip } from '../status/status-chip';

/** Present an unavailable route with explicit recovery commands. The application owns the HTTP response. */
@Component({
  selector: 'keanu-courtesy-page, div[kCourtesyPage]',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [KeanuButton, KeanuCard, KeanuPageHeader, KeanuStatusChip],
  host: { class: 'keanu-courtesy-page', '[attr.data-status]': 'status()' },
  templateUrl: './courtesy-page.html',
})
export class KeanuCourtesyPage {
  readonly copy = input.required<CourtesyPageCopy>();
  readonly status = input.required<CourtesyStatus>();
  @Output() readonly action = new EventEmitter<void>();
  @Output() readonly secondaryAction = new EventEmitter<void>();
  protected readonly icons = { 403: 'lock', 404: 'search-off', 500: 'error', 503: 'time', offline: 'offline' } as const;
}
