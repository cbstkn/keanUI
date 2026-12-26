'use client';
/**
 * The shape of a total over time, as wide as its page: `<AreaChart label="Received in December" points={days} />`.
 * `shape`: `step` holds each value until the next, `line` joins them. The drawing is hidden from readers, who hear its
 * lowest, highest and last value, or the words of `summary` (a currency, a unit). Put the figure that matters in the
 * headline beside it.
 */
import { AREA_CHART_HEIGHT, AREA_CHART_WIDTH, areaChart, type AreaPoint, type AreaShape, trendSummary } from '@keanui/ui-core';
import { type ReactNode, useId } from 'react';

import { classes, type DataAttributes, host } from '../host.ts';
import { useLocale, useText } from '../provider/texts.ts';

export type { AreaPoint, AreaShape } from '@keanui/ui-core';

export interface AreaChartProps extends DataAttributes {
  readonly label: string;
  /** The values in order, each with its label for the axis; drawn from two on. */
  readonly points: readonly AreaPoint[];
  readonly shape?: AreaShape | undefined;
  readonly summary?: string | undefined;
  readonly className?: string | undefined;
}

export function AreaChart({ label, points, shape = 'step', summary, className, ...data }: AreaChartProps): ReactNode {
  const locale = useLocale();
  const t = useText();
  const labelId = `keanu-area-chart-${useId().replace(/[^\w-]/g, '')}`;
  const drawing = areaChart(points, shape);
  const trend = trendSummary(locale, points.map((point) => point.value));
  const words = summary ?? (trend ? t('keanu.kpi.trend', { MIN: trend.min, MAX: trend.max, LAST: trend.last }) : '');
  return host(
    'keanu-area-chart',
    { ...data, className: classes('keanu-area-chart', className), role: 'group', 'aria-label': label, 'aria-describedby': words ? labelId : undefined },
    <svg className="keanu-area-chart-plot" aria-hidden="true" focusable="false" preserveAspectRatio="none" viewBox={`0 0 ${AREA_CHART_WIDTH} ${AREA_CHART_HEIGHT}`}>
      <path className="keanu-area-chart-area" d={drawing.area} />
    </svg>,
    <ol className="keanu-area-chart-axis" aria-hidden="true">
      {drawing.ticks.map((tick, index) => <li key={index}>{tick}</li>)}
    </ol>,
    words ? <p className="keanu-area-chart-summary keanu-visually-hidden" id={labelId}>{words}</p> : null,
  );
}
