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
  templateUrl: './branches.html',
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
    this.host.closest('.keanu-agent-thread')?.querySelector<HTMLTextAreaElement>('.keanu-agent-composer-field')?.focus();
  }
}
