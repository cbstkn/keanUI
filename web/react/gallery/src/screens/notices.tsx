/** Every tone of a notice on every surface, on the page when it loads: not the outcome of something the reader did, so not announced. */
import { Notice, PageHeader, type NoticeSurface, type NoticeTone } from '@keanui/ui-react';
import type { ReactNode } from 'react';

import { element } from '../element.ts';
import { LOOK, lookName } from '../look.ts';
import { t } from '../texts.ts';

const TONES: readonly { tone: NoticeTone; message: string }[] = [
  { tone: 'info', message: t('gallery.notices.info') },
  { tone: 'success', message: t('gallery.notices.success') },
  { tone: 'warning', message: t('gallery.notices.warning') },
  { tone: 'error', message: t('gallery.notices.error') },
  { tone: 'neutral', message: t('gallery.notices.neutral') },
];

const SURFACES: readonly { id: NoticeSurface; name: string }[] = [
  { id: 'inline', name: t('gallery.notices.inline') },
  { id: 'banner', name: t('gallery.notices.banner') },
  { id: 'toast', name: t('gallery.notices.toast') },
];

export function NoticesScreen(): ReactNode {
  return element(
    'gallery-notices',
    null,
    <PageHeader data-first-view="status" title={t('gallery.notices.heading')} context={lookName(LOOK)} description={t('gallery.notices.description')} />,
    ...SURFACES.map((surface, index) => (
      <section key={surface.id} className="gallery-section" aria-labelledby={`${surface.id}-heading`}>
        <h2 id={`${surface.id}-heading`}>{surface.name}</h2>
        <div className="gallery-stack" data-gallery={`notices-${surface.id}`} data-first-view={index === 0 ? 'status' : undefined}>
          {TONES.map((item) => (
            <Notice
              key={item.tone}
              tone={item.tone}
              surface={surface.id}
              message={item.message}
              announce={false}
              dismissible={surface.id === 'toast'}
              code={item.tone === 'error' && surface.id !== 'inline' ? 'GA-3C7E19A0B5D2F846' : undefined}
            >
              {item.tone === 'error' && surface.id !== 'inline' ? (
                <button type="button" className="keanu-button">
                  {t('gallery.retry')}
                </button>
              ) : null}
            </Notice>
          ))}
        </div>
      </section>
    )),
  );
}
