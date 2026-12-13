import { ChangeDetectionStrategy, Component, computed, effect, inject, InjectionToken, input, LOCALE_ID, output, type Provider, signal, untracked } from '@angular/core';
import type { Interrupt, JsonObject } from '@keanui/agent-core';
import { approvalView, flatFields, formAnswer, readJson, toResumeEntry, type ConfirmationRequest, type Decision, type FormField } from '@keanui/agent-core/view';
import { KeanuButton, KeanuCard, KeanuDensity, KeanuFieldError, KeanuIcon } from '@keanui/ui';

import { agentLabel, type AgentLabelId } from '../labels';
import { KEANU_AGENT_DECISIONS } from '../thread/decisions';
import { injectAgentUi } from '../thread/options';
import { injectAgentThread } from '../thread/store';
import { injectToolLabels } from '../tool-call/registry';

/** What the application hears of a decision: which request, what was decided, which confirmation; never the content. */
export interface ApprovalDecided {
  readonly interruptId: string;
  readonly kind: Decision['kind'];
  readonly confirmationId?: string;
}

const KEANU_AGENT_STEP_UP = new InjectionToken<(request: ConfirmationRequest) => Promise<boolean>>('KEANU_AGENT_STEP_UP');

/**
 * How a stronger sign-in is asked for before an approval at the `step-up` level: the handler resolves `true` once
 * the person has passed it. Without one, such a request cannot be approved here, and its card says so.
 */
export function provideAgentStepUp(handler: () => (request: ConfirmationRequest) => Promise<boolean>): Provider {
  return { provide: KEANU_AGENT_STEP_UP, useFactory: handler };
}

const EFFECTS: Readonly<Record<ConfirmationRequest['effect'], AgentLabelId>> = {
  read: 'keanu.agentApproval.effectRead',
  write: 'keanu.agentApproval.effectWrite',
  external: 'keanu.agentApproval.effectExternal',
};
const DECIDED: Readonly<Record<Decision['kind'], AgentLabelId>> = {
  approve: 'keanu.agentApproval.decidedApproved',
  propose: 'keanu.agentApproval.decidedProposed',
  reject: 'keanu.agentApproval.decidedRejected',
  answer: 'keanu.agentApproval.decidedAnswered',
  abandon: 'keanu.agentApproval.decidedAbandoned',
};

let cards = 0;

/**
 * A request of the run for the person's decision, drawn from an open interrupt and from nothing the model wrote:
 * `keanu-agent-thread` draws one for each open interrupt. It shows the interrupt's words as text; the confirmation
 * request of the guard where it validates (the action, its effect, the check it needs, the rows of its summary, a
 * warning when outside content was in play, with its sources; the policy version and a short hash); and the exact
 * arguments of the call, from the call itself, as JSON text.
 *
 * The person approves, rejects, changes the arguments (a JSON editor that refuses what is not JSON; the server checks
 * them again), answers a question (a form drawn from a flat schema, else JSON), or continues without it. Nothing is
 * decided by a key outside the card, nothing takes the focus when it arrives, and approve is never focused first. It
 * expires by the thread's clock: approve and change go, it says nothing was done, only "Continue without it" remains,
 * and nothing is sent by a timer; the end is said once in the status region. A stronger sign-in is asked for through
 * `provideAgentStepUp`; a request that needs a second person says so. The server is authoritative: the card says so.
 *
 * `decided` tells the application what was decided, by id. Variant: `density`.
 */
