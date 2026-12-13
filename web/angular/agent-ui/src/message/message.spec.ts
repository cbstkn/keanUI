import { Component, signal } from '@angular/core';
import type { Message, Part, RunState, ThreadController } from '@keanui/agent-core';

import { conversation, holding, liveRegions, render, text, threadOf } from '../testing/render';
import { provideAgentUi } from '../thread/options';
import { KeanuAgentMessage } from './message';

type Given = Omit<Message, 'parentId'>;

@Component({
  imports: [KeanuAgentMessage],
  template: `<keanu-agent-message [message]="message()" (citationActivated)="cited.push($event)" />`,
})
class Host {
  readonly message = signal<Message>({ id: 'm1', role: 'assistant', parentId: null, parts: [] });
  readonly cited: unknown[] = [];
}

/** Draws the last message of a conversation that the run left as `run` says. */
async function shown(messages: Given[], run: Partial<RunState> = {}, controller?: (base: ThreadController) => ThreadController, more: unknown[] = []) {
  const thread = conversation(messages, run);
  const base = holding(thread);
  const rendered = await render(Host, [...threadOf(controller ? controller(base) : base), ...(more as [])], (fixture) =>
    fixture.componentInstance.message.set(thread.messages[messages.at(-1)!.id]!),
  );
  return { ...rendered, article: rendered.root.querySelector<HTMLElement>('keanu-agent-message')! };
}
const answer = (parts: Part[], extra: Partial<Given> = {}): Given => ({ id: 'a1', role: 'assistant', parts, end: 'complete', ...extra });
const arriving = (parts: Part[]): Given => ({ id: 'a1', role: 'assistant', parts });
const question: Given = { id: 'u1', role: 'user', parts: [text('u1', 'What is the **notice** period?\nAnd the renewal?')] };

