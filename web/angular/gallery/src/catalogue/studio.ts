import { CAROUSEL_LAYOUTS, type ConsentController, type CourtesyStatus } from '@keanui/ui-core';

export const statuses = [403, 404, 500, 503, 'offline'] as const;
export const statusOf = (value: string | null): CourtesyStatus => statuses.find((item) => String(item) === value) ?? 404;

type StudioText = Record<`heading${CourtesyStatus}` | `body${CourtesyStatus}` | 'brand' | 'action' | 'offline'
  | `${'ridge' | 'lagoon' | 'arcade'}${'' | 'Alt' | 'Body'}`, string>;

/** Both galleries use the same local images and simulate recovery by opening the collection. */
export function studio(search: string, text: StudioText) {
  const params = new URLSearchParams(search);
  const slides = (['ridge', 'lagoon', 'arcade'] as const).map((id) => ({
    title: text[id], description: text[`${id}Body`], image: `landscape/${id}.svg`, alt: text[`${id}Alt`],
  }));
  return {
    name: params.get('embed'),
    showPicker: !statuses.some((item) => String(item) === params.get('status')),
    initial: statusOf(params.get('status')),
    layout: CAROUSEL_LAYOUTS.find((layout) => layout === params.get('pageLayout')) ?? 'feature',
    slides,
    status: (id: CourtesyStatus) => ({
      brand: text.brand, heading: text[`heading${id}`], description: text[`body${id}`],
      action: text.action, offline: text.offline,
    }),
  };
}

/** Revoking either choice removes its content immediately, including any previous count. */
export function watchChoices(controller: ConsentController, show: (enabled: boolean) => void, count: (value: number | null) => void) {
  const media = controller.gate('media', () => {
    show(true);
    return () => show(false);
  });
  const analytics = controller.gate('analytics', () => {
    count(0);
    return () => count(null);
  });
  return () => { media(); analytics(); };
}