@Component({
  selector: 'keanu-agent-approval',
  imports: [KeanuButton, KeanuFieldError, KeanuIcon],
  changeDetection: ChangeDetectionStrategy.OnPush,
  hostDirectives: [KeanuCard, { directive: KeanuDensity, inputs: ['keanuDensity: density'] }],
  host: {
    class: 'keanu-agent-approval',
    role: 'group',
    '[attr.aria-labelledby]': 'id + "-title"',
    '[attr.data-keanu-state]': 'state()',
    '[attr.data-keanu-level]': 'level()',
    '[attr.data-keanu-effect]': 'view().confirmation?.effect ?? null',
    '[attr.data-keanu-tainted]': 'view().confirmation?.tainted ? "true" : null',
  },
  template: `
    <span class="keanu-agent-approval-title" role="heading" [attr.aria-level]="headingLevel" [id]="id + '-title'">
      <keanu-icon [name]="view().kind === 'approval' ? 'warning' : 'help'" />{{ view().kind === 'approval' ? title : titleQuestion }}
    </span>
    @if (interrupt().message; as words) {
      <p class="keanu-agent-approval-message">{{ words }}</p>
    }
    @if (view().kind === 'approval') {
      <dl class="keanu-agent-approval-summary">
        <dt class="keanu-agent-approval-term">{{ termTool }}</dt>
        <dd class="keanu-agent-approval-value">{{ toolName() }}</dd>
        @if (view().confirmation; as request) {
          <dt class="keanu-agent-approval-term">{{ termEffect }}</dt>
          <dd class="keanu-agent-approval-value">{{ effectWords(request.effect) }}</dd>
          <dt class="keanu-agent-approval-term">{{ termLevel }}</dt>
          <dd class="keanu-agent-approval-value">{{ levelWords() }}</dd>
          @for (row of request.summary; track $index) {
            <dt class="keanu-agent-approval-term">{{ row.label }}</dt>
            <dd class="keanu-agent-approval-value">{{ row.value }}</dd>
          }
          <dt class="keanu-agent-approval-term">{{ termPolicy }}</dt>
          <dd class="keanu-agent-approval-value">{{ request.policyVersion }}</dd>
        }
      </dl>
      @if (view().confirmation?.tainted) {
        <p class="keanu-agent-approval-tainted">{{ tainted }}</p>
        @if (view().confirmation!.sources.length > 0) {
          <p class="keanu-agent-approval-help">{{ taintedSources }}</p>
          <ul class="keanu-agent-approval-sources">
            @for (source of view().confirmation!.sources; track $index) {
              <li>{{ source.kind }}: {{ source.ref }}</li>
            }
          </ul>
        }
      }
      @if (view().tool) {
        <p [id]="id + '-arguments'">{{ argumentsHeading }}</p>
        <p class="keanu-agent-approval-help">{{ argumentsHelp }}</p>
        <pre class="keanu-agent-approval-arguments" tabindex="0" [attr.aria-labelledby]="id + '-arguments'">{{ view().argumentsText }}</pre>
      }
      @if (view().confirmation; as request) {
        <p class="keanu-agent-approval-reference">{{ reference(request.argumentsHash) }}</p>
      }
      @if (view().needsSecondPerson) {
        <p class="keanu-agent-approval-help">{{ dualHelp }}</p>
      }
      @if (view().needsStepUp && !stepUp) {
        <p class="keanu-agent-approval-help" [id]="id + '-step-up'">{{ stepUpMissing }}</p>
      }
      @if (stepUpFailed()) {
        <p class="keanu-agent-approval-help">{{ stepUpFailedWords }}</p>
      }
    }
    <p class="keanu-agent-approval-help">{{ serverChecks }}</p>
    @if (view().expiresAt !== undefined) {
      <p class="keanu-agent-approval-expiry" role="timer" aria-live="off">{{ view().expired ? expired : until() }}</p>
    }
    @switch (state()) {
      @case ('open') {
        @if (editing()) {
          <form class="keanu-agent-approval-form" (submit)="$event.preventDefault()">
            <div class="keanu-field">
              <label class="keanu-field-label" [for]="id + '-edit'">{{ editLabel }}</label>
              <textarea
                class="keanu-textarea"
                rows="6"
                spellcheck="false"
                [id]="id + '-edit'"
                [value]="draft()"
                [attr.aria-invalid]="editInvalid() ? 'true' : null"
                [attr.aria-describedby]="id + '-edit-help ' + id + '-edit-error'"
                (input)="draft.set($any($event.target).value); editInvalid.set(false)"
              ></textarea>
              <p class="keanu-field-hint" [id]="id + '-edit-help'">{{ editHelp }}</p>
              <p keanuFieldError [id]="id + '-edit-error'">{{ editInvalid() ? editInvalidWords : '' }}</p>
            </div>
            <div class="keanu-agent-approval-actions">
              <button type="button" keanuButton class="keanu-button-primary" [disabled]="busy()" (click)="sendEdited()">{{ editSend }}</button>
              <button type="button" keanuButton (click)="editing.set(false)">{{ editCancel }}</button>
            </div>
          </form>
        } @else {
          @if (view().kind === 'question') {
            <form class="keanu-agent-approval-form" (submit)="$event.preventDefault()">
              @if (fields(); as list) {
                <fieldset class="keanu-agent-approval-form">
                  <legend>{{ formAnswerWords }}</legend>
                  @for (field of list; track field.name) {
                    @if (field.kind === 'boolean') {
                      <label class="keanu-field">
                        <input type="checkbox" [name]="field.name" [checked]="values()[field.name] === true" (change)="set(field.name, $any($event.target).checked)" />
                        {{ field.label }}
                      </label>
                    } @else {
                      <div class="keanu-field">
                        <label class="keanu-field-label" [for]="id + '-' + field.name">{{ field.label }}</label>
                        @if (field.kind === 'enum') {
                          <select
                            class="keanu-select"
                            [id]="id + '-' + field.name"
                            [name]="field.name"
                            [required]="field.required"
                            [attr.aria-invalid]="invalid().includes(field.name) ? 'true' : null"
                            (change)="set(field.name, $any($event.target).value)"
                          >
                            <option value=""></option>
                            @for (option of field.options; track $index) {
                              <option [value]="'' + option">{{ option }}</option>
                            }
                          </select>
                        } @else {
                          <input
                            class="keanu-input"
                            [type]="field.kind === 'string' ? 'text' : 'number'"
                            [attr.inputmode]="field.kind === 'integer' ? 'numeric' : field.kind === 'number' ? 'decimal' : null"
                            [id]="id + '-' + field.name"
                            [name]="field.name"
                            [required]="field.required"
                            [attr.aria-invalid]="invalid().includes(field.name) ? 'true' : null"
                            (input)="set(field.name, $any($event.target).value)"
                          />
                        }
                      </div>
                    }
                  }
                </fieldset>
              } @else {
                <div class="keanu-field">
                  <label class="keanu-field-label" [for]="id + '-json'">{{ jsonAnswer() ? formJson : formAnswerWords }}</label>
                  <textarea
                    class="keanu-textarea"
                    rows="4"
                    [id]="id + '-json'"
                    [attr.aria-invalid]="editInvalid() ? 'true' : null"
                    [attr.aria-describedby]="id + '-json-error'"
                    (input)="draft.set($any($event.target).value); editInvalid.set(false)"
                  ></textarea>
                  <p keanuFieldError [id]="id + '-json-error'">{{ editInvalid() ? editInvalidWords : '' }}</p>
                </div>
              }
              <div class="keanu-agent-approval-actions">
                <button type="button" keanuButton class="keanu-button-primary" (click)="answer()">{{ formSend }}</button>
                <button type="button" keanuButton (click)="commit({ kind: 'abandon' })">{{ expiredContinue }}</button>
              </div>
            </form>
          } @else {
            <div class="keanu-agent-approval-actions">
              @if (view().canApprove) {
                <button
                  type="button"
                  keanuButton
                  class="keanu-button-primary"
                  [disabled]="busy() || stepUpBlocked()"
                  [attr.aria-describedby]="stepUpBlocked() ? id + '-step-up' : null"
                  (click)="approve()"
                >
                  {{ approveWords }}
                </button>
              }
              <button type="button" keanuButton [disabled]="busy()" (click)="commit({ kind: 'reject' })">{{ rejectWords }}</button>
              @if (view().canEdit) {
                <button type="button" keanuButton [disabled]="busy()" (click)="edit()">{{ editWords }}</button>
              }
              <button type="button" keanuButton [disabled]="busy()" (click)="commit({ kind: 'abandon' })">{{ expiredContinue }}</button>
            </div>
          }
        }
      }
      @case ('expired') {
        <div class="keanu-agent-approval-actions">
          <button type="button" keanuButton (click)="commit({ kind: 'abandon' })">{{ expiredContinue }}</button>
        </div>
      }
      @default {
        <p class="keanu-agent-approval-decided">{{ decidedWords() }}</p>
      }
    }
  `,
})
export class KeanuAgentApproval {
  readonly interrupt = input.required<Interrupt>();
  /** What was decided, by id: for the application's own records. The answer itself goes with the thread. */
  readonly decided = output<ApprovalDecided>();