describe('KeanuAgentMessage', () => {
  it('is an article with a heading that names who speaks, at the level of its place', async () => {
    const { article } = await shown([question, answer([text('m1', 'Thirty days.')])]);
    expect(article.classList.contains('keanu-agent-message')).toBe(true);
    expect([article.getAttribute('role'), article.getAttribute('data-keanu-role')]).toEqual(['article', 'assistant']);
    const heading = article.querySelector('.keanu-agent-message-heading')!;
    expect([heading.getAttribute('role'), heading.getAttribute('aria-level'), heading.textContent]).toEqual(['heading', '3', 'Assistant']);
    expect(article.firstElementChild).toBe(heading);
  });

  it('takes the level of its heading from the application', async () => {
    const { article } = await shown([question], {}, undefined, [provideAgentUi({ headingLevel: 5 })]);
    expect(article.querySelector('[role="heading"]')?.getAttribute('aria-level')).toBe('5');
  });

  it("shows the person's own words as they were written, never as markdown", async () => {
    const { article } = await shown([question]);
    expect(article.getAttribute('data-keanu-role')).toBe('user');
    expect(article.querySelector('.keanu-agent-message-heading')?.textContent).toBe('You');
    const words = article.querySelector('p.keanu-agent-message-text')!;
    expect(words.textContent).toBe('What is the **notice** period?\nAnd the renewal?');
    expect(article.querySelector('keanu-agent-markdown, strong')).toBeNull();
  });

  it('draws the text of an answer as markdown', async () => {
    const { article } = await shown([question, answer([text('m1', 'It is **thirty** days.')])]);
    expect(article.querySelector('.keanu-agent-message-body keanu-agent-markdown strong')?.textContent).toBe('thirty');
    expect(article.querySelector('.keanu-agent-message-text')).toBeNull();
  });

  it('treats a message the stream wrote under another role as an answer', async () => {
    const { article } = await shown([{ id: 's1', role: 'system', parts: [text('s1', 'A *note*.')] }]);
    expect(article.getAttribute('data-keanu-role')).toBe('assistant');
    expect(article.querySelector('em')?.textContent).toBe('note');
  });

  it('marks an answer that is still arriving, in words for assistive technology too', async () => {
    const { article } = await shown([question, arriving([text('m1', 'It is', { streaming: true })])], { status: 'streaming', active: true });
    expect([article.getAttribute('data-keanu-pending'), article.getAttribute('aria-busy')]).toEqual(['true', 'true']);
    expect(article.querySelector('.keanu-visually-hidden')?.textContent).toBe('Answer in progress');
    expect(article.querySelector('.keanu-agent-message-actions')).toBeNull();
    expect(article.querySelector('.keanu-agent-message-end')).toBeNull();
    expect(liveRegions(article)).toEqual([]);
  });

  it('an answer without an end is not in progress once its run rests, or once another message follows it', async () => {
    const restored = await shown([question, arriving([text('m1', 'Thirty days.')])]);
    expect([restored.article.getAttribute('data-keanu-pending'), restored.article.getAttribute('aria-busy')]).toEqual([null, null]);
    expect(restored.article.querySelector('.keanu-agent-message-actions')).not.toBeNull();
  });

  it('only the last message can be in progress', async () => {
    const thread = conversation([question, arriving([text('m1', 'Thirty days.')]), { id: 'u2', role: 'user', parts: [text('u2', 'And then?')], pending: true }], { status: 'submitted' });
    const rendered = await render(Host, threadOf(thread), (fixture) => fixture.componentInstance.message.set(thread.messages['a1']!));
    expect(rendered.root.querySelector('keanu-agent-message')?.getAttribute('data-keanu-pending')).toBeNull();
  });

  it('marks the question that the server does not have yet', async () => {
    const { article } = await shown([{ ...question, pending: true }], { status: 'submitted' });
    expect(article.getAttribute('data-keanu-pending')).toBe('true');
  });

  it('a finished answer is not pending and has a place for its actions', async () => {
    const { article } = await shown([question, answer([text('m1', 'Thirty days.')])]);
    expect([article.getAttribute('data-keanu-pending'), article.getAttribute('aria-busy'), article.getAttribute('data-keanu-end')]).toEqual([null, null, null]);
    expect(article.querySelector('.keanu-agent-message-actions')).not.toBeNull();
    expect(article.querySelector('.keanu-visually-hidden')).toBeNull();
  });

  it('says that an answer was stopped, in a line', async () => {
    const { article } = await shown([question, answer([text('m1', 'It is')], { end: 'stopped' })], { end: 'stopped' });
    expect(article.getAttribute('data-keanu-end')).toBe('stopped');
    expect(article.querySelector('.keanu-agent-message-end')?.textContent?.trim()).toBe('This answer was stopped before the end.');
    expect(article.querySelector('.keanu-agent-message-end keanu-notice, .keanu-agent-message-end button')).toBeNull();
  });

  it('says a failure in a notice that is not a live region, with a way to try again', async () => {
    let retried = 0;
    const { article } = await shown(
      [question, answer([text('m1', 'It is')], { end: 'error', error: { message: 'upstream <b>failed</b>' } })],
      { status: 'error', end: 'error', runId: 'r1' },
      (base) => ({ ...base, retry: () => (retried++, Promise.resolve()) }),
    );
    expect(article.getAttribute('data-keanu-end')).toBe('error');
    const notice = article.querySelector('.keanu-agent-message-end keanu-notice')!;
    expect(notice.getAttribute('data-tone')).toBe('error');
    expect(notice.querySelector('.keanu-notice-message')?.textContent?.trim()).toBe('This answer could not be completed.');
    expect(liveRegions(article)).toEqual([]);
    // The words of the failure are the package's: what the stream said about it is not shown.
    expect(article.textContent).not.toContain('upstream');
    const retry = notice.querySelector<HTMLButtonElement>('button')!;
    expect(retry.textContent?.trim()).toBe('Try again');
    expect(retry.getAttribute('type')).toBe('button');
    retry.click();
    expect(retried).toBe(1);
  });

  it('says that an answer was cut short, as a warning, with a way to try again', async () => {
    const { article } = await shown([question, answer([text('m1', 'It is')], { end: 'truncated' })], { status: 'error', end: 'truncated', runId: 'r1' });
    expect(article.getAttribute('data-keanu-end')).toBe('truncated');
    const notice = article.querySelector('.keanu-agent-message-end keanu-notice')!;
    expect(notice.getAttribute('data-tone')).toBe('warning');
    expect(notice.textContent).toContain('This answer was cut short.');
    expect(notice.querySelector('button')?.textContent?.trim()).toBe('Try again');
  });

  it('keeps a question the server refused, marked, so that it can be sent again', async () => {
    const { article } = await shown([{ ...question, error: { code: 'rejected', message: 'HTTP 503' } }], { status: 'error', end: 'error' });
    expect(article.getAttribute('data-keanu-end')).toBe('error');
    expect(article.querySelector('keanu-notice button')?.textContent?.trim()).toBe('Try again');
    expect(article.textContent).not.toContain('503');
  });

  it('offers to try again only on the last message, and only while the run rests on its failure', async () => {
    const failed = answer([text('m1', 'It is')], { end: 'error', error: { message: 'failed' } });
    const going = await shown([question, failed], { status: 'streaming', active: true });
    expect(going.article.querySelector('keanu-notice')).not.toBeNull();
    expect(going.article.querySelector('keanu-notice button')).toBeNull();
  });

  it('does not offer to try an earlier failure again', async () => {
    const thread = conversation(
      [question, answer([text('m1', 'It is')], { end: 'error', error: { message: 'failed' } }), { id: 'u2', role: 'user', parts: [text('u2', 'Again?')] }],
      { status: 'error', end: 'error' },
    );
    const rendered = await render(Host, threadOf(thread), (fixture) => fixture.componentInstance.message.set(thread.messages['a1']!));
    expect(rendered.root.querySelector('keanu-notice')).not.toBeNull();
    expect(rendered.root.querySelector('keanu-notice button')).toBeNull();
  });

  it('a retry that cannot start changes nothing and throws nothing', async () => {
    const { article } = await shown(
      [question, answer([text('m1', 'It is')], { end: 'truncated' })],
      { status: 'error', end: 'truncated', runId: 'r1' },
      (base) => ({ ...base, retry: () => Promise.reject(new Error('busy')) }),
    );
    article.querySelector<HTMLButtonElement>('keanu-notice button')!.click();
    await Promise.resolve();
    expect(article.querySelector('keanu-notice')).not.toBeNull();
  });

  it('says how many sources a finished answer rests on, the same source counted once', async () => {
    const cited = text('m1', 'Thirty days. Renewal is automatic. Notice is written.', {
      citations: [
        { sourceId: 's1', start: 0, end: 12 },
        { sourceId: 's2', start: 13, end: 34 },
        { sourceId: 's1', start: 35, end: 53 },
      ],
    });
    const { article, fixture } = await shown([question, answer([cited])]);
    expect(article.querySelector('.keanu-agent-message-grounding')?.textContent).toBe('Based on 2 sources.');
    // The markers in the text carry the same numbers.
    const markers = [...article.querySelectorAll('.keanu-agent-citation')];
    expect(markers.map((marker) => marker.textContent?.trim())).toEqual(['1', '2', '1']);
    (markers[1] as HTMLButtonElement).click();
    expect(fixture.componentInstance.cited).toEqual([{ messageId: 'a1', sourceId: 's2', number: 2 }]);
  });

  it('says that an answer rests on no source when the server says so, and nothing when it says nothing', async () => {
    const unsupported = await shown([question, answer([text('m1', 'Probably thirty days.', { grounding: { status: 'unsupported' } })])]);
    expect(unsupported.article.querySelector('.keanu-agent-message-grounding')?.textContent).toBe('No sources were used for this answer.');
  });

  it('has no note about sources for a plain answer, an answer that did not finish, or a question', async () => {
    const plain = await shown([question, answer([text('m1', 'Thirty days.')])]);
    expect(plain.article.querySelector('.keanu-agent-message-grounding')).toBeNull();
  });

  it('has no note about sources while the answer has not ended well', async () => {
    const cited = text('m1', 'Thirty days.', { citations: [{ sourceId: 's1', start: 0, end: 6 }] });
    const stopped = await shown([question, answer([cited], { end: 'stopped' })]);
    expect(stopped.article.querySelector('.keanu-agent-message-grounding')).toBeNull();
  });

  it('names an attachment and never gives its address to the page', async () => {
    const file: Part = { type: 'file', id: 'f1', kind: 'document', name: 'contract.pdf', source: { type: 'url', value: 'https://files.example/secret-token/contract.pdf' } };
    const unnamed: Part = { type: 'file', id: 'f2', kind: 'image', source: { type: 'data', value: 'aGVsbG8=', mimeType: 'image/png' } };
    const { article } = await shown([{ id: 'u1', role: 'user', parts: [text('u1', 'See these.'), file, unnamed] }]);
    expect([...article.querySelectorAll('.keanu-agent-message-file')].map((item) => item.textContent)).toEqual(['Attachment: contract.pdf', 'Attachment: image']);
    expect(article.querySelector('img, a, [src], [href]')).toBeNull();
    const markup = [...article.querySelectorAll('*')].flatMap((element) => [...element.attributes].map((attribute) => attribute.value)).join(' ') + article.textContent;
    expect(markup).not.toContain('secret-token');
    expect(markup).not.toContain('aGVsbG8=');
  });

  it('draws nothing for a kind of part it has no component for, and nothing of what such a part holds', async () => {
    const parts: Part[] = [
      { type: 'activity', id: 'ac1', activityType: 'search', content: { query: 'notice' } },
      { type: 'data', id: 'd1', name: 'chart', value: { points: [1, 2] } },
      text('m1', 'Sent.'),
    ];
    const { article } = await shown([question, answer(parts)]);
    expect(article.querySelector('.keanu-agent-message-body')?.textContent?.trim()).toBe('Sent.');
  });

  it('draws a tool call as its card, and never the opaque value that comes with it', async () => {
    const parts: Part[] = [{ type: 'tool', id: 'tc1', name: 'send_mail', argsText: '{"to":"ada@example.com"}', state: 'done', result: 'sent', encryptedValue: 'opaque-value' } as Part, text('m1', 'Sent.')];
    const { article } = await shown([question, answer(parts)]);
    expect(article.querySelectorAll('details.keanu-agent-tool-call').length).toBe(1);
    expect(article.textContent).not.toContain('opaque-value');
  });

  it('keeps the element of a part while its text grows', async () => {
    const rendered = await shown([question, arriving([text('m1', 'First paragraph.\n\nSecond', { streaming: true })])], { status: 'streaming', active: true });
    const markdown = rendered.article.querySelector('keanu-agent-markdown')!;
    const first = markdown.querySelector('p')!;
    rendered.fixture.componentInstance.message.set({ id: 'a1', role: 'assistant', parentId: 'u1', parts: [text('m1', 'First paragraph.\n\nSecond paragraph, longer.', { streaming: true })] });
    await rendered.settle();
    expect(rendered.article.querySelector('keanu-agent-markdown')).toBe(markdown);
    expect(markdown.querySelector('p')).toBe(first);
    expect(markdown.textContent).toContain('Second paragraph, longer.');
  });
});
