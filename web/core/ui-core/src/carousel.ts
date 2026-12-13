/** A wide image, a thumbnail beside the caption, or a full-height poster with paired controls. */
export const CAROUSEL_LAYOUTS = ['feature', 'compact', 'poster'] as const;
export type CarouselLayout = (typeof CAROUSEL_LAYOUTS)[number];

export interface CarouselSlide<Icon extends string = string> {
  readonly title: string;
  readonly description?: string;
  /** A local image path. Omit alt when the image only decorates the text. */
  readonly image?: string;
  readonly alt?: string;
  /** A decorative icon to show when there is no image. */
  readonly icon?: Icon;
}

/** A shorter list can arrive before its owner updates the selected index. */
export function carouselIndex(index: number, count: number): number {
  return Number.isFinite(index) ? Math.max(0, Math.min(Math.trunc(index), count - 1)) : 0;
}

/** The physical arrows follow the reading direction. Modified keys belong to the browser. */
export function carouselKey(
  event: { key: string; altKey?: boolean; ctrlKey?: boolean; metaKey?: boolean; shiftKey?: boolean; defaultPrevented?: boolean },
  index: number,
  count: number,
  rtl = false,
): number | undefined {
  if (event.defaultPrevented || event.altKey || event.ctrlKey || event.metaKey || event.shiftKey) return undefined;
  switch (event.key) {
    case 'Home': return 0;
    case 'End': return Math.max(0, count - 1);
    case 'ArrowLeft': return carouselIndex(index + (rtl ? 1 : -1), count);
    case 'ArrowRight': return carouselIndex(index + (rtl ? -1 : 1), count);
    default: return undefined;
  }
}

interface Point {
  readonly clientX: number;
  readonly clientY: number;
}

/** Require a horizontal movement of at least one target width, keeping vertical gestures for scrolling. */
export function carouselSwipe(start: Point | undefined, end: Point | undefined, rtl = false): number {
  if (!start || !end) return 0;
  const dx = end.clientX - start.clientX;
  if (Math.abs(dx) < 44 || Math.abs(dx) <= Math.abs(end.clientY - start.clientY)) return 0;
  return (dx < 0) !== rtl ? 1 : -1;
}

/** Accept path references only. Backslashes and line breaks can hide an authority in a browser URL. */
export function carouselImage(path?: string): string | undefined {
  if (!path || path !== path.trim() || [...path].some((char) => char.charCodeAt(0) < 32)) return undefined;
  if (/^(?:\/\/|[?#]|[a-z][a-z\d+.-]*:)|\\/i.test(path)) return undefined;
  return path;
}
