import { Component, LOCALE_ID, signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { formatDelta, sparkline } from '@keanui/ui-core';

import { KeanuKpi, type KpiDelta, type KpiState } from './kpi';

@Component({
  imports: [KeanuKpi],
  template: `<keanu-kpi label="Revenue" [value]="value()" [format]="format()" [delta]="delta()" period="on last week" [series]="series()" [state]="state()" />`,
})
class Host {
  readonly value = signal(12045);
  readonly format = signal<'number' | 'percent' | 'compact'>('number');
  readonly delta = signal<KpiDelta | undefined>({ value: 0.042, format: 'percent', tone: 'positive' });
  readonly series = signal<readonly number[]>([12, 31, 18, 28]);
  readonly state = signal<KpiState>('ready');
}

async function render(locale = 'en') {
  TestBed.configureTestingModule({ providers: [{ provide: LOCALE_ID, useValue: locale }] });
  const fixture = TestBed.createComponent(Host);
  await fixture.whenStable();
  const root = (fixture.nativeElement as HTMLElement).querySelector<HTMLElement>('.keanu-kpi')!;
  const part = (name: string) => root.querySelector<HTMLElement>(`.keanu-kpi-${name}`);
  const update = async (change: (host: Host) => void) => {
    change(fixture.componentInstance);
    fixture.detectChanges();
    await fixture.whenStable();
  };
  return { fixture, root, part, update };
}

describe('KeanuKpi', () => {
  it('is a group named by its label, its figure written in the language of the page', async () => {
    const { root, part } = await render('it');
    expect(root.getAttribute('role')).toBe('group');
    const label = part('label')!;
    expect(label.textContent?.trim()).toBe('Revenue');
    expect(root.getAttribute('aria-labelledby')).toBe(label.id);
    expect(label.id).toMatch(/^keanu-kpi-\d+-label$/);
    expect(part('value')!.textContent?.trim()).toBe('12.045');
    expect(root.getAttribute('data-keanu-state')).toBe('ready');
  });

  it('writes the change with the sign of the locale, its tone and its period, and an icon of its direction', async () => {
    const { part, update } = await render();
    const delta = part('delta')!;
    expect(delta.getAttribute('data-tone')).toBe('positive');
    expect(part('change')!.textContent?.trim()).toBe(formatDelta('en', 0.042, 'percent'));
    expect(part('period')!.textContent?.trim()).toBe('on last week');
    const icon = () => part('delta')!.querySelector('[data-icon]')!.getAttribute('data-icon');
    expect(icon()).toBe('chevron-up');
    await update((host) => host.delta.set({ value: -3, tone: 'positive' }));
    expect(part('change')!.textContent?.trim()).toBe(formatDelta('en', -3));
    expect(icon()).toBe('chevron-down');
    await update((host) => host.delta.set({ value: 0, tone: 'neutral' }));
    expect(icon()).toBe('remove');
    expect(part('delta')!.getAttribute('data-tone')).toBe('neutral');
    await update((host) => host.delta.set(undefined));
    expect(part('delta')).toBeNull();
  });

  it('draws the trend as a hidden path of the shared function, and tells it in words', async () => {
    const { part, update } = await render();
    const svg = part('sparkline')!;
    expect(svg.getAttribute('aria-hidden')).toBe('true');
    expect(svg.getAttribute('viewBox')).toBe('0 0 120 32');
    expect(svg.querySelector('path')!.getAttribute('d')).toBe(sparkline([12, 31, 18, 28]).line);
    const dot = svg.querySelector('circle')!;
    expect([dot.getAttribute('cx'), dot.getAttribute('cy')]).toEqual(['118', '6.42']);
    const summary = part('summary')!;
    expect(summary.classList).toContain('keanu-visually-hidden');
    expect(summary.textContent?.trim()).toBe('Lowest 12, highest 31, last 28');
    await update((host) => host.series.set([5]));
    expect(part('sparkline')).toBeNull();
    expect(part('summary')).toBeNull();
  });

  it('formats the figure and the trend alike: a share or a short form', async () => {
    const { part, update } = await render();
    await update((host) => {
      host.format.set('percent');
      host.value.set(0.425);
      host.series.set([0.1, 0.25, 0.2]);
    });
    expect(part('value')!.textContent?.trim()).toBe('42.5%');
    expect(part('summary')!.textContent?.trim()).toBe('Lowest 10%, highest 25%, last 20%');
  });

  it('holds its place while it loads, under a label readers hear, and says when there is no data yet', async () => {
    const { root, part, update } = await render('en');
    await update((host) => host.state.set('loading'));
    expect(root.getAttribute('data-keanu-state')).toBe('loading');
    expect(part('label')!.textContent?.trim()).toBe('Revenue');
    const skeleton = root.querySelector('keanu-skeleton.keanu-skeleton')!;
    expect(skeleton.querySelector('[role=status]')!.textContent?.trim()).toBe('Loading the figure');
    expect(skeleton.querySelectorAll('.keanu-skeleton-row').length).toBe(2);
    expect(part('value')).toBeNull();
    expect(part('sparkline')).toBeNull();
    await update((host) => host.state.set('empty'));
    expect(root.getAttribute('data-keanu-state')).toBe('empty');
    expect(part('empty')!.textContent?.trim()).toBe('No data yet');
    expect(part('value')).toBeNull();
    expect(part('delta')).toBeNull();
    expect(part('sparkline')).toBeNull();
  });
});
