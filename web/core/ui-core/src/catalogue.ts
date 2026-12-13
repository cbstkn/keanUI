/**
 * The texts of the components, in the catalogues both adapters read: ids `keanu.<part>.<text>`, English the source
 * language, Italian with the same messages and placeholders (`{$COUNT}`). Angular compiles them in through
 * `$localize`; an adapter without a compiler of its own formats them with `message()`, through `Intl` only.
 */
import english from '../i18n/messages.en.json' with { type: 'json' };
import italian from '../i18n/messages.it.json' with { type: 'json' };

/** The id of every text of the components. */
export type MessageId = keyof typeof english.translations;

/** A catalogue as the files hold it, and as Angular's `loadTranslations` reads its `translations`. */
export interface Catalogue {
  readonly locale: string;
  readonly translations: Readonly<Record<MessageId, string>>;
}

/** The catalogues the package ships, by language. */
export const CATALOGUES: Readonly<Record<'en' | 'it', Catalogue>> = { en: english, it: italian };

/** Every message id, in the order of the source catalogue. */
export const MESSAGE_IDS = Object.keys(english.translations) as readonly MessageId[];

/** The language of a locale the package has a catalogue for: `it-IT` is Italian; anything unknown is English. */
export function catalogueLanguage(locale: string): 'en' | 'it' {
  return locale.toLowerCase().split(/[-_]/)[0] === 'it' ? 'it' : 'en';
}

/**
 * A text of the components in a locale, its placeholders filled: numbers in the locale's digits and separators,
 * anything else as it is. `overrides` are an application's own words for some ids (a brand's tone of voice). A
 * placeholder without a value stays as it is written, so a missing value shows in a test instead of vanishing.
 */
export function message(
  id: MessageId,
  values: Readonly<Record<string, string | number>> = {},
  locale = 'en',
  overrides: Partial<Readonly<Record<MessageId, string>>> = {},
): string {
  const text = overrides[id] ?? CATALOGUES[catalogueLanguage(locale)].translations[id];
  // A platform's locale (it_IT) is a language tag to Intl once its underscores are hyphens.
  const numbers = new Intl.NumberFormat(locale.replaceAll('_', '-'));
  return text.replace(/\{\$(\w+)\}/g, (placeholder, name: string) => {
    const value = values[name];
    if (value === undefined) return placeholder;
    return typeof value === 'number' ? numbers.format(value) : value;
  });
}
