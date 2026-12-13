import { ICONS } from '@keanui/ui-core';

/** Both adapters use the gallery's translated links and the same synthetic project records. */
interface Row {
  readonly name: string;
  readonly reference: string;
  readonly tone: string;
}

export function workspace(search: string) {
  const query = new URLSearchParams(search);
  return {
    icons: ICONS.find((icon) => icon === query.get('icons')),
    sidebar: query.get('embed') === 'sidebar',
    collapsed: query.get('collapsed') === 'true',
    layout: query.get('stacked') === 'true' || query.get('layout') === 'stacked' ? 'stacked' as const : 'inline' as const,
    details: query.get('details') !== 'off',
  };
}

const covers = ['ridge', 'lagoon', 'arcade', 'dunes', 'forest'] as const;

/** A record keeps its cover when the collection is filtered or sorted. */
export function cover(reference: string): string | undefined {
  const offset = Number(reference.slice(4)) - 1040;
  const name = covers[offset];
  return name ? `landscape/${name}.svg` : undefined;
}

export function draft(name: string, count: number) {
  return { name: name.trim(), reference: `PRJ-${1100 + count}`, tone: 'neutral' as const };
}

/** A different view for each destination. New projects stay in this example only. */
export function rowsFor<T extends Row>(page: string, projects: readonly T[], filter: string, locale: string) {
  const rows = projects.slice(0, 3);
  switch (page) {
    case 'projects':
      return projects.filter((row) => !filter || row.tone === filter).slice(0, 5);
    case 'inbox':
      return projects.slice(0, 12);
    case 'calendar': {
      const date = new Intl.DateTimeFormat(locale, { day: 'numeric', month: 'short' });
      return rows.map((row, i) => ({ ...row, reference: date.format(new Date(2026, 11, 14 + i)) }));
    }
    case 'people':
      return rows.map((row, i) => ({ ...row, name: ['Alex Stone', 'Lee Ward', 'Kim Woods'][i] ?? row.name, reference: row.name }));
    case 'places':
      return rows.map((row, i) => ({ ...row, name: ['North Pier', 'Riverside Park', 'Harbour Square'][i] ?? row.name }));
    default:
      return [];
  }
}
