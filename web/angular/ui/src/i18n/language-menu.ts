import { CdkMenu, CdkMenuItemRadio, CdkMenuTrigger } from '@angular/cdk/menu';
import { Location } from '@angular/common';
import { booleanAttribute, ChangeDetectionStrategy, Component, computed, DestroyRef, inject, input, LOCALE_ID, signal } from '@angular/core';

import { KeanuIcon } from '../icon/icon';
import { KeanuTooltip } from '../variants/tooltip';
import { chosenIcons, KEANU_UI_OPTIONS, type Icons } from '../variants/variants';
import { KeanuFlag } from './flag';
import { KEANU_LANGUAGES, languageOf, type Language } from './languages';

/** The address of the same page in another language, from the path of the page under its base. */
export type LanguageHref = (language: Language, path: string) => string;

/** Each locale is its own build, served under `/<locale>/`. */
const BUILD_PER_LOCALE: LanguageHref = (language, path) => `/${language.locale}${path}`;

/**
 * The language menu: a button with the language icon and the code of the page's
 * language (its name too when `labelled`), opening a menu of every language by its
 * own name, with its flag. Another language links the same page in its build, a full
 * page load; the page's own language is checked and has no link, so choosing it only
 * closes the menu. A menu of the CDK: arrow keys, Escape, focus return.
 *
 * Variants: `[flags]="false"` leaves out the flags (a flag stands for a country, not a language);
 * `icons="none"` leaves out the language icon; `icons="only"` shows the icon alone, named "Language" and
 * the language's name for assistive technology, which a tooltip shows on hover and focus.
 */
@Component({
  selector: 'keanu-language-menu',
  host: { class: 'keanu-language-menu' },
  imports: [CdkMenuTrigger, CdkMenu, CdkMenuItemRadio, KeanuFlag, KeanuIcon, KeanuTooltip],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <button
      type="button"
      class="keanu-icon-button keanu-language-trigger"
      [cdkMenuTriggerFor]="menu"
      [keanuTooltip]="shown() === 'only' ? tooltip() : null"
    >
      <span class="keanu-visually-hidden" i18n="@@keanu.language.label">Language</span>&ngsp;
      @if (shown() !== 'none') {
        <keanu-icon name="language" />
      }
      @if (shown() === 'only') {
        <span class="keanu-visually-hidden" translate="no" [attr.lang]="current().locale">{{ current().nativeName }}</span>
      } @else if (labelled()) {
        <span class="keanu-language-value" translate="no" [attr.lang]="current().locale">{{ current().nativeName }}</span>
        <keanu-icon name="chevron-down" />
      } @else {
        <span class="keanu-language-code">{{ current().locale.toUpperCase() }}</span>
      }
    </button>
    <ng-template #menu>
      <!-- The menu opens at the end of the page, in the overlay: a navigation keeps it in a landmark. -->
      <nav aria-label="Language" i18n-aria-label="@@keanu.language.label">
        <div cdkMenu class="keanu-language-menu-panel">
          @for (language of languages(); track language.locale) {
            <a
              cdkMenuItemRadio
              class="keanu-language-option"
              [cdkMenuItemChecked]="language === current()"
              [attr.href]="language === current() ? null : address(language)"
              [attr.hreflang]="language.locale"
            >
              @if (flags()) {
                <keanu-flag [code]="language.flag" />
              }
              <span class="keanu-language-name" translate="no" [attr.lang]="language.locale">{{ language.nativeName }}</span>
              @if (language === current()) {
                <keanu-icon class="keanu-language-check" name="check" />
              }
            </a>
          }
        </div>
      </nav>
    </ng-template>
  `,
})
export class KeanuLanguageMenu {
  /** The languages offered; the ones the package ships unless the application narrows them. */
  readonly languages = input<readonly Language[]>(KEANU_LANGUAGES);
  /** Shows the name of the page's language beside the icon, where there is room. */
  readonly labelled = input(false, { transform: booleanAttribute });
  /** The address of the page in another language; `/<locale><path>` unless given. */
  readonly href = input<LanguageHref | undefined>(undefined);
  /** Draws the flag of each language before its name; off, the names alone. */
  readonly flags = input(true, { transform: booleanAttribute });
  /** The language icon before the language (`leading`, the default), left out (`none`), or alone (`only`). */
  readonly icons = input<Icons | undefined>(undefined);

  private readonly locale = inject(LOCALE_ID);
  private readonly location = inject(Location);
  /** The path of the page under its base, with its query and fragment. */
  private readonly path = signal(this.location.path(true));
  protected readonly current = computed(() => languageOf(this.locale, this.languages()));
  private readonly options = inject(KEANU_UI_OPTIONS);
  protected readonly shown = computed(() => chosenIcons(this.icons(), this.options, 'leading'));
  protected readonly tooltip = computed(() => `${$localize`:@@keanu.language.label:Language`}: ${this.current().nativeName}`);

  constructor() {
    const stop = this.location.onUrlChange(() => this.path.set(this.location.path(true)));
    inject(DestroyRef).onDestroy(stop);
  }

  protected address(language: Language): string {
    return (this.href() ?? BUILD_PER_LOCALE)(language, this.path());
  }
}
