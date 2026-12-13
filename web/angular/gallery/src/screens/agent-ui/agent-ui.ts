import { ChangeDetectionStrategy, Component, inject, input } from '@angular/core';
import { createThread, emptyThread, fakeTransport, foldRecording, manualClock, type SequencedEvent, type Thread } from '@keanui/agent-core';
import { renderPolicy } from '@keanui/agent-markdown';
import { ATTACK_CORPUS } from '@keanui/agent-markdown/corpus';
import { KeanuAgentComposer, KeanuAgentMarkdown, KeanuAgentMessages, KeanuAgentThread, KEANU_AGENT_FRAME, provideAgentThread, provideAgentUi } from '@keanui/agent-ui';
import { KeanuPageHeader } from '@keanui/ui';

import { LOOK, lookName, screenHref } from '../../look';
import { RECORDINGS } from './recordings';

/** The recording the screen shows when the address names none: a whole answer with its sources. */
const DEFAULT_RECORDING = 'citations-codepoints';
/** The time of the recordings: their approvals are open until noon of that day, so the page reads them before it. */
const RECORDED_AT = Date.parse('2026-12-09T11:55:00Z');

/** The frames of a recording. */
function frames(name: string): SequencedEvent[] {
  return (RECORDINGS[name] ?? '')
    .split('\n')
    .filter((line) => line !== '')
    .map((line) => JSON.parse(line) as SequencedEvent);
}

/**
 * The thread a recording leaves after `at`: `end` (or nothing) plays it whole; `ask` its first run, which stops to
 * ask for a decision; a number the frames before it, mid-stream, as the real controller would hold it.
 */
export function recordedThread(name: string, at: string | null): Thread {
  const all = frames(name);
  let played = all;
  if (at === 'ask') {
    const next = all.findIndex((frame, index) => index > 0 && (frame.event as { type?: string }).type === 'RUN_STARTED');
    played = next === -1 ? all : all.slice(0, next);
  } else if (at !== null && at !== 'end' && /^\d+$/.test(at)) {
    played = all.slice(0, Number(at));
  }
  return foldRecording(emptyThread('t1'), played);
}

/** One recording, held still: the real controller over a transport that plays nothing, on the recordings' clock. */
@Component({
  selector: 'gallery-agent-recording',
  imports: [KeanuAgentThread, KeanuAgentMessages, KeanuAgentComposer],
  changeDetection: ChangeDetectionStrategy.OnPush,
  providers: [
    { provide: KEANU_AGENT_FRAME, useValue: (callback: () => void) => callback() },
    ...provideAgentThread(() => {
      const search = new URLSearchParams(location.search);
      const name = search.get('recording') ?? DEFAULT_RECORDING;
      const clock = manualClock(RECORDED_AT);
      const controller = createThread({ threadId: 't1', transport: fakeTransport([], { clock }), clock, initial: recordedThread(name, search.get('at')) });
      return { controller, clock };
    }),
  ],
  template: `
    <keanu-agent-thread [layout]="layout" data-gallery="agent-thread">
      <keanu-agent-messages />
      <keanu-agent-composer data-first-view="action" />
    </keanu-agent-thread>
  `,
})
export class GalleryAgentRecording {
  /** The page scrolls, so the thread flows with it and its composer sticks to the bottom of the screen. */
  protected readonly layout = 'flow' as const;
}

/** Markdown drawn under a policy of its own: the attacks written in TeX are parsed with math on. */
@Component({
  selector: 'gallery-agent-markdown',
  imports: [KeanuAgentMarkdown],
  changeDetection: ChangeDetectionStrategy.OnPush,
  providers: [provideAgentUi({ policy: renderPolicy({ math: true }) })],
  template: `<keanu-agent-markdown [text]="text()" [streaming]="streaming()" />`,
})
export class GalleryMathMarkdown {
  readonly text = input.required<string>();
  readonly streaming = input(false);
}

/**
 * The agent interface of `@keanui/agent-ui`: every recording of the agent stream contract drawn as the real controller
 * leaves it (`?recording=<name>`, and `&at=ask` or `&at=<frames>` for a run that stops to ask or one mid-stream),
 * under the guards of every screen. `?corpus=attacks` draws every attack of the markdown corpus for the browser run
 * of the security corpus (test/agent.e2e.test.mjs); `&streaming=on` as they arrive.
 */
@Component({
  selector: 'gallery-agent-ui',
  imports: [KeanuPageHeader, KeanuAgentMarkdown, GalleryAgentRecording, GalleryMathMarkdown],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    @if (corpus) {
      <keanu-page-header
        title="Markdown attacks"
        i18n-title="@@gallery.agent.corpusHeading"
        [context]="lookName"
        description="Every attack of the corpus, drawn by the markdown of the agent interface."
        i18n-description="@@gallery.agent.corpusDescription"
      />
      <ol class="gallery-agent-corpus" data-gallery="agent-corpus">
        @for (attack of attacks; track attack.name) {
          <li [attr.data-attack]="attack.name">
            @if (attack.math) {
              <gallery-agent-markdown [text]="attack.markdown" [streaming]="streaming" />
            } @else {
              <keanu-agent-markdown [text]="attack.markdown" [streaming]="streaming" />
            }
          </li>
        }
      </ol>
    } @else {
      <keanu-page-header
        data-first-view="status"
        title="Agent interface"
        i18n-title="@@gallery.agent.heading"
        [context]="lookName"
        description="A recorded conversation, drawn as the interface shows it: answers, sources, tools and decisions."
        i18n-description="@@gallery.agent.description"
      />
      <details class="gallery-section gallery-disclosure" data-gallery="agent-recordings">
        <summary i18n="@@gallery.agent.recordings">Other recordings</summary>
        <ul class="gallery-choices">
          @for (name of names; track name) {
            <li>
              <a [href]="href(name)" [attr.aria-current]="name === recording ? 'page' : null">{{ name }}</a>
            </li>
          }
        </ul>
      </details>
      <section class="gallery-section" aria-labelledby="agent-recording-heading">
        <h2 id="agent-recording-heading" class="gallery-agent-recording-heading">
          <span i18n="@@gallery.agent.recording">Recording</span>: <code>{{ recording }}</code>
        </h2>
        <gallery-agent-recording />
      </section>
    }
  `,
  styles: `
    .gallery-agent-corpus {
      display: grid;
      gap: var(--keanu-space-4);
      padding: 0;
      list-style: none;
    }
    .gallery-agent-recording-heading {
      overflow-wrap: anywhere;
    }
    .gallery-agent-corpus > li {
      min-width: 0;
      overflow-wrap: anywhere;
    }
  `,
})
export class AgentUiScreen {
  private readonly look = inject(LOOK);
  private readonly search = new URLSearchParams(location.search);
  protected readonly lookName = lookName(this.look);
  protected readonly corpus = this.search.get('corpus') === 'attacks';
  protected readonly streaming = this.search.get('streaming') === 'on';
  protected readonly attacks = ATTACK_CORPUS;
  protected readonly names = Object.keys(RECORDINGS);
  protected readonly recording = this.search.get('recording') ?? DEFAULT_RECORDING;

  protected href(name: string): string {
    return screenHref('agent-ui', this.look, { recording: name });
  }
}
