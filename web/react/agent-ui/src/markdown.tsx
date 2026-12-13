'use client';
import { agentMessage, type AgentMessageId } from '@keanui/agent-css';
import { createMarkdownStream, levelsBefore, placeHeadings, type CitationRange, type SafeNode } from '@keanui/agent-markdown';
import { useLocale, type AssistantSource } from '@keanui/ui-react';
import { createElement, Fragment, type ReactNode, useState } from 'react';

export interface AgentMarkdownProps {
  readonly text: string;
  readonly streaming?: boolean;
  readonly citations?: readonly CitationRange[];
  readonly sources?: readonly AssistantSource[];
  readonly onCitation?: (sourceId: string) => void;
}

type Link = Extract<SafeNode, { type: 'link' }>;

// An external URL only becomes actionable after an explicit request to inspect its real destination.
function Address({ link, children }: { link: Link; children: ReactNode }) {
  const locale = useLocale();
  const [shown, show] = useState(false);
  return <>
    <button className="keanu-agent-markdown-link" type="button" aria-expanded={shown} onClick={() => show(!shown)}>
      {children}<span className="keanu-agent-markdown-external" aria-hidden="true" />
      <span className="keanu-visually-hidden">{agentMessage('keanu.agentMarkdown.externalLink', {}, locale)}</span>
    </button>
    {shown ? <span className="keanu-agent-markdown-address">
      <bdi>{link.href}</bdi>{' '}
      <a href={link.href} target="_blank" rel="noopener noreferrer" referrerPolicy="no-referrer">
        {agentMessage('keanu.agentMarkdown.linkOpen', { HOST: link.host || link.href }, locale)}
      </a>
    </span> : null}
  </>;
}

/** One stream per text part. Only the closed Markdown vocabulary reaches JSX. */
export function AgentMarkdown({ text, streaming = false, citations = [], sources = [], onCitation }: AgentMarkdownProps) {
  const locale = useLocale();
  const t = (id: AgentMessageId, values?: Record<string, string | number>) => agentMessage(id, values, locale);
  const [stream] = useState(() => createMarkdownStream());
  const numbers = new Map(sources.map(({ id }, at) => [id, at + 1]));
  const blocks = stream.update(text, {
    streaming, citations: citations.filter(c => numbers.has(c.sourceId)), numberOf: id => numbers.get(id) ?? 0,
  });
  const before = levelsBefore(blocks.map(block => block.nodes), 1);

  return <div dir="auto" className="keanu-agent-markdown" data-keanu-streaming={streaming || undefined}>
    {blocks.map((block, index) => {
      const { levels } = placeHeadings(block.nodes, 1, before[index] ?? 1);
      const children = (nodes: readonly SafeNode[]): ReactNode => nodes.map((node, at) => <Fragment key={at}>{draw(node)}</Fragment>);
      function draw(node: SafeNode): ReactNode {
        switch (node.type) {
          case 'text': return node.text;
          case 'break': return <br />;
          case 'rule': return <hr />;
          case 'paragraph': return <p>{children(node.children)}</p>;
          case 'emphasis': return <em>{children(node.children)}</em>;
          case 'strong': return <strong>{children(node.children)}</strong>;
          case 'delete': return <del>{children(node.children)}</del>;
          case 'blockquote': return <blockquote>{children(node.children)}</blockquote>;
          case 'inlineCode': return <code>{node.text}</code>;
          case 'inlineMath':
          case 'math': return <code className="keanu-agent-markdown-math">{node.text}</code>;
          case 'heading': return createElement('h' + (levels.get(node) ?? 2), {'data-keanu-level': node.level}, children(node.children));
          case 'code': return <pre role="region" tabIndex={0} className="keanu-agent-markdown-code"
            aria-label={node.lang ? t('keanu.agentMarkdown.codeLanguage', { LANGUAGE: node.lang }) : t('keanu.agentMarkdown.code')}>
            <code>{node.text}</code>
          </pre>;
          case 'list': {
            const items = node.items.map((item, at) => <li key={at}>
              {item.checked === undefined ? null : <input type="checkbox" checked={item.checked} disabled
                aria-label={t(item.checked ? 'keanu.agentMarkdown.taskDone' : 'keanu.agentMarkdown.taskOpen')} />}
              {children(item.children)}
            </li>);
            return node.ordered ? <ol start={node.start}>{items}</ol> : <ul>{items}</ul>;
          }
          case 'table': return <div className="keanu-agent-markdown-table" role="region" tabIndex={0} aria-label={t('keanu.agentMarkdown.table')}>
            <table>
              <thead><tr>{node.header.map((cell, i) => <th key={i} scope="col" data-keanu-align={node.align[i]}>{children(cell)}</th>)}</tr></thead>
              <tbody>{node.rows.map((row, i) => <tr key={i}>
                {row.map((cell, j) => <td key={j} data-keanu-align={node.align[j]}>{children(cell)}</td>)}
              </tr>)}</tbody>
            </table>
          </div>;
          case 'link': return <Address key={node.href} link={node}>{children(node.children)}</Address>;
          case 'image':
          case 'blockedImage': return <span className="keanu-agent-markdown-blocked" title={t('keanu.agentMarkdown.imageBlockedWhy')}>
            {node.alt ? t('keanu.agentMarkdown.imageBlocked', { ALT: node.alt }) : t('keanu.agentMarkdown.imageBlockedNoAlt')}
          </span>;
          case 'cited': return <span className="keanu-agent-markdown-cited">{children(node.children)}</span>;
          case 'citation': {
            const source = sources[node.number - 1];
            if (!source || source.id !== node.sourceId) return null;
            return <button type="button" className="keanu-agent-citation"
              aria-label={t('keanu.agentCitation.label', { NUMBER: node.number, TITLE: source.label })}
              disabled={!onCitation} onClick={() => onCitation?.(node.sourceId)}>
              <span className="keanu-agent-citation-number">{node.number}</span>
            </button>;
          }
        }
      }
      return <div key={block.key} className="keanu-agent-markdown-block">{children(block.nodes)}</div>;
    })}
  </div>;
}
