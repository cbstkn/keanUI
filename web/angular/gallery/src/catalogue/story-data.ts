import { SCENE_LAYOUTS } from '@keanui/ui-core';

/** Both galleries tell the same story, about the synthetic orders of a small workshop. */
export const orders = [
  { id: '1048', customer: 'Hardware North', day: '2026-12-21', status: 'unpaid', total: 191.8 },
  { id: '1047', customer: 'Riverside Workshop', day: '2026-12-20', status: 'ready', total: 454 },
  { id: '1046', customer: 'East Gate Supplies', day: '2026-12-18', status: 'ready', total: 75.9 },
  { id: '1045', customer: 'Old Mill Builders', day: '2026-12-15', status: 'sent', total: 338 },
  { id: '1044', customer: 'Hillside Paints', day: '2026-12-11', status: 'sent', total: 192.4 },
] as const;
export type Order = (typeof orders)[number];

export const tones = { unpaid: 'attention', ready: 'info', sent: 'neutral' } as const;
/** The steps of the story, each with the picture its scene shows. */
export const steps = [
  { id: 'gather', icon: 'inbox' },
  { id: 'queue', icon: 'sort' },
  { id: 'follow', icon: 'location' },
] as const;
export const sources = [
  { id: 'phone', icon: 'call' },
  { id: 'mail', icon: 'mail' },
  { id: 'note', icon: 'edit' },
] as const;

/** The day of the month and what had come in by then. */
const received = [0, 120, 120, 348, 512, 512, 790, 1010, 1010, 1322, 1618, 1618, 1904, 2186, 2186, 2470, 2691, 2916];
export const total = received.at(-1) ?? 0;

export function story(search: string, locale: string) {
  const query = new URLSearchParams(search);
  const day = new Intl.DateTimeFormat(locale, { day: 'numeric', month: 'short', timeZone: 'UTC' });
  const money = new Intl.NumberFormat(locale, { style: 'currency', currency: 'EUR', useGrouping: 'always' });
  return {
    name: query.get('embed'),
    layout: SCENE_LAYOUTS.find((layout) => layout === query.get('sceneLayout')) ?? 'opening',
    day: (value: string) => day.format(new Date(value)),
    money: (value: number) => money.format(value),
    points: received.map((value, index) => ({ label: day.format(Date.UTC(2026, 11, index + 1)), value })),
  };
}
