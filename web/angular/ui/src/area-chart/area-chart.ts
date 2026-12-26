import { ChangeDetectionStrategy, Component, computed, inject, input, LOCALE_ID } from '@angular/core';
import { AREA_CHART_HEIGHT, AREA_CHART_WIDTH, areaChart, type AreaPoint, type AreaShape, trendSummary } from '@keanui/ui-core';

export type { AreaPoint, AreaShape } from '@keanui/ui-core';

/** An id for each chart, which describes its group by its summary. */
let charts = 0;

/**
 * The shape of a total over time, as wide as its page: `<div kAreaChart label="Received in December" [points]="days"></div>`.
 * `shape`: `step` holds each value until the next, `line` joins them. The drawing is hidden from readers, who hear its
 * lowest, highest and last value, or the words of `summary` (a currency, a unit). Put the figure that matters in the
 * headline beside it.
 */
@Component({
  selector: 'keanu-area-chart, div[kAreaChart]',
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: {
    class: 'keanu-area-chart',
    role: 'group',
    '[attr.aria-label]': 'label()',
    '[attr.aria-describedby]': 'words() ? id : null',
  },
  templateUrl: './area-chart.html',
})
export class KeanuAreaChart {
  readonly label = input.required<string>();
  /** The values in order, each with its label for the axis; drawn from two on. */
  readonly points = input.required<readonly AreaPoint[]>();
  readonly shape = input<AreaShape>('step');
  readonly summary = input<string>();

  private readonly locale = inject(LOCALE_ID);
  protected readonly id = `keanu-area-chart-${++charts}`;
  protected readonly viewBox = `0 0 ${AREA_CHART_WIDTH} ${AREA_CHART_HEIGHT}`;
  protected readonly drawing = computed(() => areaChart(this.points(), this.shape()));
  protected readonly words = computed(() => {
    const own = this.summary();
    if (own !== undefined) return own;
    const trend = trendSummary(this.locale, this.points().map((point) => point.value));
    return trend ? $localize`:@@keanu.kpi.trend:Lowest ${trend.min}:MIN:, highest ${trend.max}:MAX:, last ${trend.last}:LAST:` : '';
  });
}
