import { createConsent } from '@keanui/ui-core';
import { Button, Card, Carousel, Consent, CourtesyPage, LoginPage, Notice, PageHeader, SupportCode } from '@keanui/ui-react';
import { type ReactNode, useEffect, useState } from 'react';

import { statuses, statusOf, studio, watchChoices } from '../../../../angular/gallery/src/catalogue/studio.ts';
import { t } from '../texts.ts';

const copy = {
  brand: t('gallery.pages.brand'),
  heading: t('gallery.pages.heading'),
  description: t('gallery.pages.description'),
  username: t('gallery.pages.username'),
  password: t('gallery.pages.password'),
  signIn: t('gallery.pages.signIn'),
  busy: t('gallery.pages.busy'),
  showPassword: t('gallery.pages.showPassword'),
  hidePassword: t('gallery.pages.hidePassword'),
  required: t('gallery.pages.required'),
  reset: t('gallery.pages.reset'),
  recovery: t('gallery.pages.recovery'),
  back: t('gallery.pages.back'),
  workspace: t('gallery.pages.workspace'),
  heading403: t('gallery.pages.heading403'),
  body403: t('gallery.pages.body403'),
  heading404: t('gallery.pages.heading404'),
  body404: t('gallery.pages.body404'),
  heading500: t('gallery.pages.heading500'),
  body500: t('gallery.pages.body500'),
  heading503: t('gallery.pages.heading503'),
  body503: t('gallery.pages.body503'),
  headingoffline: t('gallery.pages.headingoffline'),
  bodyoffline: t('gallery.pages.bodyoffline'),
  offline: t('gallery.pages.offline'),
  action: t('gallery.pages.action'),
  scenario: t('gallery.pages.scenario'),
  title: t('gallery.pages.title'),
  consentBody: t('gallery.pages.consentBody'),
  necessary: t('gallery.pages.necessary'),
  analytics: t('gallery.pages.analytics'),
  media: t('gallery.pages.media'),
  accept: t('gallery.pages.accept'),
  reject: t('gallery.pages.reject'),
  save: t('gallery.pages.save'),
  manage: t('gallery.pages.manage'),
  count: t('gallery.pages.count'),
  next: t('gallery.pages.next'),
  locked: t('gallery.pages.locked'),
  ridge: t('gallery.pages.ridge'),
  ridgeAlt: t('gallery.pages.ridgeAlt'),
  ridgeBody: t('gallery.pages.ridgeBody'),
  lagoon: t('gallery.pages.lagoon'),
  lagoonAlt: t('gallery.pages.lagoonAlt'),
  lagoonBody: t('gallery.pages.lagoonBody'),
  arcade: t('gallery.pages.arcade'),
  arcadeAlt: t('gallery.pages.arcadeAlt'),
  arcadeBody: t('gallery.pages.arcadeBody'),
};
const view = studio(location.search, copy);
const labels = { ...copy, description: copy.consentBody };

function Privacy(): ReactNode {
  const [consent] = useState(() => createConsent({ version: 'v1', purposes: ['analytics', 'media'] }));
  const [index, setIndex] = useState(0);
  const [media, setMedia] = useState(false);
  const [count, setCount] = useState<number | null>(null);
  useEffect(() => watchChoices(consent, setMedia, setCount), [consent]);
  const print = view.slides[index];
  function next(): void {
    setIndex((current) => (current + 1) % view.slides.length);
    setCount((current) => current === null ? null : current + 1);
  }
  return (
    <>
      <Consent controller={consent} labels={labels} />
      {print ? (
        <Card render={<article />} className="gallery-print">
          {media ? <img data-gallery-media="" src={print.image} alt={print.alt} /> : <small>{copy.locked}</small>}
          <div aria-live="polite">
            <strong>{print.title}</strong>
            {count !== null ? <small>{copy.count} · {count}</small> : null}
          </div>
          <Button type="button" className="keanu-button" onClick={next}>{copy.next}</Button>
        </Card>
      ) : null}
    </>
  );
}

export function PagesDemo(): ReactNode {
  const [selected, setSelected] = useState(0);
  const [status, setStatus] = useState(view.initial);
  const [help, setHelp] = useState(false);
  const [open, setOpen] = useState(false);
  function enter(): void {
    setHelp(false);
    setOpen(true);
  }
  function preview(): ReactNode {
    if (open) return (
      <>
        <PageHeader title={copy.workspace} />
        <Carousel label={copy.workspace} slides={view.slides} index={selected} onIndexChange={setSelected} />
        <Button type="button" className="keanu-button" data-gallery-return="" onClick={() => setOpen(false)}>{copy.back}</Button>
      </>
    );
    switch (view.name) {
      case 'login-page':
        return (
          <LoginPage copy={copy} onResetPassword={() => setHelp(true)} onSignIn={enter}>
            {help ? <Notice message={copy.recovery} /> : null}
            <Carousel layout="poster" label={copy.workspace} slides={view.slides} index={selected} onIndexChange={setSelected} />
          </LoginPage>
        );
      case 'courtesy-page':
        return (
          <>
            <CourtesyPage copy={view.status(status)} status={status} onAction={enter}>
              {status === 404 || status === 'offline' ? (
                <Carousel label={copy.workspace} slides={view.slides} index={selected} onIndexChange={setSelected} />
              ) : status === 500 ? <SupportCode code="ST-4827" /> : null}
            </CourtesyPage>
            {view.showPicker ? (
              <label className="keanu-field">
                <span className="keanu-field-label">{copy.scenario}</span>
                <select data-gallery-status="" className="keanu-select" value={status} onChange={(event) => setStatus(statusOf(event.target.value))}>
                  {statuses.map((id) => (
                    <option key={id} value={id}>{id === 'offline' ? copy.offline : id} · {view.status(id).heading}</option>
                  ))}
                </select>
              </label>
            ) : null}
          </>
        );
      case 'carousel':
        return <Carousel label={copy.workspace} slides={view.slides} layout={view.layout} />;
      case 'consent':
        return <Privacy />;
      default:
        return null;
    }
  }
  return <div className="gallery-studio">{preview()}</div>;
}
