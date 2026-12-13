'use client';
import { assistantCommands, assistantSendKey, type AssistantAction, type AssistantDecision, type AssistantLayout, type AssistantMessage, type AssistantSource } from '@keanui/ui-core';
import { Fragment, type ReactNode, useEffect, useId, useRef, useState } from 'react';

import { mediaStore } from '../bindings/media.ts';
import { useStore } from '../bindings/store.ts';
import { Button } from '../button/button.tsx';
import { Card } from '../card/card.tsx';
import { CopyFeedback } from '../feedback/copy-feedback.tsx';
import { type DataAttributes, host } from '../host.ts';
import { Icon } from '../icon/icon.tsx';
import { useText } from '../provider/texts.ts';
import { Progress } from '../states/progress.tsx';
import { StatusChip } from '../status/status-chip.tsx';

const toolTones = { done: 'positive', running: 'info', failed: 'critical' } as const;
const toolIcons = { done: 'check-circle', running: 'time', failed: 'error' } as const;
const coarsePointer = mediaStore('(pointer: coarse)');

export interface AssistantProps extends DataAttributes {
  readonly messages: readonly AssistantMessage[];
  /** Starters for an empty thread, or follow-ups supplied with the latest answer. */
  readonly suggestions?: readonly string[] | undefined;
  readonly onAction?: ((action: AssistantAction) => void) | undefined;
  readonly layout?: AssistantLayout | undefined;
  /** Streaming updates stay in the log while the reader writes the next draft. */
  /** Prevent a send while attachments or decisions are pending. The draft stays editable. */
  readonly sendDisabled?: boolean | undefined;
  /** A ready attachment allows a file-only turn. */
  readonly hasAttachments?: boolean | undefined;
  readonly statusText?: string | undefined;
  /** Additional controls inside the panel, above the composer. */
  readonly children?: ReactNode;
  /** Optional typed answer renderer. User turns and the copy payload remain plain text. */
  readonly renderAnswer?: (message: AssistantMessage, cite: (sourceId: string) => void) => ReactNode;
  readonly busy?: boolean | undefined;
  readonly onSend: (text: string) => void;
  readonly onStop?: (() => void) | undefined;
  readonly onSource?: ((source: AssistantSource) => void) | undefined;
  readonly onDecision?: ((decision: AssistantDecision) => void) | undefined;
}

