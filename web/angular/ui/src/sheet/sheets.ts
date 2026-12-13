import { Dialog, type DialogConfig, type DialogRef } from '@angular/cdk/dialog';
import { createGlobalPositionStrategy } from '@angular/cdk/overlay';
import type { ComponentType } from '@angular/cdk/portal';
import { inject, Injectable, Injector, type TemplateRef } from '@angular/core';
import type { Density } from '@keanui/design';
import { DIALOG_WIDTHS, PHONE_QUERY, sheetWidth, SIDE_SHEET_WIDTHS } from '@keanui/ui-core';

import { applyDensity } from '../variants/density';
import { KEANU_UI_OPTIONS } from '../variants/variants';
import { KeanuConfirmation, type ConfirmationOptions } from './confirmation';
import { exitWithAnimation } from './motion';
import { swipeToClose } from './swipe';

/**
 * The configuration of a dialog the package opens, with the result type it closes with. `width` takes a width of
 * the set (`narrow`, `regular`, `wide`) as well as a CSS length; `density` sets the spacing of the pane and its
 * buttons.
 */
export type SheetConfig<D, R, C> = DialogConfig<D, DialogRef<R, C>> & { readonly density?: Density };

/**
 * A phone: below 600 px, the breakpoint of the mobile-first styles (CDK `Breakpoints.XSmall`, `PHONE_QUERY` of
 * `@keanui/ui-core`). Read when a sheet opens, from a click handler; without `matchMedia` (a test's jsdom) it is not a
 * phone.
 */
export function isPhone(): boolean {
  return typeof matchMedia === 'function' && matchMedia(PHONE_QUERY).matches;
}

/** The size and position keys a bottom sheet replaces. */
const SIZES = ['width', 'height', 'minWidth', 'maxWidth', 'minHeight', 'maxHeight', 'positionStrategy', 'panelClass'] as const;

let opened = 0;

/**
 * Opens dialogs and sheets with the CDK dialog: a focus trap, Escape, the backdrop,
 * the dialog role labelled by its title (`keanuDialogTitle`), `DIALOG_DATA` and
 * `DialogRef` come with every one. From 600 px up each opens as its configuration
 * says; on a phone every one is a bottom sheet (anchored at the bottom, the full
 * width, as tall as its content up to 90 % of the screen), with the same data and
 * result, so neither the component nor its caller changes. A bottom sheet takes the
 * first focus itself, unless the caller sets `autoFocus`, and closes with a swipe
 * down its handle too. Every one leaves with an exit animation (at once with reduced
 * motion), and the CDK closes it when the animation ends.
 *
 * The styles of `@keanui/ui/scss` (or `@keanui/ui/css/ui.css`) draw the panes, with
 * `@angular/cdk/overlay-prebuilt.css` for the overlay itself.
 */
@Injectable({ providedIn: 'root' })
export class KeanuSheets {
  private readonly dialog = inject(Dialog);
  private readonly injector = inject(Injector);
  private readonly options = inject(KEANU_UI_OPTIONS);

  /** Opens a component or a template as `config` says from 600 px up, and as a bottom sheet on a phone. */
  open<R = unknown, D = unknown, C = unknown>(
    component: ComponentType<C> | TemplateRef<C>,
    config: SheetConfig<D, R, C> = {},
  ): DialogRef<R, C> {
    const id = config.id ?? `keanu-dialog-${++opened}`;
    const { density = this.options.density, ...rest } = config;
    const phone = isPhone();
    const labelled: SheetConfig<D, R, C> = {
      backdropClass: 'keanu-backdrop',
      // Unless the caller chooses: the first control from 600 px up, and on a phone the sheet itself, since a
      // field would open the keyboard, which covers the sheet before anyone reads it.
      autoFocus: phone ? 'dialog' : 'first-tabbable',
      // The title (keanuDialogTitle) takes the id `<dialog id>-title`.
      ariaLabelledBy: config.ariaLabel ? null : `${id}-title`,
      ...rest,
      id,
    };
    const ref = this.dialog.open<R, D, C>(component, phone ? this.bottomSheet(labelled) : labelled);
    // The styles of @keanui/ui-css draw our classes, never the CDK's: the pane and the box inside it carry them.
    const pane = ref.overlayRef.overlayElement;
    pane.classList.add('keanu-sheet');
    pane.querySelector('.cdk-dialog-container')?.classList.add('keanu-sheet-container');
    applyDensity(pane, density);
    exitWithAnimation(ref);
    if (phone) swipeToClose(ref);
    return ref;
  }

