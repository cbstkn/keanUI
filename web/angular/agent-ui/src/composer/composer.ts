import { afterRenderEffect, booleanAttribute, ChangeDetectionStrategy, Component, computed, Directive, effect, ElementRef, inject, input, output, signal, viewChild } from '@angular/core';
import { AgentCoreError, type OutgoingMessage } from '@keanui/agent-core';
import { KeanuButton, KeanuCard, KeanuDensity, type Icons } from '@keanui/ui';

import { KeanuAgentAttachments } from '../attachments/attachments';
import { KEANU_AGENT_ATTACHMENTS } from '../attachments/service';
import { agentLabel } from '../labels';
import { injectAgentThread } from '../thread/store';

/** What the application puts among the tools of the composer, beside the attach button: `<button keanuComposerTools>`. */
@Directive({ selector: '[keanuComposerTools]' })
export class KeanuComposerTools {}

let counter = 0;

/**
 * Where the person writes, under the conversation of the nearest `provideAgentThread`.
 *
 * The field is a labelled textarea of two rows that grows with its text (the stylesheet stops it at ten rem). Enter
 * sends; Shift and Enter, a composition (an input method choosing characters) and a touch screen's keyboard make a
 * new line; an empty or blank draft is never sent. The field is never disabled while an answer is on its way and
 * never loses the focus: one button is send while nothing runs and stop while a run is going, and it is the same
 * element, so the focus does not move when it changes. A message that is refused (an answer is going, a file is
 * still uploading, too long) keeps its draft and says why, tied to the field. The message goes with the files that
 * are ready, and then the files are cleared.
 *
 * Variants: `icons` (`only` by default: send, stop and attach are squares whose words are their name and tooltip),
 * `density`. Tools of the application go in with `keanuComposerTools`. `sent` says what went, `attach` that the attach
 * button was pressed (the picker of `provideAgentAttachments`, if there is one, opens too).
 */
@Component({
  selector: 'keanu-agent-composer',
  imports: [KeanuButton, KeanuCard, KeanuAgentAttachments],
  changeDetection: ChangeDetectionStrategy.OnPush,
  hostDirectives: [{ directive: KeanuDensity, inputs: ['keanuDensity: density'] }],
  host: {
    class: 'keanu-agent-composer',
    '[attr.data-icons]': 'shownIcons()',
    '[attr.data-keanu-status]': 'agent.status()',
    '[attr.aria-busy]': "running() ? 'true' : null",
  },
  template: `
    <form
      keanuCard
      surface="glass"
      padding="none"
      class="keanu-agent-composer-form"
      novalidate
      (submit)="submitted($event)"
      (dragenter)="files()?.dragOver($event)"
      (dragover)="files()?.dragOver($event)"
      (dragleave)="files()?.dragLeave($event)"
      (drop)="files()?.drop($event)"
    >
      <label class="keanu-visually-hidden" [for]="id + '-field'">{{ labelText() }}</label>
      @if (attachments) {
        <keanu-agent-attachments (removed)="focusField()" />
      }
      <textarea
        #field
        class="keanu-textarea keanu-agent-composer-field"
        rows="2"
        [id]="id + '-field'"
        [value]="draft()"
        [disabled]="disabled()"
        [attr.placeholder]="placeholderText()"
        [attr.aria-invalid]="error() ? 'true' : null"
        [attr.aria-describedby]="describedBy()"
        (input)="typed($event)"
        (keydown)="keydown($event)"
        (compositionstart)="composing = true"
        (compositionend)="composing = false"
        (paste)="files()?.paste($event)"
      ></textarea>
      <div class="keanu-agent-composer-toolbar">
        <div class="keanu-agent-composer-tools">
          @if (canAttach()) {
            <button type="button" keanuButton class="keanu-agent-composer-attach" icon="attachment" [icons]="shownIcons()" [attr.aria-disabled]="disabled() ? 'true' : null" (click)="attachPressed()">{{ attachLabel }}</button>
          }
          <ng-content select="[keanuComposerTools]" />
        </div>
        <button
          class="keanu-agent-composer-send"
          [class.keanu-button-primary]="!running()"
          keanuButton
          [attr.type]="running() ? 'button' : 'submit'"
          [icon]="running() ? 'stop' : 'arrow-forward'"
          [icons]="shownIcons()"
          [attr.aria-disabled]="sendDisabled() ? 'true' : null"
          (click)="pressed($event)"
        >{{ buttonName() }}</button>
      </div>
      @if (error(); as message) {
        <p class="keanu-agent-composer-error" role="alert" [id]="id + '-error'">{{ message }}</p>
      }
      @if (!coarse) {
        <p class="keanu-agent-composer-help" [id]="id + '-help'">{{ helpText }}</p>
      }
      <p class="keanu-agent-composer-disclosure">{{ disclosure }}</p>
    </form>
  `,
})
export class KeanuAgentComposer {
  /** The name of the field; "Message" without it. */
  readonly label = input<string | undefined>(undefined);
  readonly placeholder = input<string | undefined>(undefined);
  /** The application turns the composer off (no right to ask, say). A run never does. */
  readonly disabled = input(false, { transform: booleanAttribute });
  readonly icons = input<Icons | undefined>('only');
  /** The longest message, in characters; longer ones are refused with the reason, never cut. */
  readonly maxLength = input<number | undefined>(undefined);
  /** Draws the attach button even where no `provideAgentAttachments` is: the application handles `attach` itself. */
  readonly attachable = input(false, { transform: booleanAttribute });
  /** A message was accepted by the conversation. */
  readonly sent = output<OutgoingMessage>();
  /** The attach button was pressed. */
  readonly attach = output();

