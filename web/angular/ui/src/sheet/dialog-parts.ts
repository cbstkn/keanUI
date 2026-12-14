import { InteractivityChecker } from '@angular/cdk/a11y';
import { DialogRef } from '@angular/cdk/dialog';
import { afterNextRender, ChangeDetectionStrategy, Component, computed, Directive, ElementRef, inject, input } from '@angular/core';

import { KeanuIcon } from '../icon/icon';
import { KeanuTooltip } from '../variants/tooltip';

/**
 * The title of a dialog or a sheet opened by `KeanuSheets`: it names the dialog for
 * assistive technology (its id is `<dialog id>-title`, which the dialog is labelled by).
 */
@Directive({
  selector: '[kDialogTitle], [keanuDialogTitle]',
  host: { class: 'keanu-dialog-title', '[id]': 'id' },
})
export class KeanuDialogTitle {
  protected readonly id = `${inject(DialogRef, { optional: true })?.id ?? 'keanu-dialog'}-title`;
}

/** What the focus trap of the CDK may take first: the controls a reader reaches with Tab. */
const CONTROLS = 'a[href], button, input, select, textarea, summary, [tabindex]';

/**
 * The top of a dialog or a sheet: its title (`kDialogTitle`, inside) and, at its end, a close button that
 * closes it with no result, as Escape does. The button shows an icon; its name ("Close", in the language of the
 * page) is read by assistive technology and shown in a tooltip on hover and on the keyboard's focus. A dialog that
 * cannot be closed but by its actions (`disableClose`) has none.
 *
 * The header never moves the first focus: a dialog that focuses its first control focuses the first one after the
 * header, and the close button only when there is no other.
 */
@Component({
  // An attribute: the header stays the element the dialog chooses (a `header`, a `div`).
  selector: '[kDialogHeader], [keanuDialogHeader]',
  imports: [KeanuIcon, KeanuTooltip],
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { class: 'keanu-dialog-header' },
  templateUrl: './dialog-header.html',
})
export class KeanuDialogHeader {
  private readonly ref = inject(DialogRef, { optional: true });
  private readonly element = inject<ElementRef<HTMLElement>>(ElementRef).nativeElement;
  private readonly checker = inject(InteractivityChecker);
  protected readonly closable = this.ref !== null && !this.ref.disableClose;

  constructor() {
    // Before the CDK takes the first focus (its own step runs later in the same frame), it is pointed past the
    // header: the CDK focuses the element marked `cdkFocusInitial`, or the first control inside it.
    afterNextRender({ earlyRead: () => this.focusPastHeader() });
  }

  protected close(): void {
    this.ref?.close();
  }

  private focusPastHeader(): void {
    const container = this.element.closest<HTMLElement>('.cdk-dialog-container');
    if (!container || container.querySelector('[cdkFocusInitial], [cdk-focus-initial]')) return;
    const first = [...container.querySelectorAll<HTMLElement>(CONTROLS)].find(
      (control) => !this.element.contains(control) && this.checker.isFocusable(control) && this.checker.isTabbable(control),
    );
    first?.setAttribute('cdk-focus-initial', '');
  }
}

/** The body of a dialog or a sheet: it scrolls between the title and the actions, which stay. */
@Directive({ selector: '[kDialogContent], [keanuDialogContent]', host: { class: 'keanu-dialog-content' } })
export class KeanuDialogContent {}

/** The footer of a dialog or a sheet, with its buttons; on a phone they share its width. */
@Directive({ selector: '[kDialogActions], [keanuDialogActions]', host: { class: 'keanu-dialog-actions' } })
export class KeanuDialogActions {}

/** A button that closes the dialog it is in, with its value as the result: `[kDialogClose]="true"`. */
@Directive({
  selector: 'button[kDialogClose], button[keanuDialogClose]',
  host: { '(click)': 'close()' },
})
export class KeanuDialogClose {
  readonly kDialogClose = input<unknown>();
  readonly keanuDialogClose = input<unknown>();
  readonly result = computed(() => this.kDialogClose() === undefined ? this.keanuDialogClose() : this.kDialogClose());
  private readonly ref = inject(DialogRef);

  protected close(): void {
    this.ref.close(this.result());
  }
}
