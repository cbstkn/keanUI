import en from './i18n/messages.en.json' with { type: 'json' };
import it from './i18n/messages.it.json' with { type: 'json' };

export type HomeMessageId = keyof typeof en;
type MessageKey<Id extends HomeMessageId = HomeMessageId> = Id extends `keanu.home.${infer Key}` ? Key : never;

export function homeLabels(locale: string): (key: MessageKey) => string {
  const catalogue: Record<HomeMessageId, string> = locale.toLowerCase().split('-')[0] === 'it' ? it : en;
  return (key) => catalogue[`keanu.home.${key}`];
}
