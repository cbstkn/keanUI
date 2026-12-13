/**
 * The gallery's start: the look of the address on the root element, then the frame and its screen inside the
 * provider of @keanui/ui-react, with the settings the Angular gallery gives its components.
 */
import './styles.scss';

import { UiProvider } from '@keanui/ui-react';
import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';

import { Catalogue } from './catalogue/examples.tsx';
import { App } from './app.tsx';
import { applyCascade } from './cascade.ts';
import { applyLook, LOOK } from './look.ts';
import { LOCALE } from './texts.ts';

applyLook(document.documentElement, LOOK);

const root = document.querySelector('gallery-root');
if (!root) throw new Error('The page has no gallery-root element.');
const embedded = new URLSearchParams(location.search).has('embed');
if (embedded) root.classList.remove('gallery-shell');
applyCascade(document, location.search)
  .then(() =>
    createRoot(root).render(
      <StrictMode>
        <UiProvider
          locale={LOCALE}
          // One zone for every reader, so the dates of the gallery read the same on every machine.
          timeZone="Europe/Rome"
          supportCodePrefix="GA-"
          // Messages stay until they are closed, so that a reviewer and a screenshot see them; a warning with a retry
          // time still leaves when its countdown ends.
          messageTimes={{ success: 3_600_000, undo: 3_600_000, warning: 3_600_000, error: 3_600_000 }}
        >
          {embedded ? <Catalogue /> : <App />}
        </UiProvider>
      </StrictMode>,
    ),
  )
  .catch((error: unknown) => console.error(error));
