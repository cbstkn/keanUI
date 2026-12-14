import { afterNextRender, ChangeDetectionStrategy, Component, computed, effect, ElementRef, inject, Injector, input, signal, viewChild } from '@angular/core';
import type { ConsentController, ConsentDecision, ConsentLabels, ConsentPurpose } from '@keanui/ui-core';

import { KeanuButton } from '../button/button';
import { KeanuCard } from '../card/card';

export { createConsent, type ConsentController, type ConsentDecision, type ConsentLabels, type ConsentOptions, type ConsentPurpose, type ConsentStorage } from '@keanui/ui-core';

/** The application owns the controller and its gates. A draft belongs only to the current panel. */
@Component({
  selector: 'keanu-consent, div[kConsent]',
  imports: [KeanuButton, KeanuCard],
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { class: 'keanu-consent' },
  templateUrl: './consent.html',
})
export class KeanuConsent {
  readonly controller = input.required<ConsentController>();
  readonly labels = input.required<ConsentLabels>();
  protected readonly draft = signal<readonly ConsentPurpose[] | null>(null);
  // A new controller gets fresh inputs, even if a browser toggled a box before change detection.
  protected readonly choices = computed(() => this.controller().purposes.map(purpose => ({ purpose })));
  private readonly injector = inject(Injector);
  private readonly target = viewChild('target', { read: ElementRef });

  constructor() {
    effect(onCleanup => {
      const current = this.controller();
      const reset = () => this.draft.set(current.get() ? null : []);
      reset();
      onCleanup(current.subscribe(reset));
    });
  }

  protected toggle(key: ConsentPurpose, checked: boolean): void {
    this.draft.update(keys => keys && (checked ? [...keys, key] : keys.filter(item => item !== key)));
  }

  protected manage(): void {
    const decision: ConsentDecision | null = this.controller().get();
    this.draft.set(decision?.granted ?? []);
    this.focusAfterAction();
  }

  protected save(granted: readonly ConsentPurpose[]): void {
    this.controller().save(granted);
    this.focusAfterAction();
  }

  private focusAfterAction(): void {
    afterNextRender(() => this.target()?.nativeElement.focus(), { injector: this.injector });
  }
}
