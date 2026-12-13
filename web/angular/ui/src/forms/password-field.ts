import { afterRenderEffect, ChangeDetectionStrategy, Component, computed, ElementRef, inject, input, model } from '@angular/core';

import { KeanuButton } from '../button/button';

/**
 * Project one native input with type="password". Keep its label, autocomplete and form bindings on the input.
 * The wrapper owns visibility only. Bind [(visible)] to mask the field again on submission or reset.
 */
@Component({
  selector: 'keanu-password-field',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [KeanuButton],
  host: { class: 'keanu-password-field' },
  template: `
    <ng-content select="input" />
    <button keanuButton class="keanu-button-plain keanu-icon-button" type="button" [disabled]="disabled()" icons="only"
      [icon]="revealed() ? 'visibility-off' : 'visibility'" (click)="visible.set(!visible())">
      {{ revealed() ? hideLabel() : showLabel() }}
    </button>
  `,
})
export class KeanuPasswordField {
  readonly showLabel = input.required<string>();
  readonly hideLabel = input.required<string>();
  readonly disabled = input(false);
  readonly visible = model(false);
  protected readonly revealed = computed(() => !this.disabled() && this.visible());

  constructor() {
    const host = inject<ElementRef<HTMLElement>>(ElementRef);
    // Keep the original node and never read or copy the credential into component state.
    afterRenderEffect(() => {
      const type = this.revealed() ? 'text' : 'password';
      const control = host.nativeElement.querySelector('input');
      if (control && control.type !== type) control.type = type;
    });
  }
}
