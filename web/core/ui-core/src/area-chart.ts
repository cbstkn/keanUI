/** The shape of an area chart, shared by both adapters: paths in one view box, which the stylesheet stretches. */

/** The view box of the chart; the drawing is stretched to the width and the height the page gives it. */
export const AREA_CHART_WIDTH = 1000;
export const AREA_CHART_HEIGHT = 300;
/** The room above the highest value. */
const TOP = 12;
/** The labels under the chart: more would touch on a phone. */
const TICKS = 4;

/** Steps hold each value until the next (totals, stock); a line joins them (measures). */
export const AREA_SHAPES = ['step', 'line'] as const;
export type AreaShape = (typeof AREA_SHAPES)[number];

export interface AreaPoint {
  readonly label: string;
  readonly value: number;
}

const round = (value: number): number => Math.round(value * 100) / 100;

/** The line, the area closed on zero and the labels of the axis. Fewer than two finite values draw nothing. */
export function areaChart(points: readonly AreaPoint[], shape: AreaShape): { line: string; area: string; ticks: string[] } {
  const shown = points.filter((point) => Number.isFinite(point.value));
  if (shown.length < 2) return { line: '', area: '', ticks: [] };
  const low = Math.min(0, ...shown.map((point) => point.value));
  const high = Math.max(0, ...shown.map((point) => point.value));
  const y = (value: number): number =>
    round(high === low ? AREA_CHART_HEIGHT : AREA_CHART_HEIGHT - ((value - low) / (high - low)) * (AREA_CHART_HEIGHT - TOP));
  const x = (index: number): number => round((index / (shape === 'step' ? shown.length : shown.length - 1)) * AREA_CHART_WIDTH);
  const line = shown
    .map(({ value }, index) => (index === 0 ? `M0 ${y(value)}` : shape === 'step' ? `H${x(index)}V${y(value)}` : `L${x(index)} ${y(value)}`))
    .join('') + (shape === 'step' ? `H${AREA_CHART_WIDTH}` : '');
  const count = Math.min(TICKS, shown.length);
  const ticks = Array.from({ length: count }, (_, index) => shown[Math.round((index * (shown.length - 1)) / (count - 1))]?.label ?? '');
  return { line, area: `${line}V${y(0)}H0Z`, ticks };
}
