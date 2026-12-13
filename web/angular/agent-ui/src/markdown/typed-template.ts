import { Directive, input } from '@angular/core';

/**
 * Gives a template the type of what it is handed: `<ng-template #tree [keanuAgentTemplateOf]="NODES" let-nodes>` makes
 * `nodes` the type of `NODES`, so the template of a tree is checked like any other. It does nothing at run time, and
 * an `ng-template` is not an element, so nothing of it reaches the page.
 */
@Directive({ selector: 'ng-template[keanuAgentTemplateOf]' })
export class KeanuAgentTemplateOf<T> {
  /** A value of the type; only its type is read. */
  readonly of = input.required<T>({ alias: 'keanuAgentTemplateOf' });

  /** Read by the compiler only: it gives the context of the template its type. */
  static ngTemplateContextGuard<T>(directive: KeanuAgentTemplateOf<T>, context: unknown): context is { readonly $implicit: T } {
    return directive !== undefined && context !== undefined;
  }
}
