/**
 * The keyboard part of the accessibility guard, on the components:
 *
 * - on every screen, in every brand and theme, on a phone and a desktop, Tab
 *   reaches every control, in turn, and each shows a focus ring: drawn, at least
 *   2 px, 3:1 against what it is drawn on, and whole (nothing clips it);
 * - the first stop is the way to skip to the content, and it shows;
 * - each dialog and sheet opens from the keyboard, focuses its first field (on a
 *   phone, the bottom sheet itself), holds the focus (Tab and Shift+Tab stay
 *   inside), closes with Escape and gives the focus back to its button;
 * - the language menu opens, moves with the arrows, closes with Escape and leads to
 *   the same screen in the other language;
 * - the floating messages are reached with Tab, undone with Enter, dismissed with
 *   Escape, and a question answered "later" with it;
 * - a pager turned from the keyboard sends the focus to the start of its list;
 * - every control that shows an icon and no words has a name, and the keyboard's
 *   focus shows it in a tooltip, whole inside the window;
 * - on the playground, all of this holds for every value of every variant.
 */
import { keyboard } from '@keanui/ui-guards';

import gallery from './gallery.config.mjs';

keyboard(gallery);
