import { isPlatformBrowser } from '@angular/common';
import { booleanAttribute, DestroyRef, Directive, effect, ElementRef, inject, input, LOCALE_ID, model, PLATFORM_ID } from '@angular/core';
import { bindInput, type InputKind, type InputOptions, type InputValues } from '@keanui/ui-inputs';

@Directive()
export abstract class KeanuControl<K extends InputKind> {
  readonly label = input.required<string>();
  readonly config = input<Omit<InputOptions, 'label'>>({});
  readonly name = input<string>();
  readonly disabled = input(false, { transform: booleanAttribute });
  readonly value = model<InputValues[K]>();

  protected bind(kind: K) {
    if (!isPlatformBrowser(inject(PLATFORM_ID))) return;
    const host = inject<ElementRef<HTMLElement>>(ElementRef).nativeElement;
    const locale = inject(LOCALE_ID);
    const field = bindInput(host, kind, next => this.value.set(next));
    effect(() => {
      const config = this.config();
      const name = this.name();
      field.update({
        locale, ...config, label: this.label(), disabled: this.disabled() || !!config.disabled, ...(name ? {name} : {}),
      }, this.value());
    });
    inject(DestroyRef).onDestroy(() => field.destroy());
  }
}