  protected readonly agent = injectAgentThread();
  protected readonly attachments = inject(KEANU_AGENT_ATTACHMENTS, { optional: true });
  protected readonly id = `keanu-agent-composer-${++counter}`;
  private readonly field = viewChild.required<ElementRef<HTMLTextAreaElement>>('field');
  protected readonly files = viewChild(KeanuAgentAttachments);

  protected readonly draft = signal('');
  protected readonly error = signal<string | null>(null);
  private readonly stopping = signal(false);
  protected composing = false;
  /** A phone's keyboard has no Shift and Enter: there, Enter is a new line and the button sends. */
  protected readonly coarse = isCoarse();

  protected readonly attachLabel = agentLabel('keanu.agentComposer.attach');
  protected readonly helpText = agentLabel('keanu.agentComposer.help');
  protected readonly disclosure = agentLabel('keanu.agentComposer.disclosure');
  protected readonly shownIcons = computed<Icons>(() => this.icons() ?? 'only');
  protected readonly labelText = computed(() => this.label() ?? agentLabel('keanu.agentComposer.label'));
  protected readonly placeholderText = computed(() => this.placeholder() ?? agentLabel('keanu.agentComposer.placeholder'));
  protected readonly canAttach = computed(() => this.attachable() || this.attachments !== null);
  /** An answer is on its way: the button is stop. */
  protected readonly running = computed(() => {
    const status = this.agent.status();
    return status === 'submitted' || status === 'streaming' || status === 'reconnecting';
  });
  /** Nothing to send yet, or the application turned the composer off: the button says so without leaving the tab order. */
  protected readonly sendDisabled = computed(() => !this.running() && (this.disabled() || this.draft().trim() === ''));
  protected readonly buttonName = computed(() =>
    agentLabel(!this.running() ? 'keanu.agentComposer.send' : this.stopping() ? 'keanu.agentComposer.stopping' : 'keanu.agentComposer.stop'),
  );
  protected readonly describedBy = computed(() => {
    const ids = [this.error() ? `${this.id}-error` : '', this.coarse ? '' : `${this.id}-help`].filter((id) => id !== '');
    return ids.length > 0 ? ids.join(' ') : null;
  });

  constructor() {
    // Stop was pressed: it reads "Stopping…" until the run is over.
    effect(() => {
      if (!this.running()) this.stopping.set(false);
    });
    // The field is as tall as its text; the stylesheet keeps it between two rows and ten rem.
    afterRenderEffect({
      write: () => {
        this.draft();
        const field = this.field().nativeElement;
        field.style.height = 'auto';
        if (field.scrollHeight > 0) field.style.height = `${field.scrollHeight}px`;
      },
    });
  }

  /** Puts the focus back in the field, as after a file was removed. */
  protected focusField(): void {
    this.field().nativeElement.focus();
  }

  protected typed(event: Event): void {
    this.draft.set((event.target as HTMLTextAreaElement).value);
    this.error.set(null);
  }

  protected keydown(event: KeyboardEvent): void {
    // Shift and Enter is a new line; so is Enter while characters are being composed, and on a touch screen.
    if (event.key !== 'Enter' || event.shiftKey || this.composing || event.isComposing || event.keyCode === 229 || isCoarse()) return;
    event.preventDefault();
    this.send(false);
  }

  protected pressed(event: Event): void {
    // One path for the button: the form is told nothing, so a click is never a second send.
    event.preventDefault();
    if (!this.running()) this.send(true);
    else if (!this.stopping()) {
      this.stopping.set(true);
      void this.agent.stop().catch(() => undefined);
    }
  }

  protected submitted(event: Event): void {
    event.preventDefault();
    this.send(true);
  }

  protected attachPressed(): void {
    if (this.disabled()) return;
    this.attach.emit();
    this.files()?.pick();
  }

  /** Sends the draft, or says why not. `button`: the person pressed send, so an empty field is answered, not ignored. */
  private send(button: boolean): void {
    if (this.disabled()) return;
    const text = this.draft().trim();
    if (text === '') {
      // Enter on an empty field is a habit, not a request; the button is.
      if (button) this.error.set(agentLabel('keanu.agentComposer.empty'));
      return;
    }
    const status = this.agent.status();
    if (this.running() || status === 'awaiting-input') return this.error.set(agentLabel('keanu.agentComposer.busy'));
    const max = this.maxLength();
    if (max !== undefined && text.length > max) return this.error.set(agentLabel('keanu.agentComposer.tooLong', { MAX: max }));
    const files = this.attachments;
    if (files && !files.ready()) {
      const failed = files.items().find((item) => item.status === 'failed');
      return this.error.set(failed ? agentLabel('keanu.agentAttachments.failed', { NAME: failed.name }) : agentLabel('keanu.agentComposer.filesWait'));
    }
    const parts = files?.parts() ?? [];
    const message: OutgoingMessage = parts.length > 0 ? { text, attachments: parts } : { text };
    const controller = this.agent.controller;
    const before = controller.getSnapshot();
    const sending = this.agent.send(message);
    if (controller.getSnapshot() === before) {
      // Nothing changed: the conversation refused it. The draft and the files stay.
      sending.catch((failure: unknown) =>
        this.error.set(failure instanceof AgentCoreError && failure.code === 'busy' ? agentLabel('keanu.agentComposer.busy') : agentLabel('keanu.agentComposer.sendFailed')),
      );
      return;
    }
    // The conversation has it: a failure of the run is the thread's to show, not the composer's.
    sending.catch(() => undefined);
    this.draft.set('');
    this.error.set(null);
    files?.clear();
    this.sent.emit(message);
  }
}

function isCoarse(): boolean {
  return typeof globalThis.matchMedia === 'function' && globalThis.matchMedia('(pointer: coarse)').matches;
}
