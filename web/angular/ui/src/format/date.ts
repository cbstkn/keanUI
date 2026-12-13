import { inject, InjectionToken, LOCALE_ID, Pipe, type PipeTransform } from '@angular/core';
import { formatDate } from '@keanui/ui-core';

export { dateFormatter } from '@keanui/ui-core';

/**
 * The time zone instants are shown in (an IANA name, `Europe/Rome`); without it, the
 * zone of the reader's device. Date-only values are calendar days and never move.
 */
export const KEANU_TIME_ZONE = new InjectionToken<string | undefined>('KEANU_TIME_ZONE', { factory: () => undefined });

/**
 * A date or an instant in the locale of the page: `{{ value | keanuDate }}`, with the
 * time `{{ value | keanuDate: true }}`. "n/a" for a missing value.
 */
@Pipe({ name: 'keanuDate' })
export class KeanuDatePipe implements PipeTransform {
  private readonly locale = inject(LOCALE_ID);
  private readonly zone = inject(KEANU_TIME_ZONE);

  transform(value: string | null | undefined, withTime = false, timeZone?: string): string {
    if (!value) return $localize`:@@keanu.format.missing:n/a`;
    return formatDate(value, this.locale, withTime, timeZone, this.zone);
  }
}
