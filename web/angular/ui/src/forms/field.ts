import { _IdGenerator } from '@angular/cdk/a11y';
import {
  ChangeDetectionStrategy,
  ChangeDetectorRef,
  Component,
  type ComponentRef,
  DestroyRef,
  Directive,
  type DoCheck,
  HostAttributeToken,
  inject,
  input,
  ViewContainerRef,
} from '@angular/core';
import { type AbstractControl, FormGroupDirective, NgControl } from '@angular/forms';
import type { Subscription } from 'rxjs';

import { KeanuSegmentedControl } from '../choices/segmented-control';
import { KeanuFieldError } from '../states/field-error';

@Component({
  selector: 'keanu-validation',
  imports: [KeanuFieldError],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './validation.html',
})
class FieldMessage {
  readonly messageId = input.required<string>();
  readonly text = input.required<string>();
}

/**
 * Map the first matching Angular error to the application's localized copy after touch or submission.
 * Keep native accessors on ordinary controls. Rebind the subscription if the application replaces a control.
 */
@Directive({
  selector: '[kField], [keanuField]',
  host: {
    '[attr.aria-busy]': 'pending || null',
    '[attr.aria-invalid]': 'invalid || null',
    '[attr.aria-describedby]': 'description',
  },
})
export class KeanuField implements DoCheck {
  readonly kField = input<Readonly<Record<string, string>>>();
  readonly keanuField = input<Readonly<Record<string, string>>>({});
  private readonly ngControl = inject(NgControl, { self: true });
  private readonly form = inject(FormGroupDirective, { optional: true });
  private readonly segmented = inject(KeanuSegmentedControl, { self: true, optional: true });
  private readonly view = inject(ViewContainerRef);
  private readonly changes = inject(ChangeDetectorRef);
  private readonly hint = inject(new HostAttributeToken('aria-describedby'), { optional: true });
  private readonly id = inject(_IdGenerator).getId('keanu-error-');
  private observed?: AbstractControl | null;
  private subscription?: Subscription | undefined;
  private message?: ComponentRef<FieldMessage> | undefined;
  protected pending = false;
  protected invalid = false;
  protected description = this.hint;

  constructor() {
    inject(DestroyRef).onDestroy(() => this.subscription?.unsubscribe());
  }

  ngDoCheck(): void {
    const control = this.ngControl.control;
    if (control !== this.observed) {
      this.subscription?.unsubscribe();
      this.observed = control;
      this.subscription = control?.events.subscribe(() => this.changes.markForCheck());
    }
    this.pending = !!control?.pending;
    this.invalid = !!(control?.invalid && (control.touched || this.form?.submitted));
    const messages = this.kField() ?? this.keanuField();
    const key = this.invalid && Object.keys(messages).find((code) => control?.hasError(code));
    const text = key && messages[key];
    this.description = text ? (this.hint ? this.hint + ' ' + this.id : this.id) : this.hint;
    this.segmented?.formPending.set(this.pending);
    this.segmented?.formInvalid.set(this.invalid);
    this.segmented?.formDescription.set(this.description);

    if (text) {
      this.message ??= this.view.createComponent(FieldMessage);
      this.message.setInput('messageId', this.id);
      this.message.setInput('text', text);
    } else {
      this.message?.destroy();
      this.message = undefined;
    }
  }
}
