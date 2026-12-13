/**
 * The guard of the layered stylesheet: with `?cascade=layered` the gallery draws with the design's base styles and the
 * component styles in their cascade layers, and every element computes the styles it has without them, on every
 * screen and state, dialogs and sheets as they open and as they close.
 */
import { cascade } from '@keanui/ui-guards';

import gallery from './gallery.config.mjs';

cascade(gallery);
