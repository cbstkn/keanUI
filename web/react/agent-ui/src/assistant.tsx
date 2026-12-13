'use client';
import { attachmentsReady, type Attachment, type Message } from '@keanui/agent-core';
import { statusLine } from '@keanui/agent-core/view';
import { agentMessage } from '@keanui/agent-css';
import { Assistant as Panel, Button, useLocale, type AssistantLayout, type AssistantMessage, type AssistantTool, type AssistantSource } from '@keanui/ui-react';
import { useRef, useState, useSyncExternalStore } from 'react';

import { AgentMarkdown } from './markdown.tsx';
import { McpCards } from './mcp.tsx';
import { Decisions } from './decisions.tsx';
import type { AssistantController } from './use-assistant.ts';

export interface AssistantProps {
  readonly controller: AssistantController;
  readonly layout?: AssistantLayout;
  readonly onSource?: (source: AssistantSource) => void;
  readonly onError?: (error: unknown) => void;
}

// Only plain conversation text, cited excerpts, and tool names/states enter the visual model.
function present(controller: AssistantController, message: Message, locale: string): AssistantMessage[] {
  if (message.role === 'system') return [];
  const { id, parts } = message;
  const sources = new Map<string, AssistantSource>();
  const tools: AssistantTool[] = [];
  const content: string[] = [];
  const files: string[] = [];
  for (const part of parts) {
    if (part.type === 'file') {
      files.push(agentMessage('keanu.agentMessage.attachment', { NAME: part.name || part.kind }, locale));
    }
    if (part.type === 'tool') {
      const status = part.state === 'done' ? 'done' : ['failed', 'denied', 'cancelled'].includes(part.state) ? 'failed' : 'running';
      tools.push({ label: part.name, status });
    }
    if (part.type !== 'text') continue;
    content.push(part.text);
    for (const citation of part.citations) {
      const key = citation.sourceId;
      if (!Object.hasOwn(controller.thread.sources, key)) continue;
      const source = controller.thread.sources[key];
      if (!source || sources.has(key)) continue;
      const detail = citation.quote || source.snippet;
      sources.set(key, { id: key, label: source.title, ...(detail ? { detail } : {}) });
    }
  }
  const branch = controller.branch(id);
  return [{
    id, text: content.join('\n\n'), ...(files.length ? { summary: files.join(' · ') } : {}), role: message.untrusted ? 'assistant' : message.role, tools, feedback: controller.feedback.get(id) ?? null,
    ...(branch ? { branch } : {}), sources: [...sources.values()],
  }];
}

const empty: readonly Attachment[] = [];
const noFiles = () => empty;
const noSubscription = () => () => undefined;

export function Assistant(props: AssistantProps) {
  // A new conversation must never inherit an unsent draft, selected source or open editor.
  return <Conversation key={props.controller.thread.id} {...props} />;
}

function Conversation({ controller, layout, onSource, onError }: AssistantProps) {
  const { thread, status, files } = controller;
  const locale = useLocale();
  const picker = useRef<HTMLInputElement>(null);
  const queue = useSyncExternalStore(files?.subscribe ?? noSubscription, files?.getSnapshot ?? noFiles, noFiles);
  const [failed, setFailed] = useState(false);
  const waiting = status === 'awaiting-input';
  const busy = status === 'submitted' || status === 'streaming' || status === 'reconnecting';
  const blocked = !attachmentsReady(queue);
  const line = statusLine(thread);
  const notice = line ? agentMessage(line.id, line.values, locale)
    : blocked ? agentMessage('keanu.agentComposer.filesWait', {}, locale)
    : thread.run.end === 'stopped' ? agentMessage('keanu.agentThread.announceStopped', {}, locale)
    : thread.run.end === 'complete' ? agentMessage('keanu.agentThread.announceReady', {}, locale) : '';
  function run(work: Promise<void>) {
    setFailed(false);
    void work.catch((error: unknown) => {
      setFailed(true);
      onError?.(error);
    });
  }

  return (
    <Panel
      layout={layout} messages={controller.path.flatMap(message => present(controller, message, locale))}
      renderAnswer={(item, cite) => thread.messages[item.id]?.parts.map(part => part.type === 'text' ? (
        <AgentMarkdown key={part.id} text={part.text} streaming={part.streaming} citations={part.citations}
          sources={item.sources ?? []} onCitation={cite} />
      ) : null)}
      suggestions={thread.suggestions} onSource={onSource} busy={busy} statusText={notice}
      sendDisabled={waiting || blocked || thread.run.end === 'truncated'} hasAttachments={queue.length > 0}
      onSend={text => run(controller.send(text))} onStop={() => run(controller.stop())}
      onAction={controller.branching && !waiting && !queue.length && thread.run.end !== 'truncated' ? action => run(controller.act(action)) : undefined}
    >
      {failed || status === 'error' ? (
        <div role="alert">
          {agentMessage('keanu.agentMessage.failed', {}, locale)}
          {status === 'error' ? <Button type="button" onClick={() => run(controller.retry())}>{agentMessage('keanu.agentMessage.retry', {}, locale)}</Button> : null}
        </div>
      ) : null}
      {waiting ? <Decisions key={thread.run.runId} controller={controller} run={run} /> : null}
      {controller.mcp ? <McpCards host={controller.mcp} /> : null}
      {files ? <>
        <input hidden multiple type="file" ref={picker} onChange={(event) => {
          for (const file of Array.from(event.target.files ?? [])) void files.add(file);
          event.target.value = '';
        }} />
        <div className="keanu-agent-attachments">
          <Button type="button" disabled={busy || waiting} onClick={() => picker.current?.click()}>{agentMessage('keanu.agentComposer.attach', {}, locale)}</Button>
          {queue.map(item => (
            <div className="keanu-agent-attachments-item" key={item.id} data-keanu-state={item.status}>
              <span className="keanu-agent-attachments-name">
                {agentMessage(item.status === 'failed' ? 'keanu.agentAttachments.failed' : item.status === 'ready' ? 'keanu.agentAttachments.ready' : 'keanu.agentAttachments.uploading', { NAME: item.name }, locale)}
              </span>
              {item.status === 'uploading' ? <progress value={item.progress} aria-label={agentMessage('keanu.agentAttachments.progress', { NAME: item.name }, locale)} /> : null}
              <Button type="button" icon="close" icons="only" onClick={() => files.remove(item.id)}>{agentMessage('keanu.agentAttachments.remove', { NAME: item.name }, locale)}</Button>
            </div>
          ))}
        </div>
      </> : null}
    </Panel>
  );
}
