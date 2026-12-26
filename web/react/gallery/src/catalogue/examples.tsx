import type { Icons } from '@keanui/ui-core';
import {
  Button,
  Card,
  CommandsTrigger,
  CopyFeedback,
  Countdown,
  Density,
  FieldError,
  Flag,
  Icon,
  KEANU_LANGUAGES,
  Kpi,
  LanguageMenu,
  Messages,
  PasswordField,
  PhoneFold,
  Progress,
  ScrollRow,
  SegmentedControl,
  Skeleton,
  SupportCode,
  Table,
  Tooltip,
  useFeedback,
  useSheets,
} from '@keanui/ui-react';
import { type ReactNode, useState } from 'react';

import { languageHref, readExample } from '../../../../angular/gallery/src/catalogue/example.ts';
import '../../../../angular/gallery/src/catalogue/examples.scss';
import { TEXTS } from '../playground/code.ts';
import { readChoice, valueOf } from '../playground/options.ts';
import { PlaygroundPreview } from '../playground/preview.tsx';
import { choice, messagesOf } from '../playground/state.ts';
import { TABS } from '../screens/layout.tsx';
import { CELLS, COLUMNS, PERIODS, RECORDS, recordKey } from '../screens/lists.tsx';
import { COMMANDS, RESULTS } from '../screens/sheets.tsx';
import { TILES } from '../screens/status.tsx';
import { t } from '../texts.ts';
import { AssistantDemo } from './assistant.tsx';
import { InputsDemo } from './inputs.tsx';
import { NavigationDemo } from './navigation.tsx';
import { PagesDemo } from './pages.tsx';
import { StoryDemo } from './story.tsx';

const example = readExample(location.search);
const chosen = readChoice(example.playground);
if (example.name) choice.set(chosen);
const iconsShown = ['search', 'document', 'person', 'calendar', 'inbox', 'settings'] as const;
const columns = COLUMNS.slice(0, 3);

