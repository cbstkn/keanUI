/**
 * The layout guards (page length, first viewport, desktop shell, row alignment,
 * and the 320 px reflow of the accessibility guard), on the components:
 *
 * - at 320 px, with the text at its size, at twice its size element by element and
 *   with the root text at twice its size (a browser's or a phone's text setting), no
 *   screen and no state scrolls sideways, and no page header squeezes its title under
 *   8em beside its actions;
 * - on a phone (390 by 664 px) each screen stays within its budget of phone screens,
 *   and each component within its own: a page header is one line (two where its
 *   actions would squeeze its title), a pager two rows;
 * - what a screen marks for the first viewport is whole and uncovered on arrival;
 * - from 600 by 480 px up the frame fills the viewport and only the screen scrolls,
 *   and dialogs and sheets take their place: centred, at the right edge, at the bottom;
 * - what repeats in rows (a status, an icon, the arrows of a pager, a flag) keeps one column;
 *   this and the place of the bottom sheets hold with the root text at twice its size too.
 */
import { layout } from '@keanui/ui-guards';

import gallery from './gallery.config.mjs';

layout(gallery);
