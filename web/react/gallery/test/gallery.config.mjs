/**
 * The gallery the guards of `@keanui/ui-guards` run on: the build the `test` script makes, the screens and states every
 * gallery of the components shares, all of them, the code samples of its playground in JSX, and where the pictures of
 * every state go (ignored by git).
 */
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

import { defineGallery, PLAYGROUND, SCREENS } from '@keanui/ui-guards';

const here = dirname(dirname(fileURLToPath(import.meta.url)));

export { PLAYGROUND, SCREENS };

/**
 * The code the playground shows for a choice, in JSX: the props that differ from their default, in the order of the
 * controls. The guard presses each choice and matches the code against these.
 */
export const REACT_CODE = {
  button: [{ icons: 'only' }, /^<Button type="button" className="keanu-button-primary" icon="add" icons="only">/],
  'page-header': [{ layout: 'stacked', icons: 'only', details: 'on' }, /^<PageHeader [^>]*layout="stacked" icons="only"[^>]* phoneDetails>/],
  notice: [{ heading: 'on', surface: 'banner' }, /^<Notice [^>]*surface="banner"[^>]*heading="/],
  'empty-state': [{ icons: 'none', action: 'off' }, /^<EmptyState [^>]*icons="none" \/>$/],
  'status-chip': [{ icons: 'leading' }, /^<StatusChip tone="positive" icons="leading">/],
  pager: [{}, /^<Pager\b/],
  'language-menu': [{ icons: 'only' }, /^<LanguageMenu icons="only" \/>$/],
  messages: [{ width: 'narrow' }, /^<Messages width="narrow" \/>/],
  dialog: [{ width: 'wide', density: 'compact' }, /openDialog\(.*\{ width: 'wide', density: 'compact' \}\)/s],
  'side-sheet': [{ width: 'narrow' }, /openSideSheet\(.*\{ width: 'narrow' \}\)/s],
};

export default defineGallery({
  build: join(here, 'dist-test', 'browser'),
  screens: SCREENS,
  playground: PLAYGROUND,
  code: REACT_CODE,
  screenshots: process.env.GALLERY_SCREENSHOTS ?? join(here, 'screenshots'),
  folder: './web/react/gallery',
});
