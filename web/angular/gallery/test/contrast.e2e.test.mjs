/**
 * The contrast guard. @keanui/design checks the pairs of colour roles of every brand
 * (`contrastFailures`). This one
 * checks what the components paint with them, as the browser paints it, on every
 * screen and in every state, in both themes and every brand:
 *
 * - every text has 4.5:1 against what is behind it (3:1 when large), including the
 *   colours mixed from two tokens and the layers axe leaves as "incomplete";
 * - every field, and every button that draws an edge or a fill, stands out from what
 *   is around it by 3:1 (WCAG 1.4.11).
 *
 * The focus ring is measured where the keyboard puts it (keyboard.e2e.test.mjs).
 */
import { contrast } from '@keanui/ui-guards';

import gallery from './gallery.config.mjs';

contrast(gallery);
