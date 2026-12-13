import { ChangeDetectionStrategy, Component, computed, inject, input, LOCALE_ID } from '@angular/core';
import type { IconName } from '@keanui/design';
import {
  formatDelta,
  formatKpi,
  KPI_SPARKLINE_HEIGHT,
  KPI_SPARKLINE_WIDTH,
  type KpiDelta,
  type KpiDirection,
  kpiDirection,
  type KpiFormat,
  sparkline,
  trendSummary,
} from '@keanui/ui-core';

import { KeanuIcon } from '../icon/icon';
import { KeanuSkeleton } from '../states/skeleton';

export type { KpiDelta, KpiFormat, KpiTone } from '@keanui/ui-core';
/** Ready shows the figure; loading holds its place; empty says there is no data yet. */
export type KpiState = 'ready' | 'loading' | 'empty';

const DIRECTION_ICONS: Record<KpiDirection, IconName> = { up: 'chevron-up', down: 'chevron-down', flat: 'remove' };

/** An id for each tile, which names its group by its label. */
let tiles = 0;

/**
 * A figure with its change and its trend: `<keanu-kpi label="Revenue" [value]="12045" [delta]="{ value: 0.042,
 * format: 'percent', tone: 'positive' }" period="on last week" [series]="weeks" />`. A group named by its label.
 * The figure and the change are written in the language of the page by @keanui/ui-core, the change with the sign the
 * locale gives; its tone (positive, critical, neutral: the application's, because up is not always good) colours it
 * and an icon shows its direction, but the words say it. The sparkline is drawn from the same function as in the
 * React twin and hidden from assistive technology, which hears the trend in words instead.
 *
 * `format`: number, percent (0.425 is 42.5%) or compact (1.5M), for the figure and the trend. `state`: loading holds
 * the place with a skeleton under a label readers hear; empty says there is no data yet.
 */
@Component({
  selector: 'keanu-kpi',
  imports: [KeanuIcon, KeanuSkeleton],
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: {
    class: 'keanu-kpi',
    role: 'group',
    '[attr.aria-labelledby]': 'labelId',
    '[attr.data-keanu-state]': 'state()',
  },
  template: `<p class="keanu-kpi-label" [id]="labelId">{{ label() }}</p>
    @switch (state()) {
      @case ('loading') {
        <keanu-skeleton [label]="loadingLabel" rows="2" />
      }
      @case ('empty') {
        <p class="keanu-kpi-empty" i18n="@@keanu.kpi.empty">No data yet</p>
      }
      @default {
        <p class="keanu-kpi-value">{{ shownValue() }}</p>
        @if (delta(); as change) {
          <p class="keanu-kpi-delta" [attr.data-tone]="change.tone">
            <keanu-icon [name]="directionIcon()" />
            <span class="keanu-kpi-change">{{ shownDelta() }}</span>
            @if (period()) {
              <span class="keanu-kpi-period">{{ period() }}</span>
            }
          </p>
        }
        @if (drawing().line) {
          <svg class="keanu-kpi-sparkline" aria-hidden="true" focusable="false" [attr.viewBox]="viewBox">
            <path [attr.d]="drawing().line" />
            @if (drawing().last; as last) {
              <circle [attr.cx]="last.x" [attr.cy]="last.y" r="2.5" />
            }
          </svg>
        }
        @if (summary(); as trend) {
          <p class="keanu-kpi-summary keanu-visually-hidden">{{ trend }}</p>
        }
      }
    }`,
})
export class KeanuKpi {
  readonly label = input.required<string>();
  /** The figure, as a number: the component writes it in the language of the page. */
  readonly value = input.required<number>();
  readonly format = input<KpiFormat>('number');
  /** The change, with its own format and the tone the application gives it. */
  readonly delta = input<KpiDelta | undefined>(undefined);
  /** What the change is measured against: "on last week". */
  readonly period = input<string | undefined>(undefined);
  /** The values of the trend, oldest first; drawn from two values on. */
  readonly series = input<readonly number[]>([]);
  readonly state = input<KpiState>('ready');

  private readonly locale = inject(LOCALE_ID);
  protected readonly labelId = `keanu-kpi-${++tiles}-label`;
  protected readonly viewBox = `0 0 ${KPI_SPARKLINE_WIDTH} ${KPI_SPARKLINE_HEIGHT}`;
  protected readonly loadingLabel = $localize`:@@keanu.kpi.loading:Loading the figure`;
  protected readonly shownValue = computed(() => formatKpi(this.locale, this.value(), this.format()));
  protected readonly shownDelta = computed(() => {
    const change = this.delta();
    return change ? formatDelta(this.locale, change.value, change.format) : '';
  });
  protected readonly directionIcon = computed<IconName>(() => DIRECTION_ICONS[kpiDirection(this.delta()?.value ?? 0)]);
  protected readonly drawing = computed(() => sparkline(this.series()));
  protected readonly summary = computed(() => {
    const trend = trendSummary(this.locale, this.series(), this.format());
    return trend ? $localize`:@@keanu.kpi.trend:Lowest ${trend.min}:MIN:, highest ${trend.max}:MAX:, last ${trend.last}:LAST:` : null;
  });
}
