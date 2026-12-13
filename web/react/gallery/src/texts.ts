/**
 * The gallery's own texts, in the language of the build (`--mode en` or `it`): the Angular gallery's texts under the
 * same ids, English as its extraction gives them (scripts/texts.mjs) and Italian from its catalogue, read as it is.
 * A text names a value as `{$NAME}`, as Angular's catalogues do. The texts of the components come from @keanui/ui-core.
 */
import italian from '../../../angular/gallery/src/i18n/messages.it.json' with { type: 'json' };
import english from './i18n/messages.en.json' with { type: 'json' };

/** The language of this build. */
export const LOCALE: 'en' | 'it' = import.meta.env?.MODE === 'it' ? 'it' : 'en';

export type TextId = keyof typeof english.translations;

const CATALOGUE: Readonly<Record<TextId, string>> = LOCALE === 'it' ? italian.translations : english.translations;

/** A text of the gallery in the language of the page, with its values in place. */
export function t(id: TextId, values: Readonly<Record<string, string | number>> = {}): string {
  return CATALOGUE[id].replace(/\{\$(\w+)\}/g, (_, name: string) => String(values[name] ?? ''));
}

/** Whether an id is a text of the gallery. */
export function isText(id: string): id is TextId {
  return Object.hasOwn(CATALOGUE, id);
}