/** Present the host's messages without opening a connection or interpreting their contents as markup. */
export function Assistant({ messages, suggestions, onAction, layout = 'chat', busy = false, sendDisabled = false, hasAttachments = false, statusText, children, renderAnswer, onSend, onStop, onSource, onDecision, ...data }: AssistantProps): ReactNode {
  const t = useText();
  const [open, setOpen] = useState(false);
  const expanded = layout !== 'floating' || open;
  const [detail, setDetail] = useState<{ message: string; source: string } | null>(null);
  const [edit, setEdit] = useState<{ id: string; text: string } | null>(null);
  const editTrigger = useRef<HTMLButtonElement | null>(null);
  const editor = useRef<HTMLTextAreaElement>(null);
  const log = useRef<HTMLDivElement>(null);
  const following = useRef(true);
  const editing = edit?.id;
  useEffect(() => { editor.current?.focus(); }, [editing]);
  useEffect(() => {
    const element = log.current;
    if (element && following.current) element.scrollTop = element.scrollHeight;
  }, [messages, expanded]);
  const names = { retry: t('keanu.assistant.retry'), fork: t('keanu.assistant.fork'), up: t('keanu.assistant.up'), down: t('keanu.assistant.down') };
  const field = useRef<HTMLTextAreaElement>(null);
  const help = useId();
  const coarse = useStore(coarsePointer);
  const shortcut = !busy && !sendDisabled && !coarse;
  const [draft, setDraft] = useState('');
  const statuses = { done: t('keanu.assistant.done'), running: t('keanu.assistant.running'), failed: t('keanu.assistant.failed') };

  function finish(save: boolean) {
    if (!edit) return;
    const text = edit.text.trim();
    if (save && (!text || busy)) return;
    editTrigger.current?.focus();
    setEdit(null);
    if (save) onAction?.({ id: edit.id, type: 'edit', text });
  }

  function send() {
    const text = draft.trim();
    if (busy || sendDisabled || (!text && !hasAttachments)) return;
    following.current = true;
    onSend(text);
    setDraft('');
    field.current?.focus();
  }

  return host(
    'keanu-assistant',
    { ...data, className: 'keanu-assistant', 'data-layout': layout },
    layout === 'floating' ? (
      <Button className="keanu-assistant-toggle" icon={open ? 'close' : 'assistant'} icons="leading" type="button" aria-expanded={open} onClick={() => setOpen(!open)}>
        {open ? t('keanu.assistant.hide') : t('keanu.assistant.open')}
      </Button>
    ) : null,
    expanded ? <>
      <Card surface="glass" padding="none" className="keanu-assistant-log" ref={log} onScroll={({ currentTarget: el }) => {
        following.current = el.scrollHeight - el.clientHeight - el.scrollTop <= 1;
      }} role="log" aria-label={t('keanu.assistant.conversation')} aria-busy={busy}>
        {messages.map((item, turnIndex) => {
          const { id, role, text, tools, sources, approval, summary, branch } = item;
          const progress = tools?.some(tool => tool.status === 'failed') ? 'failed' : tools?.some(tool => tool.status === 'running') ? 'running' : 'done';
          function cite(sourceId: string) {
            const source = sources?.find(candidate => candidate.id === sourceId);
            if (!source) return;
            const shown = detail?.message === id && detail.source === source.id;
            if (source.detail) setDetail(shown ? null : { message: id, source: source.id });
            onSource?.(source);
          }
          return (
            <div className="keanu-assistant-turn" key={id} data-role={role}>
              <div className="keanu-assistant-author">
                <Icon name={role === 'assistant' ? 'assistant' : 'person'} />
                {role === 'assistant' ? t('keanu.assistant.assistant') : t('keanu.assistant.user')}
              </div>
              {tools?.length ? (
                <details className="keanu-assistant-steps">
                  <summary>
                    <StatusChip icons="none" tone={toolTones[progress]}>
                      <span className="keanu-assistant-summary">
                        <Icon name={toolIcons[progress]} label={statuses[progress]} />
                        {summary || t('keanu.assistant.steps')}
                      </span>
                    </StatusChip>
                  </summary>
                  <ul className="keanu-assistant-tools" aria-label={t('keanu.assistant.steps')}>
                    {tools.map((tool, index) => (
                      <li className="keanu-assistant-tool" key={index} data-progress={tool.status}>
                        <Icon name={toolIcons[tool.status]} />
                        <span><span className="keanu-visually-hidden">{statuses[tool.status]} </span>{tool.label}</span>
                        {tool.detail ? <small>{tool.detail}</small> : null}
                      </li>
                    ))}
                  </ul>
                </details>
              ) : summary ? <p className="keanu-assistant-steps">{summary}</p> : null}
              {text && editing !== id ? (
                role === 'assistant' && renderAnswer ? renderAnswer(item, cite) : <p className="keanu-assistant-body" dir="auto">{text}</p>
              ) : null}
              {role === 'user' && onAction ? (
                <div className="keanu-assistant-editor" hidden={editing !== id}>
                  {edit?.id === id ? <>
                    <textarea
                      className="keanu-assistant-field keanu-textarea" ref={editor} rows={2} aria-label={t('keanu.assistant.editor')}
                      value={edit.text} onChange={(event) => setEdit({ id, text: event.target.value })}
                      onKeyDown={(event) => {
                        if (event.key === 'Escape' && !event.nativeEvent.isComposing) {
                          event.stopPropagation();
                          finish(false);
                        }
                      }}
                    />
                    <Button type="button" data-action="cancel" onClick={() => finish(false)}>{t('keanu.assistant.cancel')}</Button>
                    <Button type="button" className="keanu-button-primary" data-action="save" onClick={() => finish(true)} disabled={busy || !edit.text.trim()}>{t('keanu.assistant.save')}</Button>
                  </> : null}
                </div>
              ) : null}
              {sources?.length ? (
                <div className="keanu-assistant-sources" role="group" aria-label={t('keanu.assistant.sources')}>
                  {sources.map((source, index) => {
                    const shown = detail?.message === id && detail.source === source.id;
                    const excerpt = help + '-source-' + turnIndex + '-' + index;
                    return (
                      <Fragment key={source.id}>
                        <Button className="keanu-assistant-source keanu-button-plain keanu-chip" type="button" disabled={!source.detail && !onSource}
                          aria-expanded={source.detail ? shown : undefined} aria-controls={source.detail ? excerpt : undefined}
                          onClick={() => cite(source.id)}
                        >
                          <span data-reference="">{index + 1}</span> {source.label}
                          {source.detail ? <Icon name={shown ? 'chevron-up' : 'chevron-down'} /> : null}
                        </Button>
                        {source.detail ? (
                          <Card id={excerpt} className="keanu-assistant-source-detail" role="note" aria-label={source.label} hidden={!shown} dir="auto">
                            {source.detail}
                          </Card>
                        ) : null}
                      </Fragment>
                    );
                  })}
                </div>
              ) : null}
              {approval ? (
                <Card surface="raised" className="keanu-assistant-approval" role="group" aria-label={approval.label}>
                  <Icon name="lock" />
                  <strong>{approval.label}</strong>
                  {approval.detail ? <p>{approval.detail}</p> : null}
                  <div className="keanu-assistant-actions">
                    <Button type="button" className="keanu-button-plain" disabled={!onDecision} onClick={() => onDecision?.({ id: approval.id, approved: false })}>{t('keanu.assistant.reject')}</Button>
                    <Button type="button" className="keanu-button-primary" icon="check-circle" icons="leading" disabled={!onDecision} onClick={() => onDecision?.({ id: approval.id, approved: true })}>{t('keanu.assistant.approve')}</Button>
                  </div>
                </Card>
              ) : null}
              {text || onAction ? (
                <div className="keanu-assistant-commands" role="group" aria-label={t('keanu.assistant.commands')}>
                  {text ? (
                    <CopyFeedback compact value={text} label={t('keanu.assistant.copy')}
                      copiedMessage={t('keanu.assistant.copied')} manualMessage={t('keanu.assistant.copyManual')} />
                  ) : null}
                  {onAction ? <>
                    {role === 'user' ? (
                      <Button type="button" icon="edit" icons="only" className="keanu-icon-button" data-action="edit" disabled={busy}
                        onClick={(event) => {
                          editTrigger.current = event.currentTarget;
                          if (editing !== id) setEdit({ id, text });
                          else editor.current?.focus();
                        }}>{t('keanu.assistant.edit')}</Button>
                    ) : null}
                    {assistantCommands(item).map(({ name, icon, pressed, action }) => (
                      <Button key={name} type="button" icon={icon} icons="only" className="keanu-icon-button" disabled={busy} data-action={name}
                        aria-pressed={pressed} onClick={() => onAction(action)}>{names[name]}</Button>
                    ))}
                    {branch && branch.total > 1 ? (
                      <span className="keanu-assistant-branch">
                        <Button type="button" icon="chevron-left" icons="only" className="keanu-icon-button" data-action="previous" disabled={busy || branch.position <= 1}
                          onClick={() => onAction({ id, type: 'previous' })}>{t('keanu.assistant.previous')}</Button>
                        <span>{branch.position} / {branch.total}</span>
                        <Button type="button" icon="chevron-right" icons="only" className="keanu-icon-button" data-action="next" disabled={busy || branch.position >= branch.total}
                          onClick={() => onAction({ id, type: 'next' })}>{t('keanu.assistant.next')}</Button>
                      </span>
                    ) : null}
                  </> : null}
                </div>
              ) : null}
            </div>
          );
        })}
      </Card>
      <div className="keanu-assistant-activity" role="status">
        {busy ? <Progress label={statusText || t('keanu.assistant.busy')} /> : statusText}
      </div>
      {suggestions?.length ? (
        <div className="keanu-assistant-suggestions" role="group" aria-label={t('keanu.assistant.suggestions')}>
          {suggestions.map((prompt, index) => (
            <Button type="button" className="keanu-button-plain keanu-chip" key={index} disabled={busy || sendDisabled || !prompt.trim()} onClick={() => {
              following.current = true;
              onSend(prompt.trim());
              field.current?.focus();
            }}>{prompt}<Icon name="arrow-forward" /></Button>
          ))}
        </div>
      ) : null}
      {children}
      <Card surface="glass" padding="none" className="keanu-assistant-composer">
        <textarea
          ref={field}
          className="keanu-assistant-field keanu-textarea"
          rows={1}
          aria-label={t('keanu.assistant.message')}
          aria-describedby={shortcut ? help : undefined}
          placeholder={t('keanu.assistant.placeholder')}
          value={draft}
          onChange={(event) => setDraft(event.target.value)}
          onKeyDown={(event) => {
            if (!busy && !sendDisabled && assistantSendKey(event.nativeEvent, coarse)) {
              event.preventDefault();
              send();
            }
          }}
        />
        <Button
          className="keanu-button-primary"
          type="button"
          icon={busy ? 'stop' : 'arrow-forward'}
          icons="only"
          disabled={busy ? !onStop : sendDisabled || (!draft.trim() && !hasAttachments)}
          onClick={busy ? onStop : send}
        >
          {busy ? t('keanu.assistant.stop') : t('keanu.assistant.send')}
        </Button>
      </Card>
      {shortcut ? <p id={help} className="keanu-assistant-help">{t('keanu.assistant.help')}</p> : null}
    </> : null,
  );
}