  protected readonly id = `keanu-agent-approval-${++cards}`;
  private readonly agent = injectAgentThread();
  private readonly decisions = inject(KEANU_AGENT_DECISIONS, { optional: true });
  protected readonly stepUp = inject(KEANU_AGENT_STEP_UP, { optional: true });
  private readonly labels = injectToolLabels();
  private readonly locale = inject(LOCALE_ID);
  protected readonly headingLevel = injectAgentUi().headingLevel;

  /** The time of the thread's clock the card was last looked at: moved by its own wait, never by a frame. */
  private readonly now = signal(this.agent.clock.now());
  protected readonly view = computed(() => approvalView(this.agent.thread(), this.interrupt(), this.now()));
  /** A decision taken here when no thread collects them. */
  private readonly local = signal<Decision | null>(null);
  protected readonly decision = computed(() => this.decisions?.decisions().get(this.interrupt().id) ?? this.local());
  protected readonly state = computed<'open' | 'decided' | 'expired'>(() => {
    const view = this.view();
    const decision = this.decision();
    // A decision that can no longer be sent is no decision: once the time is past only leaving it is.
    if (decision && !(view.expired && decision.kind !== 'abandon')) return 'decided';
    return view.expired ? 'expired' : 'open';
  });
  /** The check the request asks for; `none` and `notify`, arriving as an interrupt, are a confirmation. */
  protected readonly level = computed(() => {
    const level = this.view().confirmation?.level;
    return level === 'step-up' || level === 'dual' ? level : 'confirm';
  });
  protected readonly toolName = computed(() => {
    const name = this.view().tool?.name ?? this.view().confirmation?.tool ?? '';
    return this.labels(name) ?? name;
  });
  protected readonly until = computed(() => {
    const at = this.view().expiresAt ?? 0;
    return agentLabel('keanu.agentApproval.expiresAt', { TIME: new Intl.DateTimeFormat(this.locale, { hour: '2-digit', minute: '2-digit' }).format(at) });
  });
  protected readonly stepUpBlocked = computed(() => this.view().needsStepUp && !this.stepUp);
  protected readonly decidedWords = computed(() => {
    const decision = this.decision();
    return decision ? agentLabel(DECIDED[decision.kind]) : '';
  });

