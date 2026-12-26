import { ChangeDetectionStrategy, Component, computed, input, numberAttribute } from '@angular/core';

/**
 * Holds the place of a region until its data arrive: grey rows, hidden from assistive
 * technology, under a label said politely ("Loading the list").
 */
@Component({
  selector: 'keanu-skeleton, div[kSkeleton]',
  host: { class: 'keanu-skeleton' },
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './skeleton.html',
})
export class KeanuSkeleton {
  readonly label = input.required<string>();
  /** How many rows it holds, from 1 to 12. */
  readonly rows = input(3, { transform: numberAttribute });
  protected readonly placeholders = computed(() => Array.from({ length: Math.max(1, Math.min(12, this.rows() || 1)) }));
}
