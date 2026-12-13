// What the renderer lets through. The policy is trusted configuration and is
// closed by default; an application narrows it or adds allow-lists, and
// `renderPolicy` refuses anything that would widen it.
import { parsePrefix } from './url.ts';

export { NO_RULES_OFF, POLICY_RULES, type PolicyRule, type RulesOff } from './rules.ts';

export type LinkProtocol = 'https:' | 'mailto:';

export interface RenderPolicy {
  readonly links: {
    /** Narrow this list to forbid a protocol; nothing can be added to it. */
    readonly protocols: readonly LinkProtocol[];
    /** https origins with a folder path whose links stay inside the application (`external: false`). */
    readonly allowPrefixes?: readonly string[];
    /** Whether an external link opens only after an interstitial that shows its host. */
    readonly confirmExternal: boolean;
  };
  /** `'block'`, or the https origins with a folder path an image may come from, and an optional proxy for them. */
  readonly images: 'block' | { readonly allowPrefixes: readonly string[]; readonly proxy?: (url: string) => string };
  readonly rawHtml: 'drop';
  readonly math: boolean;
  /** Levels a tree may have; a deeper block is shown as its own text. */
  readonly maxDepth: number;
  /** Nodes a tree may have; a larger block is shown as its own text. */
  readonly maxNodes: number;
}

export interface PolicyOverrides {
  readonly links?: Partial<RenderPolicy['links']>;
  readonly images?: RenderPolicy['images'];
  readonly math?: boolean;
  readonly maxDepth?: number;
  readonly maxNodes?: number;
}

export class AgentMarkdownError extends Error {
  readonly code: 'invalid_policy';

  constructor(code: 'invalid_policy', message: string) {
    super(message);
    this.name = 'AgentMarkdownError';
    this.code = code;
  }
}

const PROTOCOLS: readonly LinkProtocol[] = ['https:', 'mailto:'];

export const DEFAULT_POLICY: RenderPolicy = Object.freeze({
  links: Object.freeze({ protocols: Object.freeze([...PROTOCOLS]), confirmExternal: true }),
  images: 'block',
  rawHtml: 'drop',
  math: false,
  maxDepth: 12,
  maxNodes: 4000,
});

const invalid = (message: string) => new AgentMarkdownError('invalid_policy', message);

function prefixes(value: unknown, field: string): readonly string[] {
  if (!Array.isArray(value)) throw invalid(`${field} must be a list of https origins with a folder path`);
  return Object.freeze(
    value.map((prefix: unknown) => {
      const url = typeof prefix === 'string' ? parsePrefix(prefix) : null;
      if (url === null) throw invalid(`${field}: ${JSON.stringify(prefix)} is not an https origin with a folder path ending in "/"`);
      return url.href;
    }),
  );
}

function limit(value: unknown, fallback: number, field: string): number {
  if (value === undefined) return fallback;
  if (typeof value !== 'number' || !Number.isSafeInteger(value) || value < 1) throw invalid(`${field} must be a whole number of at least 1`);
  return value;
}

function flag(value: unknown, fallback: boolean, field: string): boolean {
  if (value === undefined) return fallback;
  if (typeof value !== 'boolean') throw invalid(`${field} must be true or false`);
  return value;
}

function imagePolicy(value: unknown): RenderPolicy['images'] {
  if (value === undefined || value === 'block') return 'block';
  if (typeof value !== 'object' || value === null) throw invalid("images must be 'block' or an allow-list");
  const { allowPrefixes, proxy } = value as { allowPrefixes?: unknown; proxy?: unknown };
  const allowed = prefixes(allowPrefixes, 'images.allowPrefixes');
  if (proxy === undefined) return Object.freeze({ allowPrefixes: allowed });
  if (typeof proxy !== 'function') throw invalid('images.proxy must be a function');
  return Object.freeze({ allowPrefixes: allowed, proxy: proxy as (url: string) => string });
}

/**
 * A policy from the default and an application's overrides. Throws
 * `AgentMarkdownError('invalid_policy')` for a protocol other than https or
 * mailto, a prefix that is not an https origin with a folder path, or a limit
 * that is not a whole number of at least one.
 */
export function renderPolicy(overrides: PolicyOverrides = {}): RenderPolicy {
  const links = overrides.links ?? {};
  const protocols: unknown = links.protocols ?? PROTOCOLS;
  if (!Array.isArray(protocols) || protocols.some((protocol) => !PROTOCOLS.includes(protocol as LinkProtocol))) {
    throw invalid('links.protocols may hold only "https:" and "mailto:"');
  }
  const linkPrefixes = links.allowPrefixes === undefined ? undefined : prefixes(links.allowPrefixes, 'links.allowPrefixes');
  return Object.freeze({
    links: Object.freeze({
      protocols: Object.freeze([...new Set(protocols as LinkProtocol[])]),
      ...(linkPrefixes === undefined ? {} : { allowPrefixes: linkPrefixes }),
      confirmExternal: flag(links.confirmExternal, true, 'links.confirmExternal'),
    }),
    images: imagePolicy(overrides.images),
    rawHtml: 'drop',
    math: flag(overrides.math, false, 'math'),
    maxDepth: limit(overrides.maxDepth, DEFAULT_POLICY.maxDepth, 'maxDepth'),
    maxNodes: limit(overrides.maxNodes, DEFAULT_POLICY.maxNodes, 'maxNodes'),
  });
}
