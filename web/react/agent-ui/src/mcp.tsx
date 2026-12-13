'use client';
import { initialElicitationValues, type ElicitationField, type ElicitationValues, type McpHost } from '@keanui/agent-core/mcp';
import { agentMessage, type AgentMessageId } from '@keanui/agent-css';
import { Button, Card, useLocale } from '@keanui/ui-react';
import { useEffect, useId, useRef, useState, useSyncExternalStore } from 'react';

type Snapshot = ReturnType<McpHost['getSnapshot']>;
type Prompt = NonNullable<Snapshot['prompt']>;
type App = NonNullable<Snapshot['app']>;

function useWords() {
  const locale = useLocale();
  return (key: AgentMessageId) => agentMessage(key, {}, locale);
}

function Field({ field, value, invalid, change }: {
  field: ElicitationField;
  value: ElicitationValues[string] | undefined;
  invalid: boolean;
  change: (value: ElicitationValues[string]) => void;
}) {
  const id = useId();
  const t = useWords();
  const hint = field.description ? id + '-hint' : '';
  const error = invalid ? id + '-error' : '';
  const attrs = {
    id, required: field.required, 'aria-invalid': invalid || undefined,
    'aria-describedby': [hint, error].filter(Boolean).join(' ') || undefined,
  };
  const numeric = field.kind === 'integer' || field.kind === 'number';
  const type = numeric ? 'number' : field.format === 'date' || field.format === 'email'
    ? field.format : field.format === 'uri' ? 'url' : 'text';
  return (
    <div className="keanu-agent-mcp-field keanu-field">
      <label className="keanu-field-label" htmlFor={id}>
        <bdi>{field.label}</bdi>{field.required ? <span aria-hidden="true">*</span> : null}
      </label>
      {field.kind === 'boolean' ? (
        <select className="keanu-select" {...attrs} value={value === undefined ? '' : String(value)}
          onChange={event => change(event.target.value === '' ? '' : event.target.value === 'true')}>
          <option value="">{t('keanu.agentMcp.choose')}</option>
          <option value="true">{t('keanu.agentMcp.yes')}</option>
          <option value="false">{t('keanu.agentMcp.no')}</option>
        </select>
      ) : field.kind === 'multi' || field.kind === 'enum' ? (
        <select className="keanu-select" {...attrs} multiple={field.kind === 'multi'} value={field.kind === 'multi' ? (Array.isArray(value) ? value : []) : String(value ?? '')}
          onChange={event => change(field.kind === 'multi'
            ? Array.from(event.target.selectedOptions, option => option.value)
            : event.target.value)}>
          {field.kind === 'enum' ? <option value="">{t('keanu.agentMcp.choose')}</option> : null}
          {field.options.map(choice => <option key={choice.value} value={choice.value}>{choice.label}</option>)}
        </select>
      ) : (
        <input className="keanu-input" {...attrs} type={type} placeholder={field.format === 'date-time' ? '2026-01-01T10:00:00Z' : undefined} value={String(value ?? '')} onChange={event => change(event.target.value)}
          min={field.minimum} max={field.maximum} step={numeric ? field.kind === 'integer' ? 1 : 'any' : undefined} />
      )}
      {hint ? <p className="keanu-field-hint" id={hint}>{field.description}</p> : null}
      {invalid ? <p className="keanu-agent-mcp-error" id={error} role="alert">{t('keanu.agentMcp.invalid')}</p> : null}
    </div>
  );
}

function Elicit({ host, prompt }: { host: McpHost; prompt: Prompt }) {
  const t = useWords();
  const title = useId();
  const focusError = useRef(false);
  const [values, setValues] = useState(() => initialElicitationValues(prompt));
  const [invalid, setInvalid] = useState<readonly string[]>([]);
  const form = useRef<HTMLFormElement>(null);
  useEffect(() => {
    if (focusError.current && invalid.length) form.current?.querySelector<HTMLElement>('[aria-invalid="true"]')?.focus();
    focusError.current = false;
  }, [invalid]);
  return (
    <Card render={<form ref={form} autoComplete="off" noValidate />} className="keanu-agent-mcp" aria-labelledby={title} onSubmit={event => {
      event.preventDefault();
      event.stopPropagation();
      focusError.current = true;
      setInvalid(host.respond(prompt.id, 'accept', values));
    }}>
      <strong role="status" id={title}><bdi>{host.serverName}</bdi> · <bdi>{prompt.message}</bdi></strong>
      {prompt.mode === 'url' ? (
        <a href={prompt.url} target="_blank" rel="noopener noreferrer" referrerPolicy="no-referrer">
          <bdi>{prompt.url}</bdi>
          <span className="keanu-visually-hidden">{t('keanu.agentMarkdown.externalLink')}</span>
        </a>
      ) : <>
        <p className="keanu-field-hint">{t('keanu.agentMcp.warning')}</p>
        {prompt.fields.map(field => (
          <Field key={field.name} field={field} invalid={invalid.includes(field.name)}
            value={Object.hasOwn(values, field.name) ? values[field.name] : undefined}
            change={next => {
              setValues({ ...values, [field.name]: next });
              if (invalid.includes(field.name)) setInvalid(invalid.filter(name => name !== field.name));
            }} />
        ))}
      </>}
      <div className="keanu-agent-mcp-actions">
        <Button type="submit" className="keanu-button-primary">{t('keanu.agentMcp.accept')}</Button>
        <Button type="button" onClick={() => host.respond(prompt.id, 'decline')}>{t('keanu.agentMcp.decline')}</Button>
        <Button type="button" onClick={() => host.respond(prompt.id, 'cancel')}>{t('keanu.agentMcp.cancel')}</Button>
      </div>
    </Card>
  );
}

function AppCard({ host, app }: { host: McpHost; app: App }) {
  const t = useWords();
  const title = useId();
  const parent = useRef<HTMLDivElement>(null);
  const [failed, setFailed] = useState(false);
  useEffect(() => {
    if (parent.current) return host.mountApp(app.id, parent.current, () => setFailed(true));
  }, [host, app.id]);
  return (
    <Card render={<section />} surface="raised" className="keanu-agent-mcp" aria-labelledby={title}>
      <strong id={title}><bdi>{host.serverName}</bdi> · <bdi>{app.title}</bdi></strong>
      <div className="keanu-agent-mcp-frame" ref={parent} />
      {failed ? <p role="alert" className="keanu-agent-mcp-error">{t('keanu.agentMcp.failed')}</p> : null}
      <div className="keanu-agent-mcp-actions">
        <Button type="button" onClick={() => host.closeApp(app.id)}>{t('keanu.agentMcp.close')}</Button>
      </div>
    </Card>
  );
}

export function McpCards({ host }: { host: McpHost }) {
  const { prompt, app } = useSyncExternalStore(host.subscribe, host.getSnapshot, host.getSnapshot);
  // Identifiers belong to one host. Its successor can start numbering again at one.
  const [owner, setOwner] = useState({ host, version: 0 });
  if (owner.host !== host) setOwner({ host, version: owner.version + 1 });
  return <>
    {app ? <AppCard host={host} app={app} key={`app-${owner.version}-${app.id}`} /> : null}
    {prompt ? <Elicit host={host} prompt={prompt} key={`prompt-${owner.version}-${prompt.id}`} /> : null}
  </>;
}
