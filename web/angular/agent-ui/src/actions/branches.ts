import { afterNextRender, ChangeDetectionStrategy, Component, computed, ElementRef, inject, Injector, input, signal } from '@angular/core';
import type { Message } from '@keanui/agent-core';
import type { BranchAction } from '@keanui/agent-core/view';
import { KeanuButton } from '@keanui/ui';

import { injectAgentThread } from '../thread/store';

/** Additional actions use the same labels and layout as the controlled assistant. */
@Component({
  selector: 'keanu-agent-branches',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [KeanuButton],
  template: `
    @if (draft() !== null) {
      <div class="keanu-assistant-editor">
        <textarea #editor class="keanu-assistant-field keanu-textarea" rows="2" aria-label="Edit message" i18n-aria-label="@@keanu.assistant.editor"
          [value]="draft()" (input)="draft.set(editor.value)" (keydown.escape)="cancel()"></textarea>
        <button keanuButton type="button" data-action="cancel" (click)="cancel()" i18n="@@keanu.assistant.cancel">Cancel</button>
        <button keanuButton type="button" class="keanu-button-primary" data-action="save" [disabled]="busy() || !draft()?.trim()"
          (click)="act({ id: message().id, type: 'edit', text: editor.value })" i18n="@@keanu.assistant.save">Save</button>
      </div>
    } @else {
      <div class="keanu-assistant-commands" role="group" aria-label="Message actions" i18n-aria-label="@@keanu.assistant.commands">
        @if (message().role === 'user' && !message().untrusted) {
          <button keanuButton type="button" data-action="edit" icon="edit" icons="only" class="keanu-icon-button" [disabled]="busy()"
            (click)="edit()" i18n="@@keanu.assistant.edit">Edit</button>
        }
        @if (canRetry()) {
          <button keanuButton type="button" data-action="retry" icon="refresh" icons="only" class="keanu-icon-button" [disabled]="busy()"
            (click)="act({ id: message().id, type: 'retry' })" i18n="@@keanu.assistant.retry">Retry</button>
        }
        <button keanuButton type="button" data-action="fork" icon="fork" icons="only" class="keanu-icon-button" [disabled]="busy()"
          (click)="act({ id: message().id, type: 'fork' })" i18n="@@keanu.assistant.fork">Fork</button>
        @if (message().role === 'assistant') {
          <button keanuButton type="button" data-action="up" icon="thumb-up" icons="only" class="keanu-icon-button" [disabled]="busy()"
            [attr.aria-pressed]="vote() === 'up'" (click)="rate('up')" i18n="@@keanu.assistant.up">Helpful</button>
          <button keanuButton type="button" data-action="down" icon="thumb-down" icons="only" class="keanu-icon-button" [disabled]="busy()"
            [attr.aria-pressed]="vote() === 'down'" (click)="rate('down')" i18n="@@keanu.assistant.down">Not helpful</button>
        }
        @if (position(); as branch) {
          <span class="keanu-assistant-branch">
            <button keanuButton type="button" data-action="previous" icon="chevron-left" icons="only" class="keanu-icon-button" [disabled]="busy() || branch.position <= 1"
              (click)="act({ id: message().id, type: 'previous' })" i18n="@@keanu.assistant.previous">Previous branch</button>
            <span>{{ branch.position }} / {{ branch.total }}</span>
            <button keanuButton type="button" data-action="next" icon="chevron-right" icons="only" class="keanu-icon-button" [disabled]="busy() || branch.position >= branch.total"
              (click)="act({ id: message().id, type: 'next' })" i18n="@@keanu.assistant.next">Next branch</button>
          </span>
        }
      </div>
    }
  `,
})
export class KeanuAgentBranches {
  readonly message = input.required<Message>();
  private readonly agent = injectAgentThread();
  private readonly host = inject<ElementRef<HTMLElement>>(ElementRef).nativeElement;
  private readonly injector = inject(Injector);
  protected readonly draft = signal<string | null>(null);
  protected readonly position = computed(() => this.agent.branches?.position(this.message().id));
  protected readonly busy = computed(() => this.agent.branches?.blocked() ?? true);
  protected readonly vote = computed(() => this.agent.branches?.feedback(this.message().id));
  protected rate(value: 'up' | 'down'): void {
    this.agent.branches?.vote(this.message().id, this.vote() === value ? null : value);
  }
  protected readonly canRetry = computed(() => {
    if (this.message().role !== 'assistant' || this.message().end === 'error') return false;
    const path = this.agent.path();
    const question = path.slice(0, path.indexOf(this.message())).findLast((turn) => turn.role === 'user');
    return question !== undefined && !question.untrusted;
  });

  protected edit(): void {
    this.draft.set(this.message().parts.flatMap((part) => part.type === 'text' ? [part.text] : []).join(''));
    afterNextRender(() => this.host.querySelector('textarea')?.focus(), { injector: this.injector });
  }

  protected cancel(): void {
    this.draft.set(null);
    afterNextRender(() => this.host.querySelector<HTMLButtonElement>('[data-action="edit"]')?.focus(), { injector: this.injector });
  }

  protected act(action: BranchAction): void {
    if (!this.agent.branches?.act(action)) return;
    this.draft.set(null);
    // Switching may remove this message. The composer remains in the same conversation.
    this.host.closest('keanu-agent-thread')?.querySelector<HTMLTextAreaElement>('.keanu-agent-composer-field')?.focus();
  }
}
