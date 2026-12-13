/**
 * The texts of the agent components, in the catalogues both adapters read: ids `keanu.agent<Component>.<text>`,
 * English the source language, Italian with the same ids and placeholders (`{$NAME}`). Angular compiles them in
 * through `$localize`; an adapter without a compiler of its own formats them with `agentMessage()`, through `Intl`
 * only. Nothing here touches the DOM.
 */
import english from '../i18n/messages.en.json' with { type: 'json' };
import italian from '../i18n/messages.it.json' with { type: 'json' };

/** The id of every text of the agent components. */
export type AgentMessageId = keyof typeof english.translations;

/** A catalogue as the files hold it, and as Angular's `loadTranslations` reads its `translations`. */
export interface AgentCatalogue {
  readonly locale: string;
  readonly translations: Readonly<Record<AgentMessageId, string>>;
}

/** The catalogues the package ships, by language. */
export const AGENT_CATALOGUES: Readonly<Record<'en' | 'it', AgentCatalogue>> = { en: english, it: italian };

/** The language of a locale the package has a catalogue for: `it-IT` and `it_IT` are Italian; anything else is English. */
function language(locale: string): 'en' | 'it' {
  return locale.toLowerCase().split(/[-_]/)[0] === 'it' ? 'it' : 'en';
}

/**
 * A text of the agent components in a locale, its placeholders filled: numbers in the locale's digits and separators,
 * anything else as it is, and never expanded again. A placeholder without a value stays as it is written, so a
 * missing value shows in a test instead of vanishing.
 */
export function agentMessage(id: AgentMessageId, values: Readonly<Record<string, string | number>> = {}, locale = 'en'): string {
  const text = AGENT_CATALOGUES[language(locale)].translations[id];
  const numbers = new Intl.NumberFormat(locale.replaceAll('_', '-'));
  return text.replace(/\{\$(\w+)\}/g, (placeholder, name: string) => {
    const value = values[name];
    if (value === undefined) return placeholder;
    return typeof value === 'number' ? numbers.format(value) : value;
  });
}
