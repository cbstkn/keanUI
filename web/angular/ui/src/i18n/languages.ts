import type { FlagCode } from './flag';

/** A language an application is built in; each build is served under its own path. */
export interface Language {
  /** The locale id of the build: `it`, `en`. */
  readonly locale: string;
  /** The language's own name: what a reader of that language looks for, whatever the page's language. */
  readonly nativeName: string;
  /** The flag shown beside the name: decoration, never the only label. */
  readonly flag: FlagCode;
}

const ITALIAN: Language = { locale: 'it', nativeName: 'Italiano', flag: 'it' };
const ENGLISH: Language = { locale: 'en', nativeName: 'English', flag: 'gb' };

/** The languages the package has texts for (i18n/messages.<locale>.json), in the order a menu lists them. */
export const KEANU_LANGUAGES: readonly Language[] = [ITALIAN, ENGLISH];

/** The language of a build from its `LOCALE_ID` (`it`, `en-GB`); the first of the list otherwise. */
export function languageOf(localeId: string, languages: readonly Language[] = KEANU_LANGUAGES): Language {
  const code = localeId.toLowerCase().split('-')[0];
  return languages.find((language) => language.locale === code) ?? languages[0] ?? ITALIAN;
}
