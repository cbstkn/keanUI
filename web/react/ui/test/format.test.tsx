// The formats and the languages, ported from web/angular/ui/src/format/*.spec.ts and i18n/languages.ts: the same
// tables, with the React components in place of the pipes.
import { screen } from '@testing-library/react';
import * as core from '@keanui/ui-core';
import { afterEach, describe, expect, it } from 'vitest';

import { dateFormatter } from '../src/format/date.ts';
import { DateText } from '../src/format/date-text.tsx';
import { displayReference, isUuid } from '../src/format/reference.ts';
import { ReferenceText } from '../src/format/reference-text.tsx';
import { KEANU_LANGUAGES, languageOf } from '../src/i18n/languages.ts';
import { clearOverlays, renderWithUi } from '../src/testing/index.ts';

/** The Italian texts, from the catalogue of @keanui/ui-core. */
const italian = core.CATALOGUES.it.translations;

afterEach(clearOverlays);

it('uses the framework-free date formatter', () => {
  expect(core).toHaveProperty('dateFormatter', dateFormatter);
});

it('uses the framework-free UUID recognizer', () => {
  expect(core).toHaveProperty('isUuid', isUuid);
});

describe('dateFormatter', () => {
  it('writes an Italian instant as day, short month, year and time, in the zone it is given', () => {
    const format = dateFormatter('it', true, 'Europe/Rome');
    expect(format.format(new Date('2026-11-30T21:01:17.396431Z'))).toBe('30 nov 2026, 22:01');
    // The summer offset moves the calendar day too.
    expect(format.format(new Date('2026-06-30T22:15:00Z'))).toBe('1 lug 2026, 00:15');
  });

  it('writes an Italian date as two-digit day and month', () => {
    expect(dateFormatter('it-IT', false, 'UTC').format(new Date('2026-10-05T10:00:00Z'))).toBe('05/10/2026');
  });

  it('writes other languages in their own medium style', () => {
    expect(dateFormatter('en-GB', false, 'UTC').format(new Date('2026-10-05T10:00:00Z'))).toBe('5 Oct 2026');
    // ICU puts a narrow no-break space before AM.
    expect(dateFormatter('en-US', true, 'UTC').format(new Date('2026-10-05T10:00:00Z'))).toMatch(/^Oct 5, 2026, 10:00\sAM$/);
  });

  it("takes the device's zone without one", () => {
    expect(dateFormatter('en').resolvedOptions().timeZone).toBe(new Intl.DateTimeFormat().resolvedOptions().timeZone);
  });
});

describe('DateText', () => {
  const text = () => document.body.textContent;

  it('shows an instant on the calendar day of the zone the application names, and a date-only value as it is', () => {
    const { rerender } = renderWithUi(<DateText value="2026-10-05T22:30:00Z" />, { locale: 'it', timeZone: 'Europe/Rome' });
    expect(text()).toBe('06/10/2026');
    rerender(<DateText value="2026-10-05T22:30:00Z" withTime />);
    expect(text()).toBe('6 ott 2026, 00:30');
    // A date without a time is a day on the calendar: no zone moves it.
    rerender(<DateText value="2026-10-05" />);
    expect(text()).toBe('05/10/2026');
  });

  it('takes a zone for one value over the zone of the application', () => {
    renderWithUi(<DateText value="2026-11-30T21:01:00Z" withTime timeZone="UTC" />, { locale: 'it', timeZone: 'Europe/Rome' });
    expect(text()).toBe('30 nov 2026, 21:01');
  });

  it('says that a missing date is not available, in the language of its tree', () => {
    const { rerender } = renderWithUi(<DateText value={null} />);
    expect(text()).toBe('n/a');
    rerender(<DateText value="" />);
    expect(text()).toBe('n/a');
    renderWithUi(<DateText value={undefined} />, { locale: 'it' });
    expect(screen.getByText(italian['keanu.format.missing'])).toBeTruthy();
  });

  it('is text: no element of its own', () => {
    const { container } = renderWithUi(<DateText value="2026-10-05" />);
    expect(container.childNodes).toHaveLength(1);
    expect(container.firstChild?.nodeType).toBe(Node.TEXT_NODE);
  });
});

const id = '3f2b8c1e-9a4d-4f6b-8e2a-1c5d7e9f0a3b';

describe('isUuid', () => {
  it('recognises a UUID in either case, and nothing else', () => {
    expect(isUuid(id)).toBe(true);
    expect(isUuid(id.toUpperCase())).toBe(true);
    expect(isUuid('not-a-uuid')).toBe(false);
    expect(isUuid(id + '0')).toBe(false);
  });
});

describe('displayReference', () => {
  it('shows the name of the person it knows', () => {
    expect(displayReference(id, { id, name: 'Sample User' })).toBe('Sample User');
  });

  it('shows a readable reference as it is', () => {
    expect(displayReference('ORD-2026-0042')).toBe('ORD-2026-0042');
  });

  it('never shows a bare internal identifier', () => {
    expect(displayReference(id)).toBe('Name not available');
    expect(displayReference(id, { id: 'another', name: 'Sample User' })).toBe('A user');
  });

  it('says that a missing reference is not available', () => {
    expect(displayReference(null)).toBe('n/a');
    expect(displayReference(undefined)).toBe('n/a');
  });

  it('speaks the language it is asked for, with the words the application gives', () => {
    expect(displayReference(null, null, 'it')).toBe(italian['keanu.format.missing']);
    expect(displayReference(id, null, 'it')).toBe(italian['keanu.format.unavailableName']);
    expect(displayReference(id, { id: 'x', name: 'y' }, 'en', { 'keanu.format.unnamedUser': 'Someone' })).toBe('Someone');
  });
});

describe('ReferenceText', () => {
  it('is displayReference as text, in the language of its tree', () => {
    const { container, rerender } = renderWithUi(<ReferenceText value={id} person={{ id, name: 'Sample User' }} />);
    expect(container.textContent).toBe('Sample User');
    rerender(<ReferenceText value={id} />);
    expect(container.textContent).toBe('Name not available');
    renderWithUi(<ReferenceText value={id} person={{ id: 'x', name: 'y' }} />, { locale: 'it' });
    expect(screen.getByText(italian['keanu.format.unnamedUser'])).toBeTruthy();
  });
});

describe('the languages', () => {
  it('are Italian and English, each with its own name and flag, in the order a menu lists them', () => {
    expect(KEANU_LANGUAGES).toEqual([
      { locale: 'it', nativeName: 'Italiano', flag: 'it' },
      { locale: 'en', nativeName: 'English', flag: 'gb' },
    ]);
  });

  it('give the language of a build from its locale, the first of the list otherwise', () => {
    expect(languageOf('en-GB').locale).toBe('en');
    expect(languageOf('IT').locale).toBe('it');
    expect(languageOf('de').locale).toBe('it');
    const own = [{ locale: 'en', nativeName: 'English', flag: 'gb' }] as const;
    expect(languageOf('fr', own).locale).toBe('en');
    expect(languageOf('fr', []).locale).toBe('it');
  });
});
