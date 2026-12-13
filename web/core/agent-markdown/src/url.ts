// Addresses from a model are untrusted. They are parsed with the URL standard,
// never matched as text: a link is an absolute https or mailto address without
// credentials; an image is an https address under an allow-listed origin and
// folder. What comes out is the parser's normalised address.
import type { RenderPolicy } from './policy.ts';
import { NO_RULES_OFF, type RulesOff } from './rules.ts';

export interface CheckedLink {
  readonly href: string;
  /** The host as the parser reads it (punycode for other scripts); empty for mailto. */
  readonly host: string;
  /** False only when an allow-listed prefix of the policy matches. */
  readonly external: boolean;
}

const SAFE_PROTOCOLS: readonly string[] = ['https:', 'mailto:'];
// An encoded slash or backslash could climb out of a folder on a server that decodes it.
const ENCODED_SEPARATOR = /%2f|%5c/i;

function absolute(address: string): URL | null {
  try {
    return new URL(address);
  } catch {
    return null;
  }
}

const hasCredentials = (url: URL) => url.username !== '' || url.password !== '';

/** A prefix as the policy allows it: an https origin with a folder path, nothing more. */
export function parsePrefix(prefix: string): URL | null {
  const url = typeof prefix === 'string' ? absolute(prefix) : null;
  if (url === null || url.protocol !== 'https:' || hasCredentials(url) || url.search !== '' || url.hash !== '') return null;
  return url.pathname.endsWith('/') && !ENCODED_SEPARATOR.test(url.pathname) ? url : null;
}

/** Whether an address is under a prefix: same origin, path inside the folder. */
export function matchesPrefix(raw: string, url: URL, prefix: string, off: RulesOff = NO_RULES_OFF): boolean {
  if (off('prefix-match')) return raw.startsWith(prefix);
  const base = parsePrefix(prefix);
  return base !== null && url.origin === base.origin && url.pathname.startsWith(base.pathname) && !ENCODED_SEPARATOR.test(url.pathname);
}

/** A link the policy allows, or null. */
export function checkUrl(href: string, links: RenderPolicy['links']): CheckedLink | null {
  return checkLink(href, links, NO_RULES_OFF);
}

export function checkLink(href: string, links: RenderPolicy['links'], off: RulesOff = NO_RULES_OFF): CheckedLink | null {
  if (typeof href !== 'string') return null;
  const url = absolute(href);
  if (url === null) return off('absolute') ? { href, host: '', external: true } : null;
  const allowed = SAFE_PROTOCOLS.includes(url.protocol) && (links.protocols as readonly string[]).includes(url.protocol);
  if (!allowed && !off('protocol')) return null;
  if (hasCredentials(url) && !off('credentials')) return null;
  const internal = (links.allowPrefixes ?? []).some((prefix) => matchesPrefix(href, url, prefix, off));
  return { href: url.href, host: url.hostname, external: off('external') ? false : !internal };
}

/** The address an allowed image is loaded from (through the proxy when there is one), or null. */
export function checkImage(src: string, images: RenderPolicy['images'], off: RulesOff = NO_RULES_OFF): string | null {
  const url = typeof src === 'string' ? absolute(src) : null;
  if (images === 'block') return off('image-block') && url?.protocol === 'https:' ? url.href : null;
  if (url === null || url.protocol !== 'https:') return null;
  if (hasCredentials(url) && !off('credentials')) return null;
  if (!off('image-allow-list') && !images.allowPrefixes.some((prefix) => matchesPrefix(src, url, prefix, off))) return null;
  if (images.proxy === undefined) return url.href;
  try {
    const proxied: unknown = images.proxy(url.href);
    return typeof proxied === 'string' ? proxied : null;
  } catch {
    return null;
  }
}
