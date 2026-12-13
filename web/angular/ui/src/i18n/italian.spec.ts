// The package's Italian catalogue, loaded as an application loads it at run time
// (loadTranslations) before any component renders: a file of its own, because a
// rendered template keeps the words it was first rendered with.
import { Component, LOCALE_ID, signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { clearTranslations, loadTranslations } from '@angular/localize';

import catalogue from '@keanui/ui-core/i18n/messages.it.json';
import { KeanuCountdown } from '../feedback/countdown';
import { KeanuNotice } from '../feedback/notice';
import { displayReference } from '../format/reference';
import { KeanuPager } from '../pagination/pager';
import { KeanuEmptyState } from '../states/empty-state';
import { KeanuLanguageMenu } from './language-menu';

const text = catalogue.translations;
/** The Italian text of a message, its placeholders filled in. */
function italian(id: keyof typeof text, values: Record<string, string> = {}): string {
  return text[id].replace(/\{\$(\w+)\}/g, (_: string, name: string) => values[name] ?? '');
}

let warnings: ReturnType<typeof vi.spyOn>;
beforeAll(() => loadTranslations(text));
afterAll(() => clearTranslations());
// $localize warns, and falls back to the English source, for a message it cannot translate.
beforeEach(() => (warnings = vi.spyOn(console, 'warn')));
afterEach(() => expect(warnings).not.toHaveBeenCalled());

@Component({
  imports: [KeanuPager, KeanuEmptyState, KeanuNotice, KeanuCountdown, KeanuLanguageMenu],
  template: `
    <keanu-pager label="-" [(page)]="page" [(size)]="size" [total]="143" [sizes]="[10, 25]" />
    <keanu-empty-state kind="filtered-empty" />
    <keanu-notice tone="error" message="-" code="S-1" dismissible />
    <keanu-countdown [deadline]="deadline" />
    <keanu-language-menu />
  `,
})
class Host {
  readonly page = signal(1);
  readonly size = signal(25);
  readonly deadline = Date.now() + 5000;
}

it('speaks Italian with the Italian catalogue', () => {
  TestBed.configureTestingModule({ providers: [{ provide: LOCALE_ID, useValue: 'it' }] });
  const fixture = TestBed.createComponent(Host);
  fixture.detectChanges();
  const root = fixture.nativeElement as HTMLElement;
  const read = (selector: string) => root.querySelector(selector)?.textContent?.replace(/\s+/g, ' ').trim();

  expect(read('keanu-pager .keanu-pager-range')).toBe(italian('keanu.pager.range', { first: '26', last: '50', total: '143' }));
  expect(root.querySelector('[data-pager=next]')?.getAttribute('aria-label')).toBe(italian('keanu.pager.next'));
  expect(read('keanu-pager .keanu-pager-of')).toBe(italian('keanu.pager.of', { COUNT: '6' }));
  expect(read('keanu-empty-state h2')).toBe(italian('keanu.empty.filtered.title'));
  expect(root.querySelector('.keanu-notice-close')?.getAttribute('aria-label')).toBe(italian('keanu.notice.close'));
  expect(read('.keanu-support-code-label')).toBe(italian('keanu.supportCode.label'));
  expect(read('keanu-countdown [role=timer]')).toBe(italian('keanu.countdown.wait', { SECONDS: '5' }));
  expect(read('keanu-language-menu .keanu-visually-hidden')).toBe(italian('keanu.language.label'));
  expect(displayReference(null)).toBe(italian('keanu.format.missing'));
});