  protected readonly editing = signal(false);
  protected readonly draft = signal('');
  protected readonly editInvalid = signal(false);
  protected readonly busy = signal(false);
  protected readonly stepUpFailed = signal(false);
  protected readonly fields = computed<readonly FormField[] | null>(() => flatFields(this.interrupt().responseSchema));
  protected readonly jsonAnswer = computed(() => this.interrupt().responseSchema !== undefined);
  protected readonly values = signal<Readonly<Record<string, string | boolean>>>({});
  protected readonly invalid = signal<readonly string[]>([]);

  protected readonly title = agentLabel('keanu.agentApproval.title');
  protected readonly titleQuestion = agentLabel('keanu.agentApproval.titleQuestion');
  protected readonly termTool = agentLabel('keanu.agentApproval.termTool');
  protected readonly termEffect = agentLabel('keanu.agentApproval.termEffect');
  protected readonly termLevel = agentLabel('keanu.agentApproval.termLevel');
  protected readonly termPolicy = agentLabel('keanu.agentApproval.termPolicy');
  protected readonly tainted = agentLabel('keanu.agentApproval.tainted');
  protected readonly taintedSources = agentLabel('keanu.agentApproval.taintedSources');
  protected readonly argumentsHeading = agentLabel('keanu.agentApproval.argumentsHeading');
  protected readonly argumentsHelp = agentLabel('keanu.agentApproval.argumentsHelp');
  protected readonly serverChecks = agentLabel('keanu.agentApproval.serverChecks');
  protected readonly expired = agentLabel('keanu.agentApproval.expired');
  protected readonly expiredContinue = agentLabel('keanu.agentApproval.expiredContinue');
  protected readonly approveWords = agentLabel('keanu.agentApproval.approve');
  protected readonly rejectWords = agentLabel('keanu.agentApproval.reject');
  protected readonly editWords = agentLabel('keanu.agentApproval.edit');
  protected readonly editLabel = agentLabel('keanu.agentApproval.argumentsHeading');
  protected readonly editSend = agentLabel('keanu.agentApproval.editSend');
  protected readonly editCancel = agentLabel('keanu.agentApproval.editCancel');
  protected readonly editHelp = agentLabel('keanu.agentApproval.editHelp');
  protected readonly editInvalidWords = agentLabel('keanu.agentApproval.editInvalid');
  protected readonly stepUpMissing = agentLabel('keanu.agentApproval.stepUpMissing');
  protected readonly stepUpFailedWords = agentLabel('keanu.agentApproval.stepUpFailed');
  protected readonly dualHelp = agentLabel('keanu.agentApproval.dualHelp');
  protected readonly formAnswerWords = agentLabel('keanu.agentApproval.formAnswer');
  protected readonly formJson = agentLabel('keanu.agentApproval.formJson');
  protected readonly formSend = agentLabel('keanu.agentApproval.formSend');

