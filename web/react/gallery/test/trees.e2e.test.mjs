/**
 * The accessibility tree of every screen and state of the React gallery, held to its own recording
 * (recordings/trees.json, made with `keanu-ui-guards record-trees`): the playground's code panel is JSX here by design,
 * so the Angular recording is not this one's. The parity guard holds the two galleries to each other.
 */
import { trees } from '@keanui/ui-guards';

import gallery from './gallery.config.mjs';

trees(gallery, new URL('../recordings/trees.json', import.meta.url).pathname);
