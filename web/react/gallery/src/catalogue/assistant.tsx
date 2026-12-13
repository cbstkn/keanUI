import { Assistant, type AssistantLayout, Button, Card, PageHeader, Progress, StatusChip } from '@keanui/ui-react';
import { type ReactNode, useState, useSyncExternalStore } from 'react';

import { createConversation, reviewDraft } from '../../../../angular/gallery/src/catalogue/conversation.ts';
import { t } from '../texts.ts';

const labels = {
  handoff: t('gallery.assistant.handoff'),
  remaining: t('gallery.assistant.remaining'),
  ready: t('gallery.assistant.ready'),
  insert: t('gallery.assistant.insert'),
  inserted: t('gallery.assistant.inserted'),
  skipped: t('gallery.assistant.skipped'),
  expired: t('gallery.assistant.expired'),
  request: t('gallery.assistant.request'),
  answer: t('gallery.assistant.answer'),
  summary: t('gallery.assistant.summary'),
  tool: t('gallery.assistant.tool'),
  check: t('gallery.assistant.check'),
  source: t('gallery.assistant.source'),
  detail: t('gallery.assistant.detail'),
  approval: t('gallery.assistant.approval'),
  approved: t('gallery.assistant.approved'),
  rejected: t('gallery.assistant.rejected'),
  review: t('gallery.assistant.review'),
  reviewAnswer: t('gallery.assistant.reviewAnswer'),
  deadline: t('gallery.assistant.deadline'),
  reply: t('gallery.assistant.reply'),
  alternate: t('gallery.assistant.alternate'),
  stopped: t('gallery.assistant.stopped'),
};

const tasks = [t('gallery.assistant.draft'), t('gallery.assistant.checkFiles'), t('gallery.assistant.notes')];

export function AssistantDemo({ layout }: { readonly layout: AssistantLayout }): ReactNode {
  const [demo] = useState(() => createConversation(labels, tasks));
  const view = useSyncExternalStore(demo.subscribe, demo.getSnapshot);

  return (
    <div className="gallery-assistant-demo" data-placement={layout}>
      {layout === 'sidecar' || layout === 'floating' ? (
        <Card render={<article />} surface="raised" className="gallery-project" data-gallery="project">
          <PageHeader title={t('gallery.assistant.heading')} context={labels.detail} phoneDetails description={t('gallery.assistant.brief')} />
          <Progress label={t('gallery.assistant.progress')} value={view.progress} percentage />
          <fieldset className="keanu-choices">
            <legend className="keanu-choices-legend">{t('gallery.assistant.checklist')}</legend>
            {tasks.map((task, index) => (
              <label key={task} className="keanu-choice">
                <input type="checkbox" className="keanu-checkbox" checked={view.done[index]}
                  onChange={() => demo.toggle(index)} />
                <span>{task}</span>
              </label>
            ))}
          </fieldset>
          {layout === 'sidecar' ? (
            <section className="gallery-handoff">
              <strong>{t('gallery.assistant.handoffHeading')}</strong>
              {view.note ? (
                <>
                  <p data-gallery="handoff" role="status">{view.note}</p>
                  <Button type="button" icon="delete" onClick={demo.remove}>{t('gallery.assistant.removeHandoff')}</Button>
                </>
              ) : (
                <>
                  <p>{t('gallery.assistant.preview')}</p>
                  <Button type="button" icon="assistant" className="keanu-button-primary" disabled={view.busy}
                    onClick={(event) => { demo.draft(); reviewDraft(event.currentTarget); }}>{labels.handoff}</Button>
                </>
              )}
            </section>
          ) : null}
          {view.reminder ? <StatusChip tone="positive">{t('gallery.assistant.reminder')}</StatusChip> : null}
        </Card>
      ) : null}
      <Assistant messages={view.messages} layout={layout} suggestions={view.suggestions} busy={view.busy}
        onSend={demo.send} onStop={demo.stop} onDecision={demo.decide} onAction={demo.act} />
    </div>
  );
}
