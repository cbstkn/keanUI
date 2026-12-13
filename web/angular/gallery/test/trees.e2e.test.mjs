/**
 * The accessibility tree of every screen and state of the gallery, held to the recording made before the styles,
 * the logic and the guards of @keanui/ui moved to the shared packages (recordings/trees.json).
 */
import { trees } from '@keanui/ui-guards';

import gallery from './gallery.config.mjs';

trees(gallery, new URL('../recordings/trees.json', import.meta.url).pathname);
