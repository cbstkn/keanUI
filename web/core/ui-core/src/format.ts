/**
 * A date formatter for a locale: Italian as `05/10/2026` and `5 ott 2026, 00:30`,
 * other languages in their medium style (`5 Oct 2026`, `Oct 5, 2026, 10:00 AM`).
 */
export function dateFormatter(locale: string, withTime = false, timeZone?: string): Intl.DateTimeFormat {
  const italian = locale.toLowerCase().split('-')[0] === 'it';
  const options: Intl.DateTimeFormatOptions = italian
    ? withTime
      ? { day: 'numeric', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit' }
      : { day: '2-digit', month: '2-digit', year: 'numeric' }
    : withTime
      ? { dateStyle: 'medium', timeStyle: 'short' }
      : { dateStyle: 'medium' };
  return new Intl.DateTimeFormat(italian ? 'it-IT' : locale, timeZone ? { ...options, timeZone } : options);
}

/** Calendar days written without a time: `2026-10-05`. */
const DATE_ONLY = /^\d{4}-\d{2}-\d{2}$/;

/**
 * Format a value using its explicit zone, or UTC for a calendar day, or the application's zone for an instant.
 */
export function formatDate(
  value: string,
  locale: string,
  withTime: boolean,
  timeZone?: string,
  applicationZone?: string,
): string {
  const zone = timeZone ?? (DATE_ONLY.test(value) ? 'UTC' : applicationZone);
  return dateFormatter(locale, withTime, zone).format(new Date(value));
}

/** Someone the screen knows by id and name. */
export interface KnownPerson {
  readonly id: string;
  readonly name: string;
}

export function isUuid(value: string): boolean {
  return /^[\da-f]{8}-[\da-f]{4}-[\da-f]{4}-[\da-f]{4}-[\da-f]{12}$/i.test(value);
}

/** The labels of a reference that cannot be shown as it is. */
export type ReferenceLabel = 'keanu.format.missing' | 'keanu.format.unnamedUser' | 'keanu.format.unavailableName';

/** Resolve a reference while leaving its labels to the caller's localization. */
export function formatReference(
  value: string | null | undefined,
  person: KnownPerson | null | undefined,
  text: (id: ReferenceLabel) => string,
): string {
  if (!value) return text('keanu.format.missing');
  if (person?.id === value) return person.name;
  if (!isUuid(value)) return value;
  return text(person ? 'keanu.format.unnamedUser' : 'keanu.format.unavailableName');
}

/** A number as the language of the page writes it (`12.345` in Italian, `12,345` in English): counts, totals. */
export function formatNumber(locale: string, value: number): string {
  return new Intl.NumberFormat(locale).format(value);
}
