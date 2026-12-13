import { ChangeDetectionStrategy, Component, inject } from '@angular/core';
import { KeanuKpi, KeanuPageHeader, KeanuStatusChip, type KpiDelta, type KpiFormat, type KpiState, type StatusTone } from '@keanui/ui';

import { LOOK, lookName } from '../look';

const CHIPS: readonly { tone: StatusTone; label: string; name: string }[] = [
  { tone: 'positive', label: $localize`:@@gallery.state.active:Active`, name: 'North' },
  { tone: 'attention', label: $localize`:@@gallery.state.waiting:Waiting`, name: $localize`:@@gallery.status.long:Station square, second building` },
  { tone: 'critical', label: $localize`:@@gallery.state.blocked:Blocked`, name: 'East gate' },
  { tone: 'info', label: $localize`:@@gallery.state.scheduled:Scheduled`, name: 'Riverside' },
  { tone: 'neutral', label: $localize`:@@gallery.state.draft:Draft`, name: 'Old mill' },
];

/** The figures of a dashboard: up is good, down is good, down is bad, and a tile with no data yet and one that loads. */
const TILES: readonly { label: string; value: number; format?: KpiFormat; delta?: KpiDelta; series?: readonly number[]; state?: KpiState }[] = [
  {
    label: $localize`:@@gallery.kpi.orders:Orders this month`,
    value: 12045,
    delta: { value: 0.042, format: 'percent', tone: 'positive' },
    series: [9800, 10120, 9650, 10980, 11400, 11050, 11870, 12045],
  },
  {
    label: $localize`:@@gallery.kpi.late:Late deliveries`,
    value: 0.068,
    format: 'percent',
    delta: { value: -0.012, format: 'percent', tone: 'positive' },
    series: [0.091, 0.087, 0.084, 0.08, 0.083, 0.075, 0.071, 0.068],
  },
  {
    label: $localize`:@@gallery.kpi.views:Page views`,
    value: 1_540_000,
    format: 'compact',
    delta: { value: -24_000, format: 'compact', tone: 'critical' },
    series: [1_610_000, 1_598_000, 1_602_000, 1_575_000, 1_564_000, 1_540_000],
  },
  { label: $localize`:@@gallery.kpi.returns:Returns`, value: 0, state: 'empty' },
  { label: $localize`:@@gallery.kpi.visits:Visitors today`, value: 0, state: 'loading' },
];

/** The five tones of a status chip: alone, then in the rows of a list, where they keep one column; then KPI tiles. */
@Component({
  selector: 'gallery-status',
  imports: [KeanuKpi, KeanuPageHeader, KeanuStatusChip],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <keanu-page-header
      data-first-view="status"
      title="Status chip"
      i18n-title="@@gallery.status.heading"
      [context]="lookName"
      description="A status as a short label: the words tell the states apart, the colour helps."
      i18n-description="@@gallery.status.description"
    />
    <section class="gallery-section" aria-labelledby="tones-heading">
      <h2 id="tones-heading" i18n="@@gallery.status.tones">Every tone</h2>
      <ul class="gallery-choices" data-first-view="status">
        @for (chip of chips; track chip.tone) {
          <li><keanu-status-chip [tone]="chip.tone">{{ chip.label }}</keanu-status-chip></li>
        }
      </ul>
    </section>
    <section class="gallery-section" aria-labelledby="rows-heading">
      <h2 id="rows-heading" i18n="@@gallery.status.rows">In a list</h2>
      <ul class="gallery-rows keanu-list-panel" data-gallery="rows">
        @for (chip of chips; track chip.tone) {
          <li>
            <span class="gallery-row-name">{{ chip.name }}</span>
            <keanu-status-chip [tone]="chip.tone">{{ chip.label }}</keanu-status-chip>
          </li>
        }
      </ul>
    </section>
    <section class="gallery-section" aria-labelledby="kpi-heading">
      <h2 id="kpi-heading" i18n="@@gallery.kpi.heading">Figures</h2>
      <div class="keanu-tile-grid" data-gallery="kpi">
        @for (tile of tiles; track tile.label) {
          <keanu-kpi
            [label]="tile.label"
            [value]="tile.value"
            [format]="tile.format ?? 'number'"
            [delta]="tile.delta"
            period="on last month"
            i18n-period="@@gallery.kpi.period"
            [series]="tile.series ?? []"
            [state]="tile.state ?? 'ready'"
          />
        }
      </div>
    </section>
  `,
})
export class StatusScreen {
  protected readonly lookName = lookName(inject(LOOK));
  protected readonly chips = CHIPS;
  protected readonly tiles = TILES;
}

// The catalogue shows the same synthetic examples as this screen.
export { TILES };
