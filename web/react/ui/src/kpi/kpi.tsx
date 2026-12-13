'use client';
/**
 * A figure with its change and its trend: `<Kpi label="Revenue" value={12045} delta={{ value: 0.042, format:
 * 'percent', tone: 'positive' }} period="on last week" series={weeks} />`. A group named by its label. The figure and
 * the change are written in the language of the page by @keanui/ui-core, the change with the sign the locale gives; its
 * tone (positive, critical, neutral: the application's, because up is not always good) colours it and an icon shows
 * its direction, but the words say it. The sparkline is drawn from the same function as in the Angular twin and
 * hidden from assistive technology, which hears the trend in words instead.
 *
 * `format`: number, percent (0.425 is 42.5%) or compact (1.5M), for the figure and the trend. `state`: loading holds
 * the place with a skeleton under a label readers hear; empty says there is no data yet.
 *
 * The twin of `keanu-kpi`: the same element, which is the tile itself, and the same markup.
 */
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
import { type ReactNode, useId } from 'react';

import { type DataAttributes, host } from '../host.ts';
import { Icon } from '../icon/icon.tsx';
import { useUi } from '../provider/context.ts';
import { useText } from '../provider/texts.ts';
import { Skeleton } from '../states/skeleton.tsx';

export type { KpiDelta, KpiFormat, KpiTone } from '@keanui/ui-core';
/** Ready shows the figure; loading holds its place; empty says there is no data yet. */
export type KpiState = 'ready' | 'loading' | 'empty';

const DIRECTION_ICONS: Record<KpiDirection, IconName> = { up: 'chevron-up', down: 'chevron-down', flat: 'remove' };
const VIEW_BOX = `0 0 ${KPI_SPARKLINE_WIDTH} ${KPI_SPARKLINE_HEIGHT}`;
const NONE: readonly number[] = [];

export interface KpiProps extends DataAttributes {
  readonly label: string;
  /** The figure, as a number: the component writes it in the language of the page. */
  readonly value: number;
  readonly format?: KpiFormat | undefined;
  /** The change, with its own format and the tone the application gives it. */
  readonly delta?: KpiDelta | undefined;
  /** What the change is measured against: "on last week". */
  readonly period?: string | undefined;
  /** The values of the trend, oldest first; drawn from two values on. */
  readonly series?: readonly number[] | undefined;
  readonly state?: KpiState | undefined;
}

export function Kpi({ label, value, format = 'number', delta, period, series = NONE, state = 'ready', ...data }: KpiProps): ReactNode {
  const { locale } = useUi();
  const t = useText();
  const labelId = `keanu-kpi-${useId().replace(/[^\w-]/g, '')}-label`;
  const drawing = sparkline(series);
  const trend = trendSummary(locale, series, format);

  const ready = (
    <>
      <p className="keanu-kpi-value">{formatKpi(locale, value, format)}</p>
      {delta ? (
        <p className="keanu-kpi-delta" data-tone={delta.tone}>
          <Icon name={DIRECTION_ICONS[kpiDirection(delta.value)]} />
          <span className="keanu-kpi-change">{formatDelta(locale, delta.value, delta.format)}</span>
          {period ? <span className="keanu-kpi-period">{period}</span> : null}
        </p>
      ) : null}
      {drawing.line ? (
        <svg className="keanu-kpi-sparkline" aria-hidden="true" focusable="false" viewBox={VIEW_BOX}>
          <path d={drawing.line} />
          {drawing.last ? <circle cx={drawing.last.x} cy={drawing.last.y} r="2.5" /> : null}
        </svg>
      ) : null}
      {trend ? <p className="keanu-kpi-summary keanu-visually-hidden">{t('keanu.kpi.trend', { MIN: trend.min, MAX: trend.max, LAST: trend.last })}</p> : null}
    </>
  );

  return host(
    'keanu-kpi',
    { ...data, className: 'keanu-kpi', role: 'group', 'aria-labelledby': labelId, 'data-keanu-state': state },
    <p className="keanu-kpi-label" id={labelId}>
      {label}
    </p>,
    state === 'loading' ? <Skeleton label={t('keanu.kpi.loading')} rows={2} /> : null,
    state === 'empty' ? <p className="keanu-kpi-empty">{t('keanu.kpi.empty')}</p> : null,
    state === 'ready' ? ready : null,
  );
}
