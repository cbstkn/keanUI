/**
 * The accessibility guard a product runs on its own screens, on every screen and
 * every state of the gallery: in each look (phone and desktop, light and dark, the
 * three brands, Italian and English) axe finds no violation (WCAG 2.2 AA and its
 * best practices), every control is a 44 px target, the page does not scroll
 * sideways on a phone, and nothing is logged as an error. The playground's states,
 * every value of every variant, run with the default brand and sample the others.
 * Every state is pictured for review in screenshots/<look>/<screen>[-<state>].png,
 * with report.json beside.
 */
import { accessibility } from '@keanui/ui-guards';

import gallery from './gallery.config.mjs';

accessibility(gallery);