/** The catalogue has its own controls outside the frame. Only the live example belongs here. */
export function Catalogue(): ReactNode {
  const sheets = useSheets();
  const feedback = useFeedback();
  const [current, setCurrent] = useState('summary');
  const [panel, setPanel] = useState<'create' | 'filter' | 'search' | null>(null);
  const toggle = (action: 'create' | 'filter' | 'search'): void => setPanel(panel === action ? null : action);
  const [invalid, setInvalid] = useState(example.name === 'field-error');
  const [deadline] = useState(() => Date.now() + 90_000);
  const [result, setResult] = useState('');
  const icons = (valueOf(chosen, 'icons') || undefined) as Icons | undefined;
  const tile = TILES[0];

  async function confirm(): Promise<void> {
    const ok = await sheets.confirm({
      title: t('gallery.sheets.archive.title'),
      message: t('gallery.sheets.archive.message'),
      confirmLabel: t('gallery.sheets.archive.confirm'),
    });
    setResult(ok ? RESULTS.confirmed : RESULTS.cancelled);
  }

  async function question(): Promise<void> {
    const accepted = await feedback.ask({ message: t('gallery.messages.version'), accept: t('gallery.messages.reload'), decline: t('gallery.messages.later') });
    setResult(accepted ? t('gallery.messages.accepted') : t('gallery.messages.declined'));
  }

  return (
    <>
      <Messages width={messagesOf(chosen).width} density={example.density} />
      <Density render={<main />} value={example.density} className="gallery-example" data-example={example.name}>
        <fieldset className="gallery-example-content" disabled={example.disabled}>
          {preview()}
          {panel === 'create' ? (
            <label className="keanu-field gallery-form">
              <span className="keanu-field-label">{t('gallery.lists.name')}</span>
              <input className="keanu-input" autoComplete="off" />
            </label>
          ) : null}
          {panel === 'filter' ? (
            <label className="keanu-field gallery-form">
              <span className="keanu-field-label">{t('gallery.layout.state')}</span>
              <select className="keanu-select">
                <option>{t('gallery.layout.state.any')}</option>
                <option>{t('gallery.layout.state.open')}</option>
                <option>{t('gallery.layout.state.closed')}</option>
              </select>
            </label>
          ) : null}
          {panel === 'search' ? (
            <label className="keanu-field gallery-form">
              <span className="keanu-field-label">{t('gallery.icons.search')}</span>
              <input type="search" className="keanu-input" />
            </label>
          ) : null}
          {result ? <p className="gallery-result" role="status">{result}</p> : null}
        </fieldset>
      </Density>
    </>
  );

  function preview(): ReactNode {
    switch (example.name) {
      case 'inputs':
      case 'select':
      case 'combobox':
      case 'multiselect':
      case 'tag-input':
      case 'number-input':
      case 'otp-input':
      case 'date-picker':
      case 'date-range-picker':
      case 'time-picker':
      case 'slider':
      case 'range-slider':
      case 'toggle':
      case 'toggle-group':
        return <InputsDemo />;
      case 'assistant':
        return <AssistantDemo layout={example.layout} />;
      case 'login-page':
      case 'courtesy-page':
      case 'carousel':
      case 'consent':
        return <PagesDemo />;
      case 'scene':
      case 'headline':
      case 'steps':
      case 'area-chart':
        return <StoryDemo />;
      case 'card':
        return (
          <Card render={<article />} surface={example.surface} padding={example.padding}>
            <strong>{t('gallery.card.name')}</strong>
            <span>{t('gallery.card.detail')}</span>
          </Card>
        );
      case 'button':
      case 'density':
        return (
          <Button type="button" className="keanu-button-primary" icon="add" icons={icons}
            aria-expanded={panel === 'create'} onClick={() => toggle('create')}>{t(TEXTS.newProject)}</Button>
        );
      case 'tooltip':
        return (
          <Tooltip text={t('gallery.icons.search')}>
            <button type="button" className="keanu-icon-button" onClick={() => toggle('search')}>
              <Icon name="search" label={t('gallery.icons.search')} />
            </button>
          </Tooltip>
        );
      case 'icon':
        return <div className="gallery-row">{iconsShown.map((icon) => <Icon key={icon} name={icon} label={icon} />)}</div>;
      case 'language-menu':
        return <LanguageMenu labelled href={languageHref} />;
      case 'flag':
        return (
          <div className="gallery-row">
            {KEANU_LANGUAGES.map((language) => (
              <span className="gallery-row" key={language.locale} lang={language.locale}>
                <Flag code={language.flag} />{language.nativeName}
              </span>
            ))}
          </div>
        );
      case 'scroll-row':
        return (
          <ScrollRow render={<nav />} className="gallery-tabs" aria-label={t('gallery.layout.row.label')}>
            {TABS.map((tab) => (
              <a key={tab.id} href={`#${tab.id}`} aria-current={tab.id === current ? 'page' : undefined}
                onClick={(event) => { event.preventDefault(); setCurrent(tab.id); }}>{tab.name}</a>
            ))}
          </ScrollRow>
        );
      case 'page-header':
      case 'sidebar':
        return <NavigationDemo />;
      case 'phone-fold':
        return (
          <PhoneFold className="gallery-fold">
            <summary>{t('gallery.layout.filters')}</summary>
            <label className="keanu-field">
              <span className="keanu-field-label">{t('gallery.layout.state')}</span>
              <select className="keanu-select">
                <option>{t('gallery.layout.state.any')}</option>
                <option>{t('gallery.layout.state.open')}</option>
                <option>{t('gallery.layout.state.closed')}</option>
              </select>
            </label>
          </PhoneFold>
        );
      case 'command-palette':
        return (
          <CommandsTrigger commands={COMMANDS} onChosen={(id) => setResult(COMMANDS.find((command) => command.id === id)?.label ?? id)}>
            <Icon name="search" /><span>{t('gallery.sheets.commands.open')}</span>
          </CommandsTrigger>
        );
      case 'confirmation':
        return <button type="button" className="keanu-button" onClick={() => void confirm()}>{t('gallery.sheets.archive.open')}</button>;
      case 'question':
        return <button type="button" className="keanu-button" onClick={() => void question()}>{t('gallery.messages.ask')}</button>;
      case 'support-code':
        return <SupportCode code="GA-3C7E19A0B5D2F846" />;
      case 'copy-feedback':
        return (
          <div className="gallery-copy">
            <span>ORD-2026-1042</span>
            <CopyFeedback value="ORD-2026-1042" label={t('gallery.copy.label')}
              copiedMessage={t('gallery.copy.copied')} manualMessage={t('gallery.copy.manual')} />
          </div>
        );
      case 'countdown':
        return <Countdown deadline={deadline} />;
      case 'skeleton':
        return <div className="gallery-form"><Skeleton label={t('gallery.lists.loadingLabel')} rows={4} /></div>;
      case 'progress':
        return <div className="gallery-form"><Progress label={t('gallery.lists.uploading')} value={40} percentage /></div>;
      case 'password-field':
        return (
          <div className="keanu-field gallery-form">
            <label className="keanu-field-label" htmlFor="sample-password">{t('gallery.pages.password')}</label>
            <PasswordField showLabel={t('gallery.pages.showPassword')} hideLabel={t('gallery.pages.hidePassword')}
              disabled={example.disabled}>
              <input className="keanu-input" type="password" id="sample-password" autoComplete="new-password"
                disabled={example.disabled} autoCapitalize="none" spellCheck={false} />
            </PasswordField>
          </div>
        );
      case 'field':
      case 'field-error':
        return (
          <>
            <div className="keanu-field gallery-form">
              <label className="keanu-field-label" htmlFor="project-name">{t('gallery.lists.name')}</label>
              <input id="project-name" className="keanu-input" autoComplete="off" aria-invalid={invalid || undefined}
                aria-describedby={invalid ? 'project-error' : undefined} onChange={(event) => setInvalid(event.target.value.trim().length < 3)} />
              {invalid ? <FieldError id="project-error">{t('gallery.lists.nameError')}</FieldError> : null}
            </div>
            {example.name === 'field' ? (
              <>
                <label className="keanu-field gallery-form">
                  <span className="keanu-field-label">{t('gallery.layout.state')}</span>
                  <select className="keanu-select">
                    <option>{t('gallery.layout.state.open')}</option>
                    <option>{t('gallery.layout.state.closed')}</option>
                  </select>
                </label>
                <label className="keanu-field gallery-form">
                  <span className="keanu-field-label">{t('gallery.sheets.place.notes')}</span>
                  <textarea className="keanu-textarea" rows={3} />
                </label>
              </>
            ) : null}
          </>
        );
      case 'choice':
        return (
          <label className="keanu-choice">
            <input type="checkbox" className="keanu-checkbox" defaultChecked />
            <span>{t('gallery.lists.push')}</span>
          </label>
        );
      case 'switch':
        return (
          <label className="keanu-choice">
            <input type="checkbox" role="switch" className="keanu-switch" defaultChecked />
            <span>{t('gallery.lists.aloud')}</span>
          </label>
        );
      case 'choices':
        return (
          <fieldset className="keanu-choices">
            <legend className="keanu-choices-legend">{t('gallery.lists.readers')}</legend>
            <label className="keanu-choice">
              <input type="radio" name="readers" className="keanu-radio" defaultChecked />
              <span>{t('gallery.lists.onlyMe')}</span>
            </label>
            <label className="keanu-choice">
              <input type="radio" name="readers" className="keanu-radio" />
              <span>{t('gallery.lists.team')}</span>
            </label>
          </fieldset>
        );
      case 'segmented-control':
        return <SegmentedControl label={t('gallery.lists.period')} options={PERIODS} defaultValue="week" />;
      case 'table':
        return (
          <div className="gallery-stack">
            <Table label={t('gallery.lists.tableLabel')} rows={RECORDS} columns={columns} rowKey={recordKey}
              size={5} sizes={[5, 10, 25]} cells={CELLS} />
          </div>
        );
      case 'kpi':
        return tile ? <div className="gallery-form"><Kpi {...tile} period={t('gallery.kpi.period')} /></div> : null;
      default:
        return <PlaygroundPreview onAction={toggle} />;
    }
  }
}
