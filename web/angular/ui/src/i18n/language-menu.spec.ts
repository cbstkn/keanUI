import { Location } from '@angular/common';
import { ApplicationRef, Component, LOCALE_ID, signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';

import type { Icons } from '../variants/variants';
import { KeanuFlag } from './flag';
import { KeanuLanguageMenu } from './language-menu';
import { KEANU_LANGUAGES, languageOf, type Language } from './languages';

describe('the languages the package ships', () => {
  it('are Italian and English, each named in its own language, with a flag', () => {
    expect(KEANU_LANGUAGES.map((language) => [language.locale, language.nativeName, language.flag])).toEqual([
      ['it', 'Italiano', 'it'],
      ['en', 'English', 'gb'],
    ]);
  });

  it('give the language of a build from its locale id, the first one otherwise', () => {
    expect(languageOf('en-GB').locale).toBe('en');
    expect(languageOf('it').locale).toBe('it');
    expect(languageOf('fr').locale).toBe('it');
  });
});

describe('KeanuFlag', () => {
  @Component({ imports: [KeanuFlag], template: `<keanu-flag code="it" /><keanu-flag code="gb" />` })
  class Host {}

  it('draws a round flag for each language shipped, as decoration', () => {
    const fixture = TestBed.createComponent(Host);
    fixture.detectChanges();
    const flags = [...(fixture.nativeElement as HTMLElement).querySelectorAll('keanu-flag')];
    expect(flags.map((flag) => flag.getAttribute('data-flag'))).toEqual(['it', 'gb']);
    expect(flags.every((flag) => flag.getAttribute('aria-hidden') === 'true')).toBe(true);
    expect(flags.every((flag) => flag.querySelector('svg circle, svg clipPath'))).toBe(true);
  });
});

describe('KeanuLanguageMenu', () => {
  @Component({
    imports: [KeanuLanguageMenu],
    template: `<keanu-language-menu [labelled]="labelled()" [href]="href()" [icons]="icons()" [flags]="flags()" />`,
  })
  class Host {
    readonly labelled = signal(false);
    readonly flags = signal(true);
    readonly icons = signal<Icons | undefined>(undefined);
    readonly href = signal<((language: Language, path: string) => string) | undefined>(undefined);
  }

  const urlChanges: ((url: string) => void)[] = [];
  function render(locale = 'en') {
    let path = '/projects?page=2';
    urlChanges.length = 0;
    TestBed.configureTestingModule({
      providers: [
        { provide: LOCALE_ID, useValue: locale },
        {
          provide: Location,
          useValue: {
            path: () => path,
            onUrlChange: (listener: (url: string) => void) => {
              urlChanges.push(listener);
              return () => undefined;
            },
          },
        },
      ],
    });
    const fixture = TestBed.createComponent(Host);
    fixture.detectChanges();
    const root = fixture.nativeElement as HTMLElement;
    const trigger = root.querySelector<HTMLButtonElement>('button')!;
    return {
      fixture,
      root,
      trigger,
      navigate(next: string) {
        path = next;
        urlChanges.forEach((listener) => listener(next));
        fixture.detectChanges();
      },
      async open() {
        trigger.click();
        fixture.detectChanges();
        await TestBed.inject(ApplicationRef).whenStable();
        return [...document.querySelectorAll<HTMLAnchorElement>('.keanu-language-menu-panel a')];
      },
    };
  }

  afterEach(() => document.querySelectorAll('.cdk-overlay-container').forEach((c) => (c.innerHTML = '')));

  it('is a button named "Language" that shows the code of the page’s language and opens a menu', () => {
    const { trigger } = render();
    expect(trigger.querySelector('.keanu-visually-hidden')?.textContent?.trim()).toBe('Language');
    expect(trigger.querySelector('.keanu-language-code')?.textContent?.trim()).toBe('EN');
    expect(trigger.getAttribute('aria-haspopup')).toBe('menu');
  });

  it('offers every language by its own name, checks the page’s, and links the others to the same page', async () => {
    const view = render();
    const items = await view.open();
    expect(items.map((item) => item.getAttribute('role'))).toEqual(['menuitemradio', 'menuitemradio']);
    expect(items.map((item) => item.getAttribute('aria-checked'))).toEqual(['false', 'true']);
    expect(items.map((item) => item.textContent?.trim())).toEqual(['Italiano', 'English']);
    const names = items.map((item) => item.querySelector('.keanu-language-name')!);
    expect(names.map((name) => [name.getAttribute('lang'), name.getAttribute('translate')])).toEqual([
      ['it', 'no'],
      ['en', 'no'],
    ]);
    // Each locale is its own build: another language is a page load, not a route.
    expect([items[0]!.getAttribute('href'), items[0]!.getAttribute('hreflang')]).toEqual(['/it/projects?page=2', 'it']);
    // The page's own language has no link: choosing it only closes the menu.
    expect(items[1]!.hasAttribute('href')).toBe(false);
    expect(items[1]!.querySelector('.keanu-language-check')).not.toBeNull();
    expect(items.every((item) => item.querySelector('keanu-flag[aria-hidden=true]'))).toBe(true);
  });

  it('opens as a navigation named "Language", so the menu, drawn at the end of the page, is in a landmark', async () => {
    const items = await render().open();
    const landmark = items[0]!.closest('nav');
    expect(landmark?.getAttribute('aria-label')).toBe('Language');
    expect(landmark?.querySelector('[role=menu]')?.contains(items[1]!)).toBe(true);
  });

  it('follows the page the reader moves to', async () => {
    const view = render('it');
    view.navigate('/settings');
    const items = await view.open();
    expect(items[1]!.getAttribute('href')).toBe('/en/settings');
    expect(items[0]!.hasAttribute('href')).toBe(false);
  });

  it('shows the name of the language beside its icon when labelled', () => {
    const view = render();
    view.fixture.componentInstance.labelled.set(true);
    view.fixture.detectChanges();
    expect(view.trigger.querySelector('.keanu-language-value')?.textContent?.trim()).toBe('English');
  });

  it('leads with the language icon by default, drops it with icons="none"', () => {
    const view = render();
    expect(view.trigger.querySelector('svg')?.getAttribute('data-icon')).toBe('language');
    view.fixture.componentInstance.icons.set('none');
    view.fixture.detectChanges();
    expect(view.trigger.querySelector('svg[data-icon=language]')).toBeNull();
    expect(view.trigger.querySelector('.keanu-language-code')?.textContent?.trim()).toBe('EN');
    expect(view.trigger.textContent?.replace(/\s+/g, ' ').trim()).toBe('Language EN');
  });

  it('shows only the icon with icons="only", named by the language, which a tooltip shows on focus', async () => {
    const view = render();
    view.fixture.componentInstance.icons.set('only');
    view.fixture.componentInstance.labelled.set(true);
    view.fixture.detectChanges();
    expect(view.trigger.querySelector('svg')?.getAttribute('data-icon')).toBe('language');
    expect(view.trigger.querySelector('.keanu-language-value')).toBeNull();
    const hidden = [...view.trigger.querySelectorAll('.keanu-visually-hidden')].map((part) => part.textContent?.trim());
    expect(hidden).toEqual(['Language', 'English']);
    document.body.dispatchEvent(new KeyboardEvent('keydown', { key: 'Tab', bubbles: true }));
    view.trigger.focus();
    await TestBed.inject(ApplicationRef).whenStable();
    expect(document.querySelector('.keanu-tooltip')?.textContent?.trim()).toBe('Language: English');
  });

  it('leaves out the flags with flags off, and keeps every language by its name', async () => {
    const view = render();
    view.fixture.componentInstance.flags.set(false);
    view.fixture.detectChanges();
    const items = await view.open();
    expect(items.map((item) => item.querySelector('keanu-flag'))).toEqual([null, null]);
    expect(items.map((item) => item.textContent?.trim())).toEqual(['Italiano', 'English']);
    expect(items[1]!.querySelector('.keanu-language-check')).not.toBeNull();
  });

  it('takes the address of each language from the application when it builds them otherwise', async () => {
    const view = render();
    view.fixture.componentInstance.href.set((language, path) => `https://${language.locale}.example.com${path}`);
    view.fixture.detectChanges();
    const items = await view.open();
    expect(items[0]!.getAttribute('href')).toBe('https://it.example.com/projects?page=2');
  });
});
