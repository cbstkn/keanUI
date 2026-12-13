import { LOCALE_ID } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import * as core from '@keanui/ui-core';

import { dateFormatter, KEANU_TIME_ZONE, KeanuDatePipe } from './date';

it('uses the framework-free date formatter', () => {
  expect(core).toHaveProperty('dateFormatter', dateFormatter);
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
});

describe('KeanuDatePipe', () => {
  function pipe(locale: string, zone?: string) {
    TestBed.configureTestingModule({
      providers: [
        KeanuDatePipe,
        { provide: LOCALE_ID, useValue: locale },
        ...(zone ? [{ provide: KEANU_TIME_ZONE, useValue: zone }] : []),
      ],
    });
    return TestBed.inject(KeanuDatePipe);
  }

  it('shows an instant on the calendar day of the zone the application names, and a date-only value as it is', () => {
    const format = pipe('it', 'Europe/Rome');
    expect(format.transform('2026-10-05T22:30:00Z')).toBe('06/10/2026');
    expect(format.transform('2026-10-05T22:30:00Z', true)).toBe('6 ott 2026, 00:30');
    // A date without a time is a day on the calendar: no zone moves it.
    expect(format.transform('2026-10-05')).toBe('05/10/2026');
  });

  it('takes a zone for one value over the zone of the application', () => {
    expect(pipe('it', 'Europe/Rome').transform('2026-11-30T21:01:00Z', true, 'UTC')).toBe('30 nov 2026, 21:01');
  });

  it('says that a missing date is not available', () => {
    const format = pipe('en');
    expect(format.transform(null)).toBe('n/a');
    expect(format.transform('')).toBe('n/a');
  });
});