  /**
   * Opens an editor at the right edge, the full height (480 px wide from 600 px up, the
   * full width below; 360 px `narrow`, 720 px `wide`), and at the bottom on a phone. Not `aria-modal`: the overlay
   * panels a sheet opens (a list of options) would sit outside it and a screen reader
   * could not reach them; the dialog hides the page behind it from assistive technology instead.
   */
  openSideSheet<R = unknown, D = unknown, C = unknown>(
    component: ComponentType<C> | TemplateRef<C>,
    data: D,
    config: SheetConfig<D, R, C> = {},
  ): DialogRef<R, C> {
    // The regular width is the styles' (the full width below 600 px, 480 px from there): only another goes inline.
    const { width: asked, ...rest } = config;
    const width = sheetWidth(asked ?? this.options.width, SIDE_SHEET_WIDTHS);
    return this.open<R, D, C>(component, {
      panelClass: 'keanu-side-sheet',
      positionStrategy: createGlobalPositionStrategy(this.injector).top('0').right('0'),
      maxWidth: '100vw',
      height: '100%',
      maxHeight: '100%',
      ...rest,
      ...(width === undefined || width === SIDE_SHEET_WIDTHS.regular ? {} : { width }),
      data,
    });
  }

  /**
   * Opens a centred dialog 520 px wide from 600 px up (400 px `narrow`, 720 px `wide`), a bottom sheet on a
   * phone: the size of a confirmation.
   */
  openDialog<R = unknown, D = unknown, C = unknown>(
    component: ComponentType<C> | TemplateRef<C>,
    data: D,
    config: SheetConfig<D, R, C> = {},
  ): DialogRef<R, C> {
    // A width the caller leaves out is the application's, or regular; one it sets to nothing stays nothing.
    const { width: asked, ...rest } = config;
    const width = sheetWidth('width' in config ? asked : (this.options.width ?? 'regular'), DIALOG_WIDTHS);
    return this.open<R, D, C>(component, {
      panelClass: 'keanu-dialog',
      maxWidth: 'calc(100vw - 32px)',
      ...rest,
      ...(width === undefined ? {} : { width }),
      data,
    });
  }

  /**
   * Asks for an explicit choice before an operation with lasting effects: an alert
   * dialog with the cancel button focused, so Enter never confirms by accident.
   * Closes with `true` for the confirmation, `false` for cancel and nothing for
   * Escape or the backdrop.
   */
  confirm(options: ConfirmationOptions): DialogRef<boolean, KeanuConfirmation> {
    const id = `keanu-confirmation-${++opened}`;
    return this.openDialog<boolean, ConfirmationOptions, KeanuConfirmation>(KeanuConfirmation, options, {
      id,
      role: 'alertdialog',
      autoFocus: '[data-keanu-cancel]',
      ariaDescribedBy: `${id}-message`,
    });
  }

  /** The bottom sheet of a phone in place of every size and position the configuration gives. */
  private bottomSheet<D, R, C>(config: SheetConfig<D, R, C>): SheetConfig<D, R, C> {
    const sheet = Object.fromEntries(
      Object.entries(config).filter(([key]) => !(SIZES as readonly string[]).includes(key)),
    ) as SheetConfig<D, R, C>;
    return {
      ...sheet,
      panelClass: 'keanu-bottom-sheet',
      positionStrategy: createGlobalPositionStrategy(this.injector).bottom('0'),
      width: '100%',
      maxWidth: '100vw',
    };
  }
}
