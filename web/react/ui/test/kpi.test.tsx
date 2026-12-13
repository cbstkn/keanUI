// The KPI tile, ported from web/angular/ui/src/kpi/kpi.spec.ts.
import { formatDelta, sparkline } from '@keanui/ui-core';
import { afterEach, describe, expect, it } from 'vitest';

import { Kpi, type KpiProps } from '../src/index.ts';
import { clearOverlays, renderWithUi } from '../src/testing/index.ts';

afterEach(clearOverlays);

const BASE: KpiProps = {
  label: 'Revenue',
  value: 12045,
  delta: { value: 0.042, format: 'percent', tone: 'positive' },
  period: 'on last week',
  series: [12, 31, 18, 28],
};

function render(locale = 'en', props: Partial<KpiProps> = {}) {
  const result = renderWithUi(<Kpi {...BASE} {...props} />, { locale });
  const root = () => result.container.querySelector<HTMLElement>('.keanu-kpi')!;
  const part = (name: string) => root().querySelector<HTMLElement>(`.keanu-kpi-${name}`);
  const update = (next: Partial<KpiProps>) => result.rerender(<Kpi {...BASE} {...props} {...next} />);
  return { ...result, root, part, update };
}

describe('Kpi', () => {
  it('is a group named by its label, its figure written in the language of the page', () => {
    const { root, part } = render('it');
    expect(root().tagName).toBe('KEANU-KPI');
    expect(root().getAttribute('role')).toBe('group');
    const label = part('label')!;
    expect(label.textContent?.trim()).toBe('Revenue');
    expect(root().getAttribute('aria-labelledby')).toBe(label.id);
    expect(label.id).toMatch(/^keanu-kpi-[\w-]+-label$/);
    expect(part('value')!.textContent?.trim()).toBe('12.045');
    expect(root().getAttribute('data-keanu-state')).toBe('ready');
  });

  it('writes the change with the sign of the locale, its tone and its period, and an icon of its direction', () => {
    const { part, update } = render();
    const delta = part('delta')!;
    expect(delta.getAttribute('data-tone')).toBe('positive');
    expect(part('change')!.textContent?.trim()).toBe(formatDelta('en', 0.042, 'percent'));
    expect(part('period')!.textContent?.trim()).toBe('on last week');
    const icon = () => part('delta')!.querySelector('[data-icon]')!.getAttribute('data-icon');
    expect(icon()).toBe('chevron-up');
    update({ delta: { value: -3, tone: 'positive' } });
    expect(part('change')!.textContent?.trim()).toBe(formatDelta('en', -3));
    expect(icon()).toBe('chevron-down');
    update({ delta: { value: 0, tone: 'neutral' } });
    expect(icon()).toBe('remove');
    expect(part('delta')!.getAttribute('data-tone')).toBe('neutral');
    update({ delta: undefined });
    expect(part('delta')).toBeNull();
    update({ period: undefined });
    expect(part('period')).toBeNull();
  });

  it('draws the trend as a hidden path of the shared function, and tells it in words', () => {
    const { part, update } = render();
    const svg = part('sparkline')!;
    expect(svg.getAttribute('aria-hidden')).toBe('true');
    expect(svg.getAttribute('focusable')).toBe('false');
    expect(svg.getAttribute('viewBox')).toBe('0 0 120 32');
    expect(svg.querySelector('path')!.getAttribute('d')).toBe(sparkline([12, 31, 18, 28]).line);
    const dot = svg.querySelector('circle')!;
    expect([dot.getAttribute('cx'), dot.getAttribute('cy'), dot.getAttribute('r')]).toEqual(['118', '6.42', '2.5']);
    const summary = part('summary')!;
    expect(summary.classList).toContain('keanu-visually-hidden');
    expect(summary.textContent?.trim()).toBe('Lowest 12, highest 31, last 28');
    update({ series: [5] });
    expect(part('sparkline')).toBeNull();
    expect(part('summary')).toBeNull();
  });

  it('formats the figure and the trend alike: a share or a short form', () => {
    const { part } = render('en', { format: 'percent', value: 0.425, series: [0.1, 0.25, 0.2] });
    expect(part('value')!.textContent?.trim()).toBe('42.5%');
    expect(part('summary')!.textContent?.trim()).toBe('Lowest 10%, highest 25%, last 20%');
  });

  it('holds its place while it loads, under a label readers hear, and says when there is no data yet', () => {
    const { root, part, update } = render('en', { state: 'loading' });
    expect(root().getAttribute('data-keanu-state')).toBe('loading');
    expect(part('label')!.textContent?.trim()).toBe('Revenue');
    const skeleton = root().querySelector('keanu-skeleton.keanu-skeleton')!;
    expect(skeleton.querySelector('[role=status]')!.textContent?.trim()).toBe('Loading the figure');
    expect(skeleton.querySelectorAll('.keanu-skeleton-row').length).toBe(2);
    expect(part('value')).toBeNull();
    expect(part('sparkline')).toBeNull();
    update({ state: 'empty' });
    expect(root().getAttribute('data-keanu-state')).toBe('empty');
    expect(part('empty')!.textContent?.trim()).toBe('No data yet');
    expect(part('value')).toBeNull();
    expect(part('delta')).toBeNull();
    expect(part('sparkline')).toBeNull();
  });
});
