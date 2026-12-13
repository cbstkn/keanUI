/** The five tones of a status chip: alone, then in the rows of a list, where they keep one column; then KPI tiles. */
import { Kpi, type KpiProps, PageHeader, StatusChip, type StatusTone } from '@keanui/ui-react';
import type { ReactNode } from 'react';

import { element } from '../element.ts';
import { LOOK, lookName } from '../look.ts';
import { t } from '../texts.ts';

const CHIPS: readonly { tone: StatusTone; label: string; name: string }[] = [
  { tone: 'positive', label: t('gallery.state.active'), name: 'North' },
  { tone: 'attention', label: t('gallery.state.waiting'), name: t('gallery.status.long') },
  { tone: 'critical', label: t('gallery.state.blocked'), name: 'East gate' },
  { tone: 'info', label: t('gallery.state.scheduled'), name: 'Riverside' },
  { tone: 'neutral', label: t('gallery.state.draft'), name: 'Old mill' },
];

const TILES: readonly Omit<KpiProps, 'period'>[] = [
  {
    label: t('gallery.kpi.orders'),
    value: 12045,
    delta: { value: 0.042, format: 'percent', tone: 'positive' },
    series: [9800, 10120, 9650, 10980, 11400, 11050, 11870, 12045],
  },
  {
    label: t('gallery.kpi.late'),
    value: 0.068,
    format: 'percent',
    delta: { value: -0.012, format: 'percent', tone: 'positive' },
    series: [0.091, 0.087, 0.084, 0.08, 0.083, 0.075, 0.071, 0.068],
  },
  {
    label: t('gallery.kpi.views'),
    value: 1_540_000,
    format: 'compact',
    delta: { value: -24_000, format: 'compact', tone: 'critical' },
    series: [1_610_000, 1_598_000, 1_602_000, 1_575_000, 1_564_000, 1_540_000],
  },
  { label: t('gallery.kpi.returns'), value: 0, state: 'empty' },
  { label: t('gallery.kpi.visits'), value: 0, state: 'loading' },
];

export function StatusScreen(): ReactNode {
  return element(
    'gallery-status',
    null,
    <PageHeader data-first-view="status" title={t('gallery.status.heading')} context={lookName(LOOK)} description={t('gallery.status.description')} />,
    <section className="gallery-section" aria-labelledby="tones-heading">
      <h2 id="tones-heading">{t('gallery.status.tones')}</h2>
      <ul className="gallery-choices" data-first-view="status">
        {CHIPS.map((chip) => (
          <li key={chip.tone}>
            <StatusChip tone={chip.tone}>{chip.label}</StatusChip>
          </li>
        ))}
      </ul>
    </section>,
    <section className="gallery-section" aria-labelledby="rows-heading">
      <h2 id="rows-heading">{t('gallery.status.rows')}</h2>
      <ul className="gallery-rows keanu-list-panel" data-gallery="rows">
        {CHIPS.map((chip) => (
          <li key={chip.tone}>
            <span className="gallery-row-name">{chip.name}</span>
            <StatusChip tone={chip.tone}>{chip.label}</StatusChip>
          </li>
        ))}
      </ul>
    </section>,
    <section className="gallery-section" aria-labelledby="kpi-heading">
      <h2 id="kpi-heading">{t('gallery.kpi.heading')}</h2>
      <div className="keanu-tile-grid" data-gallery="kpi">
        {TILES.map((tile) => (
          <Kpi key={tile.label} {...tile} period={t('gallery.kpi.period')} />
        ))}
      </div>
    </section>,
  );
}

// The catalogue shows the same synthetic examples as this screen.
export { TILES };
