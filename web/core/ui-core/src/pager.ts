/**
 * The arithmetic of a pager: which results are on screen and of how many, the sizes on offer, how many pages there
 * are, whether the pager shows at all, and where a new size or a typed number leads. Pages count from zero, as an
 * API does; the reader sees them from one.
 */

/** Every control (`full`): the size, any page and the arrows; or previous and next only (`minimal`), with the range. */
export type PagerLayout = 'full' | 'minimal';
export const PAGER_LAYOUTS: readonly PagerLayout[] = ['full', 'minimal'];

/** Up to this many pages the reader chooses one from a list; past it a list is no way to choose, and they type it. */
export const LISTED_PAGES = 100;

export interface PagerInput {
  /** The page on screen, from zero. */
  readonly page: number;
  /** The results per page. */
  readonly pageSize: number;
  /** The results that match the list's search and filters. */
  readonly total: number;
  /** The sizes the reader can choose from; empty for a list with one size. */
  readonly sizes?: readonly number[];
}

/** What the range says: `first–last of total`, or `position of total` when the page holds one result or none. */
export type PagerRange =
  | { readonly kind: 'range'; readonly first: number; readonly last: number; readonly total: number }
  | { readonly kind: 'position'; readonly position: number; readonly total: number };

export interface PagerModel {
  /** The sizes on offer, with the one in use even when the list was asked for another, smallest first. */
  readonly options: readonly number[];
  /** How many pages the results fill; at least one. */
  readonly count: number;
  /** How many pages the reader can be on: every page there is, and the one on screen when its results have gone. */
  readonly last: number;
  /** The pages to list (from zero) while they are few enough to choose from; empty past `LISTED_PAGES`. */
  readonly pages: readonly number[];
  /** Whether the pager has anything to offer: more results than the smallest page holds, or a page after the first. */
  readonly shown: boolean;
  readonly range: PagerRange;
  /** Whether the arrows can go back, and on. */
  readonly hasPrevious: boolean;
  readonly hasNext: boolean;
}

export function pagerModel({ page, pageSize, total, sizes = [] }: PagerInput): PagerModel {
  const options = [...new Set([...sizes, pageSize])].sort((a, b) => a - b);
  const count = Math.max(1, Math.ceil(total / pageSize));
  const last = Math.max(count, page + 1);
  const first = page * pageSize + 1;
  const end = Math.min(first + pageSize - 1, total);
  const range: PagerRange =
    first >= end ? { kind: 'position', position: first === end ? first : 0, total } : { kind: 'range', first, last: end, total };
  return {
    options,
    count,
    last,
    pages: last <= LISTED_PAGES ? Array.from({ length: last }, (_, index) => index) : [],
    shown: total > (options[0] ?? 0) || page > 0,
    range,
    hasPrevious: page > 0,
    hasNext: page < count - 1,
  };
}

/** A new size starts from the page that holds the first result now on screen. */
export function pageAfterResize(page: number, pageSize: number, newSize: number): number {
  return Math.floor((page * pageSize) / newSize);
}

/**
 * The page a typed number leads to, from zero: past either end the nearest page; anything that is not a number
 * leaves the page as it is.
 */
export function typedPage(typed: string, page: number, count: number): number {
  const value = typed.trim() === '' ? Number.NaN : Math.round(Number(typed));
  return Number.isFinite(value) ? Math.min(Math.max(value, 1), count) - 1 : page;
}
