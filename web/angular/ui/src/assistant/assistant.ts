import { BreakpointObserver } from '@angular/cdk/layout';
import { afterRenderEffect, ChangeDetectionStrategy, Component, computed, effect, type ElementRef, EventEmitter, inject, input, Output, signal, viewChild } from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { assistantCommands, assistantSendKey, type AssistantAction, type AssistantDecision, type AssistantLayout, type AssistantMessage, type AssistantSource } from '@keanui/ui-core';

import { KeanuButton } from '../button/button';
import { KeanuCard } from '../card/card';
import { KeanuCopyFeedback } from '../feedback/copy-feedback';
import { KeanuIcon } from '../icon/icon';
import { KeanuProgress } from '../states/progress';
import { KeanuStatusChip } from '../status/status-chip';

let nextId = 0;

/** Present the host's messages without opening a connection or interpreting their contents as markup. */
@Component({
  selector: 'keanu-assistant, div[kAssistant]',
  imports: [KeanuButton, KeanuCard, KeanuCopyFeedback, KeanuIcon, KeanuProgress, KeanuStatusChip],
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { class: 'keanu-assistant', '[attr.data-layout]': 'layout()' },
  templateUrl: './assistant.html',
})
export class KeanuAssistant {
  readonly messages = input.required<readonly AssistantMessage[]>();
  /** Starters for an empty thread, or follow-ups supplied with the latest answer. */
  readonly suggestions = input<readonly string[]>([]);
  readonly layout = input<AssistantLayout>('chat');
  /** Streaming updates stay in the log while the reader writes the next draft. */
  readonly busy = input(false);
  /** Block sends independently of streaming and keep the draft editable. */
  readonly sendDisabled = input(false);
  /** A ready attachment allows a file-only turn. */
  readonly hasAttachments = input(false);
  readonly statusText = input<string>();
  // EventEmitter exposes whether the application handles an action, so an absent handler disables its button.
  @Output() readonly action = new EventEmitter<AssistantAction>();
  @Output() readonly send = new EventEmitter<string>();
  @Output() readonly stop = new EventEmitter<void>();
  @Output() readonly source = new EventEmitter<AssistantSource>();
  @Output() readonly decision = new EventEmitter<AssistantDecision>();

  private readonly coarse = toSignal(inject(BreakpointObserver).observe('(pointer: coarse)'));
  protected readonly shortcut = computed(() => !this.busy() && !this.sendDisabled() && !this.coarse()?.matches);

  protected readonly open = signal(false);
  protected readonly editId = signal<string | null>(null);
  protected readonly editedText = signal('');
  protected readonly detail = signal<{ message: string; source: string } | null>(null);
  protected readonly commands = assistantCommands;
  protected readonly openLabel = $localize`:@@keanu.assistant.open:Open assistant`;
  protected readonly hideLabel = $localize`:@@keanu.assistant.hide:Minimize assistant`;
  protected readonly stepsLabel = $localize`:@@keanu.assistant.steps:Steps`;
  protected readonly names = {
    retry: $localize`:@@keanu.assistant.retry:Retry`,
    fork: $localize`:@@keanu.assistant.fork:Fork`,
    up: $localize`:@@keanu.assistant.up:Helpful`,
    down: $localize`:@@keanu.assistant.down:Not helpful`,
  };

  private readonly log = viewChild<ElementRef<HTMLDivElement>>('log');
  private readonly editor = viewChild<ElementRef<HTMLTextAreaElement>>('editor');
  private editTrigger?: HTMLButtonElement;
  protected following = true;
  protected readonly draft = signal('');
  protected readonly help = `keanu-assistant-help-${++nextId}`;
  protected readonly assistantLabel = $localize`:@@keanu.assistant.assistant:Assistant`;
  protected readonly userLabel = $localize`:@@keanu.assistant.user:You`;
  protected readonly sendLabel = $localize`:@@keanu.assistant.send:Send`;
  protected readonly stopLabel = $localize`:@@keanu.assistant.stop:Stop`;
  protected readonly busyLabel = $localize`:@@keanu.assistant.busy:Writing a reply…`;
  protected readonly statuses = {
    done: $localize`:@@keanu.assistant.done:Completed`,
    running: $localize`:@@keanu.assistant.running:In progress`,
    failed: $localize`:@@keanu.assistant.failed:Failed`,
  };

  constructor() {
    effect(() => this.editor()?.nativeElement.focus());
    afterRenderEffect(() => {
      this.messages();
      const log = this.log()?.nativeElement;
      if (log && this.following) log.scrollTop = log.scrollHeight;
    });
  }

  protected startEdit(item: AssistantMessage, event: MouseEvent): void {
    this.editTrigger = event.currentTarget as HTMLButtonElement;
    if (this.editId() === item.id) {
      this.editor()?.nativeElement.focus();
      return;
    }
    this.editedText.set(item.text);
    this.editId.set(item.id);
  }

  protected cancelEdit(event: KeyboardEvent): void {
    if (event.key !== 'Escape' || event.isComposing) return;
    event.stopPropagation();
    this.finish(false);
  }

  protected finish(save: boolean): void {
    const id = this.editId();
    const text = this.editedText().trim();
    if (id === null || (save && (!text || this.busy()))) return;
    this.editTrigger?.focus();
    this.editId.set(null);
    if (save) this.action.emit({ id, type: 'edit', text });
  }

  protected inspect(message: string, source: AssistantSource, shown: boolean): void {
    if (source.detail) this.detail.set(shown ? null : { message, source: source.id });
    this.source.emit(source);
  }

  protected suggest(prompt: string, field: HTMLTextAreaElement): void {
    this.following = true;
    this.send.emit(prompt.trim());
    field.focus();
  }

  protected keydown(event: KeyboardEvent, field: HTMLTextAreaElement): void {
    if (this.busy() || this.sendDisabled() || !this.send.observed || !assistantSendKey(event, this.coarse()?.matches ?? false)) return;
    event.preventDefault();
    this.submit(field);
  }

  protected submit(field: HTMLTextAreaElement): void {
    const text = this.draft().trim();
    if (this.busy() || this.sendDisabled() || (!text && !this.hasAttachments())) return;
    this.following = true;
    this.send.emit(text);
    this.draft.set('');
    field.focus();
  }
}
