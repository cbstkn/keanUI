import {
  ChangeDetectionStrategy, Component, computed, effect, inject, input, LOCALE_ID, signal, untracked,
} from '@angular/core';

import { KeanuButton } from '@keanui/ui';

import { KeanuHomeConfirmation } from './confirmation.js';
import { confirmationSeconds } from './decision.js';
import { homeLabels } from './labels.js';
import {
  type ActionOutcome, type ActivityItem, type AreaSummary, blindAction, type ConfirmationRequest,
  type Decision, type HomeAction, type HomeDataSource, type HomeOverview, type HomeReadings, lightAction,
} from './model.js';

interface Blind { readonly entityId: string; readonly position: number }
const STEP_KEYS = new Set(['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown', 'PageUp', 'PageDown', 'Home', 'End']);

@Component({
  selector: 'keanu-home-panel, div[kHomePanel]',
  imports: [KeanuButton, KeanuHomeConfirmation],
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: {
    'data-part': 'root',
    '[attr.data-keanu-state]': 'state()',
  },
  templateUrl: './panel.html',
  styleUrl: './panel.scss',
})
export class KeanuHomePanel {
  readonly source = input.required<HomeDataSource>();
  readonly clock = input<() => number>(Date.now);

  protected readonly locale = inject(LOCALE_ID);
  protected readonly words = homeLabels(this.locale);
  private readonly date = new Intl.DateTimeFormat(this.locale, { dateStyle: 'short', timeStyle: 'short' });
  private readonly number = new Intl.NumberFormat(this.locale);
  protected readonly overview = signal<HomeOverview | null>(null);
  protected readonly readings = signal<HomeReadings>({});
  protected readonly loading = signal(true);
  protected readonly busy = signal(false);
  protected readonly failed = signal(false);
  protected readonly result = signal('');
  protected readonly confirmation = signal<ConfirmationRequest | null>(null);
  protected readonly cursor = signal<string | null>(null);
  private readonly activity = signal<readonly ActivityItem[]>([]);
  private readonly actor = signal('');
  private generation = 0;
  private sliding: 'keyboard' | 'pointer' | null = null;

  protected readonly reauthenticate = computed(() => {
    const source = this.source();
    return source.stepUp?.bind(source);
  });
  protected readonly actors = computed(() => [...new Set(this.activity().map((item) => item.actorId))]);
  protected readonly filteredActivity = computed(() => this.activity().filter((item) => !this.actor() || item.actorId === this.actor()));
  protected readonly lightsOn = computed(() => this.overview()?.areas.reduce((sum, area) => sum + area.lights.on, 0) ?? 0);
  protected readonly consumers = computed(() => [...this.readings().consumers ?? []].sort((a, b) => b.kwh - a.kwh).slice(0, 3));
  protected readonly blocked = computed(() => this.busy() || this.loading() || this.confirmation() !== null);
  protected readonly state = computed(() => {
    if (this.loading()) return 'loading';
    if (this.busy()) return 'busy';
    if (this.failed()) return 'error';
    return this.overview()?.areas.length ? 'ready' : 'empty';
  });

  constructor() {
    effect((cleanup) => {
      const source = this.source();
      untracked(() => {
        this.overview.set(null);
        this.readings.set({});
        this.activity.set([]);
        this.actor.set('');
        this.cursor.set(null);
        this.confirmation.set(null);
        this.busy.set(false);
        this.result.set('');
        void this.load(source);
      });
      cleanup(() => { this.generation++; });
    });
  }

  protected measure(value: number | null | undefined, unit = ''): string {
    return value == null ? this.words('unknown') : this.number.format(value) + unit;
  }

  protected activityDate(value: string): string {
    const time = Date.parse(value);
    return Number.isFinite(time) ? this.date.format(time) : this.words('unknown');
  }

  protected async load(source: HomeDataSource): Promise<void> {
    const generation = this.generation;
    this.loading.set(true);
    this.failed.set(false);
    try {
      const [overview, activity, readings] = await Promise.all([
        source.overview(), source.activity(null), source.readings?.() ?? {},
      ]);
      if (generation !== this.generation) return;
      this.overview.set(overview);
      this.activity.set(activity.items);
      this.cursor.set(activity.nextCursor);
      this.readings.set(readings);
    } catch {
      if (generation === this.generation) this.failed.set(true);
    } finally {
      if (generation === this.generation) this.loading.set(false);
    }
  }

