import { ChangeDetectionStrategy, Component, signal, ViewEncapsulation } from '@angular/core';
import { fakeTransport } from '@keanui/agent-core';
import { KeanuAgentMarkdown, KeanuAgentReasoning, KeanuAgentSuggestions, provideAgentThread } from '@keanui/agent-ui';

import { HomeUiScreen } from '../screens/home-ui/home-ui';

/** Specialized examples from the Angular agent and home packages, outside the shared UI manifest. */
@Component({
  selector: 'gallery-root',
  imports: [HomeUiScreen, KeanuAgentMarkdown, KeanuAgentReasoning, KeanuAgentSuggestions],
  providers: [...provideAgentThread(() => ({ threadId: 'schedule', transport: fakeTransport([]) }))],
  changeDetection: ChangeDetectionStrategy.OnPush,
  encapsulation: ViewEncapsulation.None,
  styleUrl: './examples.scss',
  template: `
    <main class="gallery-example">
      <section class="gallery-example-content">
        @switch (pattern) {
          @case ('suggestions') {
            <div kAgentSuggestions [items]="questions" (chosen)="selection.set($event)"></div>
            @if (selection(); as question) {
              <output>{{ question }} · {{ answer }}</output>
            }
          }
          @case ('reasoning') {
            <div kAgentReasoning [part]="part"></div>
            <p>{{ answer }}</p>
          }
          @case ('link-dialog') {
            <div kAgentMarkdown [text]="markdown"></div>
          }
          @default {
            <gallery-home-ui />
          }
        }
      </section>
    </main>
  `,
})
export class CataloguePatterns {
  protected readonly pattern = new URLSearchParams(location.search).get('pattern');
  protected readonly selection = signal('');
  protected readonly answer = $localize`:@@gallery.assistant.answer:North is due on Friday. The review is still open.`;
  protected readonly questions = [
    $localize`:@@gallery.assistant.request:Which project is due next?`,
    $localize`:@@gallery.assistant.review:Which review is still open?`,
  ];
  protected readonly part = {
    type: 'reasoning' as const, id: 'check', streaming: false, startedAt: 0, endedAt: 2000,
    text: $localize`:@@gallery.assistant.tool:Checked the project schedule`,
  };
  protected readonly markdown = '[' + $localize`:@@gallery.assistant.source:Project schedule` + '](https://example.org/schedule)';
}
