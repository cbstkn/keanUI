/**
 * The screens of the gallery, in the order of its navigation, as the Angular gallery has them. Each one is its own
 * address (`/en/sheets`), loaded as a whole page, so the gallery needs no router and a test opens any state with one
 * address.
 */
import { t } from './texts.ts';

export interface GalleryScreen {
  /** The path under the base of the build; empty for the overview. */
  readonly slug: string;
  /** The name in the navigation. */
  readonly name: string;
  /** What the screen shows, on the overview. */
  readonly summary: string;
}

export const SCREENS: readonly GalleryScreen[] = [
  { slug: '', name: t('gallery.screen.overview'), summary: t('gallery.screen.overview.summary') },
  { slug: 'playground', name: t('gallery.screen.playground'), summary: t('gallery.screen.playground.summary') },
  { slug: 'layout', name: t('gallery.screen.layout'), summary: t('gallery.screen.layout.summary') },
  { slug: 'sheets', name: t('gallery.screen.sheets'), summary: t('gallery.screen.sheets.summary') },
  { slug: 'messages', name: t('gallery.screen.messages'), summary: t('gallery.screen.messages.summary') },
  { slug: 'notices', name: t('gallery.screen.notices'), summary: t('gallery.screen.notices.summary') },
  { slug: 'lists', name: t('gallery.screen.lists'), summary: t('gallery.screen.lists.summary') },
  { slug: 'pager', name: t('gallery.screen.pager'), summary: t('gallery.screen.pager.summary') },
  { slug: 'status', name: t('gallery.screen.status'), summary: t('gallery.screen.status.summary') },
  { slug: 'formats', name: t('gallery.screen.formats'), summary: t('gallery.screen.formats.summary') },
  { slug: 'language', name: t('gallery.screen.language'), summary: t('gallery.screen.language.summary') },
  { slug: 'copy', name: t('gallery.screen.copy'), summary: t('gallery.screen.copy.summary') },
  { slug: 'icons', name: t('gallery.screen.icons'), summary: t('gallery.screen.icons.summary') },
];
