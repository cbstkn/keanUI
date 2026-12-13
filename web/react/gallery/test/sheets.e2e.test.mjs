/**
 * The guard of dialogs and sheets as they come and go, on the Sheets screen:
 *
 * - a dialog and a side sheet leave with their exit animation, on the exit easing,
 *   then close with their result and give the focus back; with reduced motion they
 *   close at once;
 * - a sheet's header holds its title and a close button: a 44 px icon with a name
 *   in the language of the page, shown in a tooltip on the keyboard's focus, that
 *   closes with no result;
 * - on a phone a bottom sheet takes the focus itself, so no keyboard covers it
 *   before it is read; a confirmation keeps its cancel button focused;
 * - a bottom sheet follows a finger down from its handle, goes back when let go
 *   short, and closes when dragged far enough or flicked;
 * - in the dark theme the page behind a dialog recedes: its text shows at most 3:1.
 *
 * The other guards run with reduced motion, to measure and picture what stays; this
 * one turns it off where it watches a movement.
 */
import { sheets } from '@keanui/ui-guards';

import gallery from './gallery.config.mjs';

sheets(gallery);
