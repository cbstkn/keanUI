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
  selector: 'keanu-assistant',
  imports: [KeanuButton, KeanuCard, KeanuCopyFeedback, KeanuIcon, KeanuProgress, KeanuStatusChip],
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { class: 'keanu-assistant', '[attr.data-layout]': 'layout()' },
  template: `
    @if (layout() === 'floating') {
      <button keanuButton class="keanu-assistant-toggle" type="button" [icon]="open() ? 'close' : 'assistant'" icons="leading"
        [attr.aria-expanded]="open()" (click)="open.set(!open())">{{ open() ? hideLabel : openLabel }}</button>
    }
    @if (layout() !== 'floating' || open()) {
      <div #log keanuCard surface="glass" padding="none" class="keanu-assistant-log" (scroll)="following = log.scrollHeight - log.clientHeight - log.scrollTop <= 1" role="log" aria-label="Conversation" i18n-aria-label="@@keanu.assistant.conversation" [attr.aria-busy]="busy()">
        @for (item of messages(); track item.id; let turnIndex = $index) {
          <div class="keanu-assistant-turn" [attr.data-role]="item.role">
            <div class="keanu-assistant-author">
              <keanu-icon [name]="item.role === 'assistant' ? 'assistant' : 'person'" />
              {{ item.role === 'assistant' ? assistantLabel : userLabel }}
            </div>
            @if (item.tools?.length) {
              <details class="keanu-assistant-steps">
                @let progress = item.tools.some(tool => tool.status === 'failed') ? 'failed' : item.tools.some(tool => tool.status === 'running') ? 'running' : 'done';
                <summary>
                  <keanu-status-chip icons="none" [tone]="progress === 'done' ? 'positive' : progress === 'running' ? 'info' : 'critical'">
                    <span class="keanu-assistant-summary">
                      <keanu-icon [name]="progress === 'done' ? 'check-circle' : progress === 'running' ? 'time' : 'error'" [label]="statuses[progress]" />
                      {{ item.summary || stepsLabel }}
                    </span>
                  </keanu-status-chip>
                </summary>
                <ul class="keanu-assistant-tools" aria-label="Steps" i18n-aria-label="@@keanu.assistant.steps">
                  @for (tool of item.tools; track $index) {
                    <li class="keanu-assistant-tool" [attr.data-progress]="tool.status">
                      <keanu-icon [name]="tool.status === 'done' ? 'check-circle' : tool.status === 'running' ? 'time' : 'error'" />
                      <span><span class="keanu-visually-hidden">{{ statuses[tool.status] }} </span>{{ tool.label }}</span>
                      @if (tool.detail) {
                        <small>{{ tool.detail }}</small>
                      }
                    </li>
                  }
                </ul>
              </details>
            } @else if (item.summary) {
              <p class="keanu-assistant-steps">{{ item.summary }}</p>
            }
            @if (item.text && editId() !== item.id) {
              <p class="keanu-assistant-body" dir="auto">{{ item.text }}</p>
            }
            @if (item.role === 'user' && action.observed) {
              <div class="keanu-assistant-editor" [hidden]="editId() !== item.id">
                @if (editId() === item.id) {
                  <textarea #editor class="keanu-assistant-field keanu-textarea" rows="2" aria-label="Edit message" i18n-aria-label="@@keanu.assistant.editor"
                    [value]="editedText()" (input)="editedText.set(editor.value)" (keydown)="cancelEdit($event)"></textarea>
                  <button keanuButton type="button" data-action="cancel" (click)="finish(false)" i18n="@@keanu.assistant.cancel">Cancel</button>
                  <button keanuButton type="button" class="keanu-button-primary" data-action="save" (click)="finish(true)"
                    [disabled]="busy() || !editedText().trim()" i18n="@@keanu.assistant.save">Save</button>
                }
              </div>
            }
            @if (item.sources?.length) {
              <div class="keanu-assistant-sources" role="group" aria-label="Sources" i18n-aria-label="@@keanu.assistant.sources">
                @for (reference of item.sources; track reference.id) {
                  @let shown = detail()?.message === item.id && detail()?.source === reference.id;
                  @let excerpt = help + '-source-' + turnIndex + '-' + $index;
                  <button keanuButton class="keanu-assistant-source keanu-button-plain keanu-chip" type="button" [disabled]="!reference.detail && !source.observed"
                    [attr.aria-expanded]="reference.detail ? shown : null" [attr.aria-controls]="reference.detail ? excerpt : null"
                    (click)="inspect(item.id, reference, shown)">
                    <span data-reference>{{ $index + 1 }}</span> {{ reference.label }}
                    @if (reference.detail) {
                      <keanu-icon [name]="shown ? 'chevron-up' : 'chevron-down'" />
                    }
                  </button>
                  @if (reference.detail) {
                    <div keanuCard [id]="excerpt" class="keanu-assistant-source-detail" role="note" [attr.aria-label]="reference.label" [hidden]="!shown" dir="auto">
                      {{ reference.detail }}
                    </div>
                  }
                }
              </div>
            }
            @if (item.approval; as approval) {
              <div keanuCard surface="raised" class="keanu-assistant-approval" role="group" [attr.aria-label]="approval.label">
                <keanu-icon name="lock" />
                <strong>{{ approval.label }}</strong>
                @if (approval.detail) {
                  <p>{{ approval.detail }}</p>
                }
                <div class="keanu-assistant-actions">
                  <button keanuButton type="button" class="keanu-button-plain" [disabled]="!decision.observed" (click)="decision.emit({ id: approval.id, approved: false })" i18n="@@keanu.assistant.reject">Reject</button>
                  <button keanuButton type="button" class="keanu-button-primary" icon="check-circle" icons="leading" [disabled]="!decision.observed" (click)="decision.emit({ id: approval.id, approved: true })" i18n="@@keanu.assistant.approve">Approve</button>
                </div>
              </div>
            }
            @if (item.text || action.observed) {
              <div class="keanu-assistant-commands" role="group" aria-label="Message actions" i18n-aria-label="@@keanu.assistant.commands">
                @if (item.text) {
                  <keanu-copy-feedback [compact]="true" [value]="item.text" label="Copy" i18n-label="@@keanu.assistant.copy"
                    copiedMessage="Message copied" i18n-copiedMessage="@@keanu.assistant.copied"
                    manualMessage="Select and copy the message" i18n-manualMessage="@@keanu.assistant.copyManual" />
                }
                @if (action.observed) {
                  @if (item.role === 'user') {
                    <button keanuButton type="button" data-action="edit" icon="edit" icons="only" class="keanu-icon-button" [disabled]="busy()"
                      (click)="startEdit(item, $event)" i18n="@@keanu.assistant.edit">Edit</button>
                  }
                  @for (command of commands(item); track command.name) {
                    <button keanuButton type="button" [icon]="command.icon" icons="only" class="keanu-icon-button" [attr.data-action]="command.name"
                      [attr.aria-pressed]="command.pressed" [disabled]="busy()" (click)="action.emit(command.action)">{{ names[command.name] }}</button>
                  }
                  @if (item.branch && item.branch.total > 1) {
                    <span class="keanu-assistant-branch">
                      <button keanuButton type="button" data-action="previous" icon="chevron-left" icons="only" class="keanu-icon-button" [disabled]="busy() || item.branch.position <= 1"
                        (click)="action.emit({ id: item.id, type: 'previous' })" i18n="@@keanu.assistant.previous">Previous branch</button>
                      <span>{{ item.branch.position }} / {{ item.branch.total }}</span>
                      <button keanuButton type="button" data-action="next" icon="chevron-right" icons="only" class="keanu-icon-button" [disabled]="busy() || item.branch.position >= item.branch.total"
                        (click)="action.emit({ id: item.id, type: 'next' })" i18n="@@keanu.assistant.next">Next branch</button>
                    </span>
                  }
                }
              </div>
            }
          </div>
        }
      </div>
      <div class="keanu-assistant-activity" role="status">
        @if (busy()) {
          <keanu-progress [label]="statusText() || busyLabel" />
        } @else {
          {{ statusText() }}
        }
      </div>
      @if (suggestions().length) {
        <div class="keanu-assistant-suggestions" role="group" aria-label="Suggestions" i18n-aria-label="@@keanu.assistant.suggestions">
          @for (prompt of suggestions(); track $index) {
            <button keanuButton type="button" class="keanu-button-plain keanu-chip" [disabled]="busy() || sendDisabled() || !send.observed || !prompt.trim()" (click)="suggest(prompt, field)">{{ prompt }}<keanu-icon name="arrow-forward" /></button>
          }
        </div>
      }
      <ng-content />
      <div keanuCard surface="glass" padding="none" class="keanu-assistant-composer">
        <textarea
          #field
          class="keanu-assistant-field keanu-textarea"
          rows="1"
          aria-label="Message"
          i18n-aria-label="@@keanu.assistant.message"
          [attr.aria-describedby]="shortcut() ? help : null"
          placeholder="Ask a question…"
          i18n-placeholder="@@keanu.assistant.placeholder"
          [value]="draft()"
          (input)="draft.set(field.value)"
          (keydown)="keydown($event, field)"
        ></textarea>
        <button
          keanuButton
          class="keanu-button-primary"
          type="button"
          [icon]="busy() ? 'stop' : 'arrow-forward'"
          icons="only"
          [disabled]="busy() ? !stop.observed : !send.observed || sendDisabled() || (!draft().trim() && !hasAttachments())"
          (click)="busy() ? stop.emit() : submit(field)"
        >{{ busy() ? stopLabel : sendLabel }}</button>
      </div>
      @if (shortcut()) {
        <p [id]="help" class="keanu-assistant-help" i18n="@@keanu.assistant.help">Enter to send · Shift + Enter for a new line</p>
      }
    }
  `,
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
