import { ChangeDetectionStrategy, Component, computed, type ElementRef, input, model, viewChild } from '@angular/core';
import { type StepItem, stepIndex, stepKey } from '@keanui/ui-core';

export type { StepItem } from '@keanui/ui-core';

/** An id for each story, which ties its steps to their panel. */
let stories = 0;

/**
 * A story in steps, one shown at a time: `<div kSteps label="How it works" [items]="items" [(value)]="step"><section
 * kScene>…</section></div>`. What is inside is the panel of the chosen step. Vertical tabs (APG): the arrows, Home and
 * End choose and move the focus. Without a value it starts from the first step.
 */
@Component({
  selector: 'keanu-steps, div[kSteps]',
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { class: 'keanu-steps' },
  templateUrl: './steps.html',
})
export class KeanuSteps {
  readonly label = input.required<string>();
  readonly items = input.required<readonly StepItem[]>();
  readonly value = model<string | undefined>(undefined);

  private readonly list = viewChild.required<ElementRef<HTMLElement>>('list');
  protected readonly id = `keanu-steps-${++stories}`;
  protected readonly current = computed(() => stepIndex(this.items(), this.value()));

  protected choose(index: number): void {
    const item = this.items()[index];
    if (item && index !== this.current()) this.value.set(item.id);
  }

  protected keydown(event: KeyboardEvent): void {
    const next = stepKey(event, this.current(), this.items().length);
    if (next === undefined) return;
    event.preventDefault();
    this.choose(next);
    (this.list().nativeElement.children[next] as HTMLElement | undefined)?.focus();
  }
}
