import { bootstrapApplication } from '@angular/platform-browser';
import { KEANU_MESSAGE_TIMES, KEANU_SUPPORT_CODE_PREFIX, KEANU_TIME_ZONE } from '@keanui/ui';

import { GalleryApp } from './app';
import { applyCascade } from './cascade';
import { applyLook, readLook } from './look';

applyLook(document.documentElement, readLook(location.search));

applyCascade(document, location.search)
  .then(async () => {
    const query = new URLSearchParams(location.search);
    const root = query.has('pattern')
      ? (await import('./catalogue/patterns')).CataloguePatterns
      : query.has('embed') ? (await import('./catalogue/examples')).Catalogue : GalleryApp;
    return bootstrapApplication(root, {
      providers: [
        // Messages stay until they are closed, so that a reviewer and a screenshot see them;
        // a warning with a retry time still leaves when its countdown ends.
        { provide: KEANU_MESSAGE_TIMES, useValue: { success: 3_600_000, undo: 3_600_000, warning: 3_600_000, error: 3_600_000 } },
        // One zone for every reader, so the dates of the gallery read the same on every machine.
        { provide: KEANU_TIME_ZONE, useValue: 'Europe/Rome' },
        { provide: KEANU_SUPPORT_CODE_PREFIX, useValue: 'GA-' },
      ],
    });
  })
  .catch((error: unknown) => console.error(error));
