/**
 * The states of what a reader presses, in the engine: under a mouse every kind of button
 * has a hover tint and a deeper pressed one; on a phone a tap leaves no tint behind
 * (a touch screen keeps `:hover` on what was tapped last); a tooltip waits for a pointer
 * that rests, and does not come back with a focus a closing menu gives back after Escape;
 * a row of tabs that hides more offers a mouse a scroll button at each end that hides
 * more, and a phone, which swipes, none.
 */
import { states } from '@keanui/ui-guards';

import gallery from './gallery.config.mjs';

states(gallery);
