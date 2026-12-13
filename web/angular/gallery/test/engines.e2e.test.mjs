/**
 * The layout and keyboard guards, sampled in the two other engines a reader meets:
 * WebKit on a phone (the engine of every browser on an iPhone) and Firefox on a
 * desktop. Chromium runs every guard over every screen, state and look; these runs take
 * a few screens and states that show what an engine lays out or focuses differently:
 *
 * - at 320 px, with the text at its size, at twice it and with the root text at twice
 *   its own, no sampled screen or state scrolls sideways and no page header squeezes
 *   its title under 8em;
 * - dialogs and sheets take their place (a bottom sheet on the phone; centred, or at
 *   the right edge, on the desktop), and on the desktop the frame fills the viewport;
 * - Tab reaches every control of the sampled screens, each with a whole focus ring of
 *   3:1; each dialog and sheet takes the focus, holds it, closes with Escape and gives
 *   it back.
 *
 * Their browsers are installed in CI, where these runs are required. On a machine
 * without them each run is skipped with a notice, as ./check does for Chromium.
 */
import { engines } from '@keanui/ui-guards';

import gallery from './gallery.config.mjs';

engines(gallery);
