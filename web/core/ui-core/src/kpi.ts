/**
 * The figures of a KPI tile, shared by both adapters so they print the same strings: the path of its sparkline, at
 * one size, and the texts of its value, its change and its trend, through `Intl` in the language of the page.
 */

/** The view box of the sparkline: both adapters draw it at this size, and the stylesheet scales it to the tile. */
export const KPI_SPARKLINE_WIDTH = 120;
export const KPI_SPARKLINE_HEIGHT = 32;
/** The room left around the line, so its stroke and the dot on the last value are never cut at the edge. */
const INSET = 2;

/** How a figure is written: a number, a share (0.425 is 42.5%) or a short form (1.5M). */
export type KpiFormat = 'number' | 'percent' | 'compact';
/** What a change means, in the words of the status chip: up is not always good, so the application says. */
export type KpiTone = 'positive' | 'critical' | 'neutral';
/** Where a change points, by its sign: the icon beside it. */
export type KpiDirection = 'up' | 'down' | 'flat';

export interface KpiDelta {
  readonly value: number;
  readonly format?: KpiFormat;
  readonly tone: KpiTone;
}

/** Two decimals at most, written without trailing zeros: the same path text in every framework. */
const round = (value: number): number => Math.round(value * 100) / 100;

/**
 * The path of a sparkline in the view box: the values evenly spaced from left to right, scaled between the lowest
 * (at the bottom) and the highest (at the top); equal values draw a flat line in the middle. Values that are not
 * finite numbers are left out; fewer than two values draw nothing. `last` is where the dot on the last value goes.
 */
export function sparkline(values: readonly number[]): { line: string; last: { x: number; y: number } | null } {
  const points = values.filter((value) => Number.isFinite(value));
  if (points.length < 2) return { line: '', last: null };
  const low = Math.min(...points);
  const high = Math.max(...points);
  const step = (KPI_SPARKLINE_WIDTH - 2 * INSET) / (points.length - 1);
  const span = KPI_SPARKLINE_HEIGHT - 2 * INSET;
  const coordinates = points.map((value, index) => ({
    x: round(INSET + index * step),
    y: round(high === low ? KPI_SPARKLINE_HEIGHT / 2 : INSET + ((high - value) / (high - low)) * span),
  }));
  const line = coordinates.map(({ x, y }, index) => `${index === 0 ? 'M' : 'L'}${x} ${y}`).join('');
  return { line, last: coordinates.at(-1) ?? null };
}

const OPTIONS: Record<KpiFormat, Intl.NumberFormatOptions> = {
  number: { maximumFractionDigits: 2 },
  percent: { style: 'percent', maximumFractionDigits: 1 },
  compact: { notation: 'compact', maximumFractionDigits: 1 },
};

/** A figure in the language of the page: `12.045` in Italian, `42.5%` as a share, `1.5M` in short. */
export function formatKpi(locale: string, value: number, format: KpiFormat = 'number'): string {
  return new Intl.NumberFormat(locale, OPTIONS[format]).format(value);
}

/**
 * A change with its sign, which `Intl` writes for the locale (`signDisplay: 'exceptZero'`), never by hand: `+4.2%`,
 * `-12`, and `0` for no change. One decimal at most.
 */
export function formatDelta(locale: string, value: number, format: KpiFormat = 'number'): string {
  return new Intl.NumberFormat(locale, { ...OPTIONS[format], maximumFractionDigits: 1, signDisplay: 'exceptZero' }).format(value);
}

export function kpiDirection(value: number): KpiDirection {
  return value > 0 ? 'up' : value < 0 ? 'down' : 'flat';
}

/**
 * The trend in words, for those who do not see the drawing: the lowest, the highest and the last value, written as
 * the figure is. None for fewer than two values, as the drawing.
 */
export function trendSummary(locale: string, values: readonly number[], format: KpiFormat = 'number'): { min: string; max: string; last: string } | null {
  const points = values.filter((value) => Number.isFinite(value));
  const last = points.at(-1);
  if (points.length < 2 || last === undefined) return null;
  const write = (value: number) => formatKpi(locale, value, format);
  return { min: write(Math.min(...points)), max: write(Math.max(...points)), last: write(last) };
}
