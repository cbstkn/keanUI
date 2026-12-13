import { Location } from '@angular/common';
import { computed, inject, Injectable, LOCALE_ID, signal } from '@angular/core';

import { applyLook, type BrandId, CURRENT_LOOK, type Theme } from '../look';
import type { Density } from '@keanui/design';
import type { Width } from '@keanui/ui';

import { codeOf } from './code';
import { type Choice, choiceQuery, type ComponentId, type OptionKey, readChoice, valueOf, withComponent } from './options';

/**
 * The choices of the playground, shared by the controls (in the page, or in a bottom sheet on a phone) and the
 * preview. Each choice applies at once and replaces the address, so the address always reproduces the view: in
 * another language too, since the language menus link the same path and query.
 */
@Injectable({ providedIn: 'root' })
export class PlaygroundState {
  private readonly location = inject(Location);
  private readonly locale = inject(LOCALE_ID);
  readonly look = inject(CURRENT_LOOK);
  readonly choice = signal<Choice>(readChoice(globalThis.location.search));
  readonly code = computed(() => codeOf(this.choice()));
  /**
   * The width and the density of the floating messages, when they are the component tried. The frame holds them,
   * outside the screen, where an application places them.
   */
  readonly messages = computed(() => {
    const choice = this.choice();
    if (choice.component !== 'messages') return { width: undefined, density: undefined };
    const density = valueOf(choice, 'density');
    return {
      width: valueOf(choice, 'width') as Width,
      density: density === 'brand' ? undefined : (density as Density),
    };
  });

  choose(component: ComponentId): void {
    this.choice.set(withComponent(this.choice(), component));
    this.write();
  }

  set(key: OptionKey, value: string): void {
    const choice = this.choice();
    this.choice.set({ ...choice, values: { ...choice.values, [key]: value } });
    this.write();
  }

  setLook(brand: BrandId, theme: Theme): void {
    this.look.update((look) => ({ ...look, brand, theme }));
    applyLook(document.documentElement, this.look());
    this.write();
  }

  /** The address of this view in a language: the same path and query under that language's build. */
  address(locale: string): string {
    return `/${locale}/playground${this.search()}`;
  }

  /** Whether the page is in this language. */
  isCurrent(locale: string): boolean {
    return this.locale.split('-')[0] === locale;
  }

  private search(): string {
    const query = new URLSearchParams(choiceQuery(this.choice()));
    const { brand, theme, style } = this.look();
    if (brand !== 'default') query.set('brand', brand);
    if (theme !== 'device') query.set('theme', theme);
    if (style !== 'classic') query.set('style', style);
    return `?${query.toString()}`;
  }

  private write(): void {
    this.location.replaceState('/playground', this.search().slice(1));
  }
}
