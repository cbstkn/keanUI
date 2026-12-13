import { ChangeDetectionStrategy, Component, computed, inject } from '@angular/core';
import { KEANU_LANGUAGES } from '@keanui/ui';

import { brandName, BRANDS, type BrandId, type Theme, THEMES, themeName } from '../look';
import { COMPONENTS, type ComponentId, componentName, CONTROLS, type OptionKey, optionName, valueName, valueOf } from './options';
import { PlaygroundState } from './state';

/**
 * The controls of the playground: the component, each of its options, then the brand, the appearance and the
 * language. A list for each, which changes the preview as soon as a value is chosen; the language is a link, since
 * each language is its own build.
 */
@Component({
  selector: 'gallery-controls',
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="gallery-controls" data-gallery="controls">
      <label class="keanu-field gallery-control-wide">
        <span class="keanu-field-label" i18n="@@gallery.playground.component">Component</span>
        <select class="keanu-select" data-control="component" (change)="choose($event)">
          @for (id of components; track id) {
            <option [value]="id" [selected]="id === state.choice().component">{{ componentName(id) }}</option>
          }
        </select>
      </label>
      @for (control of controls(); track control[0]) {
        <label class="keanu-field">
          <span class="keanu-field-label">{{ optionName(control[0]) }}</span>
          <select class="keanu-select" [attr.data-control]="control[0]" (change)="set(control[0], $event)">
            @for (value of control[1]; track value) {
              <option [value]="value" [selected]="value === valueOf(state.choice(), control[0])">{{ valueName(control[0], value) }}</option>
            }
          </select>
        </label>
      }
      <label class="keanu-field">
        <span class="keanu-field-label" i18n="@@gallery.overview.brand">Brand</span>
        <select class="keanu-select" data-control="brand" (change)="brand($event)">
          @for (brand of brands; track brand.id) {
            <option [value]="brand.id" [selected]="brand.id === state.look().brand">{{ brandName(brand.id) }}</option>
          }
        </select>
      </label>
      <label class="keanu-field">
        <span class="keanu-field-label" i18n="@@gallery.overview.theme">Appearance</span>
        <select class="keanu-select" data-control="theme" (change)="theme($event)">
          @for (theme of themes; track theme) {
            <option [value]="theme" [selected]="theme === state.look().theme">{{ themeName(theme) }}</option>
          }
        </select>
      </label>
      <div class="keanu-field gallery-control-wide" role="group" aria-labelledby="playground-language" data-gallery="languages">
        <span id="playground-language" class="keanu-field-label" i18n="@@gallery.playground.language">Language</span>
        <ul class="gallery-choices">
          @for (language of languages; track language.locale) {
            <li>
              <a
                class="keanu-button keanu-chip"
                [href]="state.address(language.locale)"
                [attr.hreflang]="language.locale"
                [attr.lang]="language.locale"
                [attr.aria-current]="state.isCurrent(language.locale) ? 'true' : null"
                translate="no"
                >{{ language.nativeName }}</a
              >
            </li>
          }
        </ul>
      </div>
    </div>
  `,
})
export class PlaygroundControls {
  protected readonly state = inject(PlaygroundState);
  protected readonly components = COMPONENTS;
  protected readonly controls = computed(() => CONTROLS[this.state.choice().component]);
  protected readonly brands = BRANDS;
  protected readonly themes = THEMES;
  protected readonly languages = KEANU_LANGUAGES;
  protected readonly componentName = componentName;
  protected readonly optionName = optionName;
  protected readonly valueName = valueName;
  protected readonly valueOf = valueOf;
  protected readonly themeName = themeName;
  protected readonly brandName = brandName;

  protected choose(event: Event): void {
    this.state.choose((event.target as HTMLSelectElement).value as ComponentId);
  }

  protected set(key: OptionKey, event: Event): void {
    this.state.set(key, (event.target as HTMLSelectElement).value);
  }

  protected brand(event: Event): void {
    this.state.setLook((event.target as HTMLSelectElement).value as BrandId, this.state.look().theme);
  }

  protected theme(event: Event): void {
    this.state.setLook(this.state.look().brand, (event.target as HTMLSelectElement).value as Theme);
  }
}