  protected filter(event: Event): void {
    this.actor.set((event.target as HTMLSelectElement).value);
  }

  protected async more(): Promise<void> {
    const cursor = this.cursor();
    if (cursor === null) return;
    await this.run(async (source, current) => {
      const page = await source.activity(cursor);
      if (!current()) return;
      this.activity.update((items) => [...items, ...page.items]);
      this.cursor.set(page.nextCursor);
    });
  }

  protected toggleLights(area: AreaSummary): void {
    void this.act(lightAction(area.areaId, area.lights));
  }

  // A range moves one step per arrow key and fires `change` for each: a keyboard step is a draft until Enter,
  // a pointer commits on release, and leaving the range drops the draft. One commit, one action.
  protected blindKey(blind: Blind, event: KeyboardEvent): void {
    if (event.key === 'Enter') {
      event.preventDefault();
      this.commitBlind(blind, event.target as HTMLInputElement);
    } else if (STEP_KEYS.has(event.key)) {
      this.sliding = 'keyboard';
    }
  }

  protected blindPointer(): void {
    this.sliding = 'pointer';
  }

  protected blindChange(blind: Blind, event: Event): void {
    if (this.sliding !== 'keyboard') this.commitBlind(blind, event.target as HTMLInputElement);
  }

  protected blindBlur(blind: Blind, event: Event): void {
    this.sliding = null;
    (event.target as HTMLInputElement).value = String(blind.position);
  }

  private commitBlind(blind: Blind, target: HTMLInputElement): void {
    this.sliding = null;
    const position = target.valueAsNumber;
    // The range shows what the house reports until it reports the new position.
    target.value = String(blind.position);
    if (position !== blind.position) void this.act(blindAction(blind.entityId, position));
  }

  private async act(action: HomeAction | null): Promise<void> {
    if (!action) return;
    await this.run(async (source, current) => {
      const outcome = await source.act(action);
      if (current()) await this.applyOutcome(outcome, source);
    });
  }

  protected async decide(event: { request: ConfirmationRequest; decision: Decision }): Promise<void> {
    if (this.confirmation() !== event.request) return;
    await this.run(async (source, current) => {
      if (confirmationSeconds(event.request.expiresAt, this.clock()()) === 0) return;
      let outcome: ActionOutcome;
      try {
        outcome = await source.decide(event.request.id, event.decision);
      } catch {
        if (current()) await this.reconcileDecision(event.request, source, current);
        return;
      }
      if (!current()) return;
      this.confirmation.set(null);
      await this.applyOutcome(outcome, source);
    }, true);
  }

  private async reconcileDecision(
    request: ConfirmationRequest,
    source: HomeDataSource,
    current: () => boolean,
  ): Promise<void> {
    // Only a fresh pending list permits another attempt. A missing request does not prove execution.
    let pending: readonly ConfirmationRequest[] | undefined;
    try {
      pending = await source.pendingConfirmations?.();
    } catch {
      // The decision outcome remains unknown if reconciliation is unavailable.
    }
    if (!current()) return;
    if (pending?.some((item) => item.id === request.id && item.argumentsHash === request.argumentsHash) &&
        confirmationSeconds(request.expiresAt, this.clock()()) > 0) {
      this.failed.set(true);
      return;
    }
    this.confirmation.set(null);
    await this.load(source);
    if (current()) this.result.set(this.words('decisionUnknown'));
  }

  protected dismiss(): void {
    this.confirmation.set(null);
    this.failed.set(false);
  }

  private async applyOutcome(outcome: ActionOutcome, source: HomeDataSource): Promise<void> {
    if (outcome.status === 'needs_confirmation') {
      this.confirmation.set(outcome.confirmation);
      return;
    }
    this.result.set(this.words(outcome.status));
    if (outcome.status === 'executed' || outcome.status === 'approved' || outcome.status === 'declined') {
      this.actor.set('');
      await this.load(source);
    }
  }

  private async run(
    operation: (source: HomeDataSource, current: () => boolean) => Promise<void>,
    deciding = false,
  ): Promise<void> {
    if (this.loading() || this.busy() || (!deciding && this.confirmation())) return;
    const source = this.source();
    const generation = this.generation;
    const current = () => generation === this.generation && source === this.source();
    this.failed.set(false);
    this.result.set('');
    this.busy.set(true);
    try {
      await operation(source, current);
    } catch {
      if (current()) this.failed.set(true);
    } finally {
      if (current()) this.busy.set(false);
    }
  }
}
