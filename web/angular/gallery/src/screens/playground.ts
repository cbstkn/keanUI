import { BreakpointObserver, Breakpoints } from '@angular/cdk/layout';
import { ChangeDetectionStrategy, Component, computed, inject } from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { KeanuCopyFeedback, KeanuDialogActions, KeanuDialogClose, KeanuDialogContent, KeanuDialogTitle, KeanuPageHeader, KeanuSheets } from '@keanui/ui';
import { map } from 'rxjs';

import { lookName } from '../look';
import { PlaygroundControls } from '../playground/controls';
import { componentName } from '../playground/options';
import { PlaygroundPreview } from '../playground/preview';
import { PlaygroundState } from '../playground/state';

/** The controls in a sheet: on a phone, a bottom sheet over the preview, which changes behind it. */
@Component({
  selector: 'gallery-controls-sheet',
  imports: [KeanuDialogTitle, KeanuDialogContent, KeanuDialogActions, KeanuDialogClose, PlaygroundControls],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <h2 keanuDialogTitle i18n="@@gallery.playground.options">Options</h2>
    <div keanuDialogContent><gallery-controls /></div>
    <div keanuDialogActions>
      <button type="button" class="keanu-button keanu-button-primary" [keanuDialogClose]="true" i18n="@@gallery.playground.done">Done</button>
    </div>
  `,
})
class ControlsSheet {
  /** The controls read and write the choices of the page behind, which they change as they are chosen. */
  protected readonly state = inject(PlaygroundState);
}

/**
 * The playground: one component at a time, with a control for each of its options, the brand, the appearance and
 * the language; the preview beside the controls, and under it the code of what it shows, ready to copy. On a
 * phone the preview comes first and the controls open in a bottom sheet. The address holds every choice.
 */
@Component({
  selector: 'gallery-playground',
  imports: [KeanuCopyFeedback, KeanuPageHeader, PlaygroundControls, PlaygroundPreview],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <keanu-page-header
      data-first-view="status"
      title="Playground"
      i18n-title="@@gallery.playground.heading"
      [context]="lookName()"
      description="Choose the options of a component and try them; the address keeps the choices, so a link shows the same view."
      i18n-description="@@gallery.playground.description"
    >
      @if (phone()) {
        <button
          type="button"
          class="keanu-button keanu-button-primary"
          data-first-view="action"
          data-gallery-open="controls"
          (click)="openControls()"
          i18n="@@gallery.playground.options"
        >Options</button>
      }
    </keanu-page-header>
    <div class="gallery-playground">
      @if (!phone()) {
        <section class="gallery-playground-controls" aria-labelledby="options-heading">
          <h2 id="options-heading" i18n="@@gallery.playground.options">Options</h2>
          <gallery-controls />
        </section>
      }
      <div class="gallery-playground-main">
        <section class="gallery-playground-preview" aria-labelledby="preview-heading">
          <h2 id="preview-heading">
            <span i18n="@@gallery.playground.preview">Preview</span>: <span>{{ component() }}</span>
          </h2>
          <gallery-preview />
        </section>
        <section class="gallery-playground-code" aria-labelledby="code-heading" data-gallery="code">
          <h2 id="code-heading" i18n="@@gallery.playground.code">Code</h2>
          <pre><code>{{ state.code() }}</code></pre>
          <p class="gallery-copy">
            <keanu-copy-feedback
              [value]="state.code()"
              label="Copy the code"
              i18n-label="@@gallery.playground.copy"
              copiedMessage="Code copied"
              i18n-copiedMessage="@@gallery.playground.copied"
              manualMessage="Select the code and copy it."
              i18n-manualMessage="@@gallery.playground.manual"
            />
          </p>
        </section>
      </div>
    </div>
  `,
})
export class PlaygroundScreen {
  protected readonly state = inject(PlaygroundState);
  private readonly sheets = inject(KeanuSheets);
  protected readonly lookName = computed(() => lookName(this.state.look()));
  protected readonly component = computed(() => componentName(this.state.choice().component));
  protected readonly phone = toSignal(
    inject(BreakpointObserver)
      .observe(Breakpoints.XSmall)
      .pipe(map((state) => state.matches)),
    { initialValue: matchMedia(Breakpoints.XSmall).matches },
  );

  protected openControls(): void {
    this.sheets.openSideSheet(ControlsSheet, null);
  }
}
