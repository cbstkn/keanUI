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
  selector: 'keanu-home-panel',
  imports: [KeanuButton, KeanuHomeConfirmation],
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: {
    'data-part': 'root',
    '[attr.data-keanu-state]': 'state()',
  },
  template: `
    <p role="status">{{ loading() || busy() ? words('working') : result() }}</p>
    @if (failed()) {
      <p role="alert">{{ words('error') }}</p>
      @if (!overview()) {
        <button keanuButton type="button" (click)="load(source())">{{ words('retry') }}</button>
      }
    }
    @if (overview(); as house) {
      <section data-part="now">
        <h2>{{ words('now') }}</h2>
        <dl>
          <dt>{{ words('people') }}</dt><dd>{{ measure(house.peopleHome) }}</dd>
          <dt>{{ words('indoors') }}</dt><dd>{{ measure(readings().indoorTemperature, ' °C') }}</dd>
          <dt>{{ words('outdoors') }}</dt><dd>{{ measure(readings().outdoorTemperature, ' °C') }}</dd>
          <dt>{{ words('power') }}</dt><dd>{{ measure(readings().powerWatts, ' W') }}</dd>
          <dt>{{ words('lights') }}</dt><dd>{{ lightsOn() }}</dd>
        </dl>
        @if (house.attention.length) {
          <ul>
            @for (item of house.attention; track item.entityId) {
              <li>{{ words(item.kind) }} · {{ item.nameTrust === 'untrusted' ? '“' + item.name + '” (' + item.entityId + ')' : item.name }}</li>
            }
          </ul>
        } @else { <p>{{ words('noAttention') }}</p> }
      </section>

      <section data-part="rooms">
        <h2>{{ words('rooms') }}</h2>
        <div class="rooms">
          @for (area of house.areas; track area.areaId) {
            <article>
              <h3>{{ area.name }}</h3>
              @let room = readings().rooms?.[area.areaId];
              <dl>
                <dt>{{ words('temperature') }}</dt><dd>{{ measure(area.temperature, ' °C') }}</dd>
                <dt>{{ words('co2') }}</dt>
                <dd>{{ measure(area.co2, ' ppm') }}
                  @if (room?.co2Band; as band) { <span class="band" [attr.data-band]="band">{{ words(band) }}</span> }
                </dd>
                <dt>{{ words('presence') }}</dt>
                <dd>
                  @if (room?.occupied !== undefined) { <span class="presence" [class.occupied]="room?.occupied"></span> }
                  {{ words(room?.occupied === undefined ? 'unknown' : room?.occupied ? 'occupied' : 'vacant') }}
                </dd>
                <dt>{{ words('lights') }}</dt><dd>{{ area.lights.on }} / {{ area.lights.total }}</dd>
                <dt>{{ words('covers') }}</dt><dd>{{ area.covers.open }} / {{ area.covers.total }}</dd>
              </dl>
              @if (area.lights.total > 0) {
                <button keanuButton type="button" [disabled]="blocked()" (click)="toggleLights(area)">
                  {{ words(area.lights.on === area.lights.total ? 'lightsOff' : 'lightsOn') }}
                </button>
              }
              @if (area.covers.total > 0) {
                @if (room?.blind; as blind) {
                  <div class="keanu-field">
                    <label class="keanu-field-label" [for]="'keanu-home-blind-' + area.areaId">{{ words('blind') }}</label>
                    <input type="range" min="0" max="100" [id]="'keanu-home-blind-' + area.areaId"
                      [disabled]="blocked()" [value]="blind.position"
                      [attr.aria-describedby]="'keanu-home-blind-hint-' + area.areaId"
                      (keydown)="blindKey(blind, $event)" (pointerdown)="blindPointer()"
                      (change)="blindChange(blind, $event)" (blur)="blindBlur(blind, $event)">
                    <p class="keanu-field-hint" [id]="'keanu-home-blind-hint-' + area.areaId">{{ words('blindHint') }}</p>
                  </div>
                }
              }
            </article>
          } @empty { <p>{{ words('emptyRooms') }}</p> }
        </div>
      </section>

      <section data-part="energy">
        <h2>{{ words('energy') }}</h2>
        <dl>
          <dt>{{ words('today') }}</dt><dd>{{ measure(readings().todayKwh, ' kWh') }}</dd>
          <dt>{{ words('average') }}</dt><dd>{{ measure(readings().averageKwh, ' kWh') }}</dd>
        </dl>
        @if (consumers().length) {
          <h3>{{ words('consumers') }}</h3>
          <ol>@for (consumer of consumers(); track $index) {
            <li>{{ consumer.name }} · {{ measure(consumer.kwh, ' kWh') }}</li>
          }</ol>
        }
      </section>

      <section data-part="activity">
        <h2>{{ words('activity') }}</h2>
        @if (actors().length) {
          <div class="keanu-field">
            <label class="keanu-field-label" for="keanu-home-actor">{{ words('actor') }}</label>
            <select class="keanu-select" id="keanu-home-actor" (change)="filter($event)">
              <option value="">{{ words('allActors') }}</option>
              @for (actor of actors(); track actor) { <option [value]="actor">{{ actor }}</option> }
            </select>
          </div>
        }
        <ul>
          @for (item of filteredActivity(); track $index) {
            <li><time [attr.datetime]="item.at">{{ activityDate(item.at) }}</time>
              · {{ item.actorId }} · {{ words(item.kind) }}
              @if (item.service) { · {{ item.service }} }
              @if (item.outcome) { · {{ words(item.outcome === 'confirm' ? 'pending' : item.outcome) }} }
              @if (item.confirmationState; as state) { · {{ words(state === 'expired' ? 'expiredState' : state) }} }
              @if (item.dryRun) { · {{ words('dry_run') }} }
            </li>
          } @empty { <li>{{ words('emptyActivity') }}</li> }
        </ul>
        @if (cursor() !== null) {
          <button keanuButton type="button" [disabled]="blocked()" (click)="more()">{{ words('more') }}</button>
        }
      </section>
    }
    <div data-part="assistant"><ng-content select="[home-assistant]" /></div>
    <keanu-home-confirmation [request]="confirmation()" [busy]="busy()" [failed]="failed()"
      [stepUp]="reauthenticate()" [clock]="clock()" (decision)="decide($event)" (dismissed)="dismiss()" />
  `,
  styles: `
    :host { display: block; min-inline-size: 0; overflow-wrap: anywhere; }
    section, article {
      padding: var(--keanu-space-3);
      margin-block-end: var(--keanu-space-3);
      border: 1px solid var(--keanu-color-border);
      border-radius: var(--keanu-radius-medium);
      color: var(--keanu-color-text);
      background: var(--keanu-color-surface);
    }
    h2, h3 { margin-block-start: 0; }
    dl { display: grid; grid-template-columns: minmax(0, 1fr) minmax(0, 1fr); gap: var(--keanu-space-1) var(--keanu-space-2); }
    dt { font-weight: var(--keanu-font-weight-medium); }
    dd { margin: 0; }
    .rooms { display: grid; grid-template-columns: repeat(auto-fit, minmax(min(100%, 15rem), 1fr)); gap: var(--keanu-space-3); }
    .band { display: inline-block; border-inline-start: var(--keanu-space-1) solid currentColor; padding-inline-start: var(--keanu-space-1); }
    [data-band=normal] { border-color: var(--keanu-color-success); }
    [data-band=raised] { border-color: var(--keanu-color-warning); }
    [data-band=high] { border-color: var(--keanu-color-danger); }
    .presence { display: inline-block; inline-size: .6em; block-size: .6em; border: 1px solid currentColor; border-radius: 50%; }
    .occupied { background: var(--keanu-color-success); }
    .keanu-field { margin-block-start: var(--keanu-space-3); }
    /* A range has no class in @keanui/ui-css: it takes the field's edge, target size and focus ring from the tokens. */
    input[type=range] { display: block; box-sizing: border-box; inline-size: 100%; min-block-size: var(--keanu-target-size); margin-inline: 0;
      border: 1px solid var(--keanu-color-border-control); border-radius: var(--keanu-radius-small); }
    input[type=range]:focus-visible { outline: 2px solid var(--keanu-color-focus); outline-offset: 2px; }
  `,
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
