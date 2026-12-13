/**
 * The playground: one component at a time, with a control for each of its options, the brand, the appearance and the
 * language; the preview beside the controls, and under it the code of what it shows. On a phone the preview comes
 * first and the controls open in a bottom sheet. The address holds every choice.
 */
import { CopyFeedback, DialogActions, DialogClose, DialogContent, DialogTitle, PageHeader, useSheets, useStore } from '@keanui/ui-react';
import type { ReactNode } from 'react';

import { element } from '../element.ts';
import { currentLook, lookName } from '../look.ts';
import { usePhone } from '../phone.ts';
import { codeOf } from '../playground/code.ts';
import { PlaygroundControls } from '../playground/controls.tsx';
import { componentName } from '../playground/options.ts';
import { PlaygroundPreview } from '../playground/preview.tsx';
import { choice } from '../playground/state.ts';
import { t } from '../texts.ts';

/** The controls in a sheet: on a phone, a bottom sheet over the preview, which changes behind it. */
function ControlsSheet(): ReactNode {
  return element(
    'gallery-controls-sheet',
    null,
    <DialogTitle>{t('gallery.playground.options')}</DialogTitle>,
    <DialogContent>
      <PlaygroundControls />
    </DialogContent>,
    <DialogActions>
      <DialogClose className="keanu-button keanu-button-primary" result={true}>
        {t('gallery.playground.done')}
      </DialogClose>
    </DialogActions>,
  );
}

export function PlaygroundScreen(): ReactNode {
  const chosen = useStore(choice);
  const look = useStore(currentLook);
  const phone = usePhone();
  const sheets = useSheets();
  const code = codeOf(chosen, t);
  return element(
    'gallery-playground',
    null,
    <PageHeader data-first-view="status" title={t('gallery.playground.heading')} context={lookName(look)} description={t('gallery.playground.description')}>
      {phone ? (
        <button
          type="button"
          className="keanu-button keanu-button-primary"
          data-first-view="action"
          data-gallery-open="controls"
          onClick={() => sheets.openSideSheet(ControlsSheet, null)}
        >
          {t('gallery.playground.options')}
        </button>
      ) : null}
    </PageHeader>,
    <div className="gallery-playground">
      {phone ? null : (
        <section className="gallery-playground-controls" aria-labelledby="options-heading">
          <h2 id="options-heading">{t('gallery.playground.options')}</h2>
          <PlaygroundControls />
        </section>
      )}
      <div className="gallery-playground-main">
        <section className="gallery-playground-preview" aria-labelledby="preview-heading">
          <h2 id="preview-heading">
            <span>{t('gallery.playground.preview')}</span>: <span>{componentName(chosen.component)}</span>
          </h2>
          <PlaygroundPreview />
        </section>
        <section className="gallery-playground-code" aria-labelledby="code-heading" data-gallery="code">
          <h2 id="code-heading">{t('gallery.playground.code')}</h2>
          <pre>
            <code>{code}</code>
          </pre>
          <p className="gallery-copy">
            <CopyFeedback
              value={code}
              label={t('gallery.playground.copy')}
              copiedMessage={t('gallery.playground.copied')}
              manualMessage={t('gallery.playground.manual')}
            />
          </p>
        </section>
      </div>
    </div>,
  );
}
