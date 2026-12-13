/**
 * The floating messages of the application (`Messages`, in the frame of the gallery): each button reports one kind,
 * "Every message" all of them at once.
 */
import { PageHeader, useFeedback } from '@keanui/ui-react';
import { type ReactNode, useState } from 'react';

import { element } from '../element.ts';
import { LOOK, lookName } from '../look.ts';
import { t } from '../texts.ts';

export function MessagesScreen(): ReactNode {
  const feedback = useFeedback();
  /** What the reader did with the last question or undo. */
  const [answer, setAnswer] = useState('');

  const success = (): void => void feedback.success(t('gallery.messages.saved'));
  const undoable = (): void => void feedback.success(t('gallery.messages.removed'), () => setAnswer(t('gallery.messages.restored')));
  const warning = (): void =>
    feedback.report('PUT /draft', {
      kind: 'retryable',
      tone: 'warning',
      code: 'GA-5D2E8B0C41F7A936',
      message: t('gallery.messages.busy'),
      deadline: Date.now() + 90_000,
    });
  const error = (): void =>
    feedback.report('GET /items', { kind: 'unavailable', code: 'GA-9A41C07E3B2D5F18', message: t('gallery.messages.unavailable'), deadline: null });
  const question = (): void =>
    void feedback
      .ask({ message: t('gallery.messages.version'), accept: t('gallery.messages.reload'), decline: t('gallery.messages.later') })
      .then((accepted) => setAnswer(accepted ? t('gallery.messages.accepted') : t('gallery.messages.declined')));
  const all = (): void => {
    question();
    warning();
    error();
    undoable();
  };

  return element(
    'gallery-messages',
    null,
    <PageHeader data-first-view="status" title={t('gallery.messages.heading')} context={lookName(LOOK)} description={t('gallery.messages.description')}>
      <button type="button" className="keanu-button keanu-button-primary" data-first-view="action" data-gallery-message="all" onClick={all}>
        {t('gallery.messages.all')}
      </button>
    </PageHeader>,
    <p className="gallery-result" role="status">
      {answer}
    </p>,
    <section className="gallery-section" aria-labelledby="outcome-heading">
      <h2 id="outcome-heading">{t('gallery.messages.outcomes')}</h2>
      <div className="gallery-row">
        <button type="button" className="keanu-button" data-gallery-message="success" onClick={success}>
          {t('gallery.messages.success')}
        </button>
        <button type="button" className="keanu-button" data-gallery-message="undo" onClick={undoable}>
          {t('gallery.messages.undoable')}
        </button>
      </div>
    </section>,
    <section className="gallery-section" aria-labelledby="incident-heading">
      <h2 id="incident-heading">{t('gallery.messages.incidents')}</h2>
      <div className="gallery-row">
        <button type="button" className="keanu-button" data-gallery-message="warning" onClick={warning}>
          {t('gallery.messages.warning')}
        </button>
        <button type="button" className="keanu-button" data-gallery-message="error" onClick={error}>
          {t('gallery.messages.error')}
        </button>
      </div>
    </section>,
    <section className="gallery-section" aria-labelledby="question-heading">
      <h2 id="question-heading">{t('gallery.messages.questions')}</h2>
      <button type="button" className="keanu-button" data-gallery-message="question" onClick={question}>
        {t('gallery.messages.ask')}
      </button>
    </section>,
    <section className="gallery-section" aria-labelledby="clear-heading">
      <h2 id="clear-heading">{t('gallery.messages.clearing')}</h2>
      <button type="button" className="keanu-button" data-gallery-message="clear" onClick={() => feedback.clear()}>
        {t('gallery.messages.clear')}
      </button>
    </section>,
  );
}