  constructor() {
    // The card waits on the thread's clock until its time, then looks again; that wait sends nothing.
    effect((onCleanup) => {
      const { expiresAt, expired } = this.view();
      if (expiresAt === undefined || expired) return;
      const clock = this.agent.clock;
      const abort = new AbortController();
      clock.sleep(Math.max(0, expiresAt - clock.now()), abort.signal).then(
        () => this.now.set(clock.now()),
        () => undefined,
      );
      onCleanup(() => abort.abort());
    });
    // The end of its time is said once; a decision that can no longer go is let go of.
    // As it first shows, a card says nothing: only an end it lives through is said.
    let before: boolean | undefined;
    effect(() => {
      const expired = this.view().expired;
      const decision = this.decision();
      const was = before ?? expired;
      before = expired;
      untracked(() => {
        if (expired && decision && decision.kind !== 'abandon') {
          this.decisions?.forget(this.interrupt().id);
          this.local.set(null);
        }
        if (expired && !was) {
          this.editing.set(false);
          this.decisions?.say(this.expired);
        }
      });
    });
  }

  protected effectWords(effect: ConfirmationRequest['effect']): string {
    return agentLabel(EFFECTS[effect]);
  }
  protected levelWords(): string {
    const level = this.level();
    return agentLabel(level === 'step-up' ? 'keanu.agentApproval.levelStepUp' : level === 'dual' ? 'keanu.agentApproval.levelDual' : 'keanu.agentApproval.levelConfirm');
  }
  /** The hash the server computed over the arguments, short: a reference to quote, not a proof. */
  protected reference(hash: string): string {
    const value = hash.includes(':') ? hash.slice(hash.indexOf(':') + 1) : hash;
    return agentLabel('keanu.agentApproval.reference', { HASH: value.slice(0, 12) });
  }

  protected set(name: string, value: string | boolean): void {
    this.values.update((values) => ({ ...values, [name]: value }));
    this.invalid.update((names) => names.filter((other) => other !== name));
  }

  protected edit(): void {
    this.draft.set(this.view().argumentsText);
    this.editInvalid.set(false);
    this.editing.set(true);
  }

  /** Approves, after the stronger sign-in when the request asks for one. */
  protected async approve(): Promise<void> {
    const confirmation = this.view().confirmation;
    if (this.view().needsStepUp) {
      if (!this.stepUp || !confirmation) return;
      this.busy.set(true);
      this.stepUpFailed.set(false);
      const passed = await this.stepUp(confirmation).catch(() => false);
      this.busy.set(false);
      if (passed !== true) {
        this.stepUpFailed.set(true);
        return;
      }
    }
    this.commit({ kind: 'approve' });
  }

  /** Proposes the changed arguments: not an approval, so no sign-in; the server checks them and asks again. */
  protected sendEdited(): void {
    const edited = readJson(this.draft());
    if (edited === undefined || typeof edited !== 'object' || edited === null || Array.isArray(edited)) {
      this.editInvalid.set(true);
      return;
    }
    this.commit({ kind: 'propose', proposedArgs: edited as JsonObject });
  }

  protected answer(): void {
    const fields = this.fields();
    if (fields) {
      const filled = formAnswer(fields, this.values());
      if ('invalid' in filled) this.invalid.set(filled.invalid);
      else this.commit({ kind: 'answer', payload: filled.payload });
      return;
    }
    const text = this.draft();
    // Without a schema the answer is the words; with one that is not flat, JSON the server checks.
    const payload = this.jsonAnswer() ? readJson(text) : text.trim();
    if (payload === undefined || payload === '') {
      this.editInvalid.set(true);
      return;
    }
    this.commit({ kind: 'answer', payload });
  }

  /** Records the decision with the thread, which sends it; a request whose time has passed takes only "leave it". */
  protected commit(decision: Decision): void {
    this.now.set(this.agent.clock.now());
    try {
      toResumeEntry(this.view(), decision);
    } catch {
      return;
    }
    this.editing.set(false);
    const interrupt = this.interrupt();
    const confirmationId = this.view().confirmation?.id;
    if (this.decisions) this.decisions.decide(interrupt.id, decision);
    else this.local.set(decision);
    this.decided.emit({ interruptId: interrupt.id, kind: decision.kind, ...(confirmationId === undefined ? {} : { confirmationId }) });
  }
}
