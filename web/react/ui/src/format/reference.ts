import { formatReference, message, type KnownPerson, type MessageId } from '@keanui/ui-core';

export { isUuid, type KnownPerson } from '@keanui/ui-core';

/**
 * A reference as a reader can take it: the name of the person it knows, a readable reference as it is, and never a
 * bare internal identifier (a UUID): "A user" when it is someone else, "Name not available" otherwise. Keep the
 * original value for links, actions and what support copies.
 */
export function displayReference(
  value: string | null | undefined,
  person?: KnownPerson | null,
  locale = 'en',
  messages: Partial<Readonly<Record<MessageId, string>>> = {},
): string {
  return formatReference(value, person, (id) => message(id, {}, locale, messages));
}
