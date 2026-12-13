/**
 * The playground, as a reader uses it: each choice of a control changes the preview,
 * the address and the code at once; the address reproduces the view, in the other
 * language too; the code is copied with one press; on a phone the controls open in a
 * bottom sheet over the preview.
 */
import { STYLES } from '@keanui/design';
import { playground } from '@keanui/ui-guards';

import gallery from './gallery.config.mjs';

playground(gallery, STYLES);
