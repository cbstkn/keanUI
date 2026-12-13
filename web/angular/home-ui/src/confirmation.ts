import {
  afterRenderEffect, ChangeDetectionStrategy, Component, computed, DestroyRef, effect, inject,
  input, LOCALE_ID, output, signal, type TemplateRef, viewChild,
} from '@angular/core';
import {
  KeanuButton, KeanuDialogActions, KeanuDialogContent, KeanuDialogTitle, KeanuSheets, KeanuStatusChip, type StatusTone,
} from '@keanui/ui';

import { homeLabels } from './labels.js';
import { confirmationSeconds, submitDecision } from './decision.js';
import { type ConfirmationRequest, type Decision, type HomeDataSource, type Risk, riskLabel, type SummaryLine } from './model.js';

let nextDialog = 0;

/** The tone of the risk badge; its words say the risk, so it never rests on colour alone. */
const TONES: Readonly<Record<Risk | 'unknown', StatusTone>> = {
  read: 'neutral', low: 'info', medium: 'attention', high: 'critical', admin: 'critical', unknown: 'neutral',
};

@Component({
  selector: 'keanu-home-confirmation',
  imports: [KeanuButton, KeanuDialogActions, KeanuDialogContent, KeanuDialogTitle, KeanuStatusChip],
  changeDetection: ChangeDetectionStrategy.OnPush,
  // The dialog of @keanui/ui (KeanuSheets): its focus trap, backdrop, phone bottom sheet and styles. Escape and the
  // backdrop never close it on their own: Escape declines, unless an answer is on its way.
  template: `
    <ng-template #body>
      @if (request(); as request) {
        <div class="keanu-home-confirmation" data-part="root">
          <h2 keanuDialogTitle data-part="title">{{ words('confirmation') }}</h2>
          <div keanuDialogContent>
            <p>{{ request.tool }} · {{ words(request.effect) }}</p>
            <p><keanu-status-chip data-part="risk" icons="leading" [tone]="tone()">{{ words('risk') }}: {{ words(risk()) }}</keanu-status-chip></p>
            <dl data-part="summary">
              @for (line of rows(request.summary); track $index) {
                <dt>{{ summaryLabel(line.label) }}</dt><dd>{{ line.value }}</dd>
              }
              <dt>{{ words('policy') }}</dt><dd>{{ request.policyVersion }}</dd>
              <dt>{{ words('reference') }}</dt><dd>{{ request.argumentsHash.slice(0, 12) }}</dd>
            </dl>
            @if (request.tainted) {
              <p>{{ words('tainted') }}</p>
              <ul>
                @for (source of request.sources; track $index) {
                  <li>{{ source.kind }}: {{ source.ref }}</li>
                }
              </ul>
            }
            @if (request.level === 'step_up') { <p>{{ words('stepUp') }}</p> }
            <p role="timer" data-part="countdown">{{ words('remaining') }}: {{ seconds() }}</p>
            <p role="status">{{ seconds() === 0 ? words('expired') : answering() ? words('working') : '' }}</p>
            @if (failed() || authenticationFailed()) { <p role="alert">{{ words('error') }}</p> }
          </div>
          <div keanuDialogActions>
            <button keanuButton type="button" data-part="cancel" data-keanu-cancel
              [attr.aria-disabled]="answering() || null" (click)="answer('decline')">{{ words('cancel') }}</button>
            @if (seconds() > 0) {
              <button keanuButton class="keanu-button-primary" type="button" data-part="confirm"
                [disabled]="answering() || (request.level === 'step_up' && !stepUp())"
                (click)="answer('approve')">{{ words('confirm') }}</button>
            }
          </div>
        </div>
      }
    </ng-template>
  `,
  styles: `
    .keanu-home-confirmation { overflow-wrap: anywhere; }
    dl { margin: 0; }
    dt { font-weight: 600; }
    dd { margin-inline-start: 0; margin-block-end: var(--keanu-space-2); }
  `,
})
export class KeanuHomeConfirmation {
  readonly request = input<ConfirmationRequest | null>(null);
  readonly open = input(true);
  readonly busy = input(false);
  readonly failed = input(false);
  readonly stepUp = input<HomeDataSource['stepUp']>();
  readonly clock = input<() => number>(Date.now);
  readonly decision = output<{ request: ConfirmationRequest; decision: Decision }>();
  readonly dismissed = output();

  protected readonly words = homeLabels(inject(LOCALE_ID));
  private readonly body = viewChild.required<TemplateRef<unknown>>('body');
  private readonly sheets = inject(KeanuSheets);
  private readonly now = signal(0);
  private readonly destroyRef = inject(DestroyRef);
  private readonly authenticating = signal(false);
  protected readonly authenticationFailed = signal(false);
  protected readonly answering = computed(() => this.busy() || this.authenticating());
  protected readonly seconds = computed(() => {
    const request = this.request();
    return request ? confirmationSeconds(request.expiresAt, this.now() || this.clock()()) : 0;
  });
  protected readonly risk = computed(() => riskLabel(this.request()?.summary ?? []));
  protected readonly tone = computed(() => TONES[this.risk()]);
  private readonly shown = computed(() => this.request() !== null && this.open());

  constructor() {
    effect((cleanup) => {
      if (!this.request() || !this.open()) return;
      const clock = this.clock();
      this.now.set(clock());
      const timer = setInterval(() => this.now.set(clock()), 250);
      cleanup(() => clearInterval(timer));
    });
    afterRenderEffect((cleanup) => {
      if (!this.shown()) return;
      const ref = this.sheets.openDialog(this.body(), null, {
        id: `keanu-home-confirmation-${++nextDialog}`,
        role: 'alertdialog',
        autoFocus: '[data-keanu-cancel]',
        disableClose: true,
      });
      const keys = ref.keydownEvents.subscribe((event) => {
        if (event.key === 'Escape') this.escape(event);
      });
      cleanup(() => {
        keys.unsubscribe();
        ref.close();
      });
    });
  }

  /** The rows of the summary; the risk is the badge above them. */
  protected rows(summary: readonly SummaryLine[]): readonly SummaryLine[] {
    return summary.filter((line) => line.label !== 'risk');
  }

  protected summaryLabel(label: string): string {
    switch (label) {
      case 'action': case 'target': case 'member': case 'data': case 'risk': return this.words(label);
      default: return label;
    }
  }

  protected escape(event: Event): void {
    event.preventDefault();
    void this.answer('decline');
  }

  protected async answer(decision: Decision): Promise<void> {
    const request = this.request();
    if (!request || !this.open() || this.busy() || this.authenticating()) return;
    const clock = () => this.clock()();
    if (confirmationSeconds(request.expiresAt, clock()) === 0) {
      if (decision === 'decline') this.dismissed.emit();
      return;
    }

    const stepUp = this.stepUp();
    const current = () => !this.destroyRef.destroyed && this.open() && this.request() === request &&
      this.stepUp() === stepUp && !this.busy();
    this.authenticationFailed.set(false);
    this.authenticating.set(true);
    try {
      const submitted = await submitDecision(request, decision, {
        stepUp,
        decide: () => {
          this.decision.emit({ request, decision });
          return true;
        },
      }, clock, current);
      if (submitted === null && current()) this.authenticationFailed.set(true);
    } catch {
      if (current()) this.authenticationFailed.set(true);
    } finally {
      this.authenticating.set(false);
    }
  }
}
