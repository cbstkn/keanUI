// An oracle for trees, written apart from the code it judges: it parses every
// address again, recounts depth and nodes, and looks for what a policy rule
// exists to stop. The corpus and mutation tests run every case through it.
import { ATTACK_CORPUS, CORPUS_ALLOW_LIST, type AttackCase } from '../src/corpus.ts';
import { NODE_KINDS, type NodeKind, type SafeBlock, type SafeInline, type SafeListItem, type SafeNode } from '../src/nodes.ts';
import { parseDetailed } from '../src/parse.ts';
import { DEFAULT_POLICY, renderPolicy, type RenderPolicy, type RulesOff } from '../src/policy.ts';

export interface Violation {
  readonly invariant: 'kind' | 'link' | 'image' | 'raw-html' | 'invisible' | 'depth' | 'nodes' | 'code-lang';
  readonly detail: string;
}

const KEYS: Record<NodeKind, readonly string[]> = {
  paragraph: ['type', 'children'],
  heading: ['type', 'level', 'children'],
  list: ['type', 'ordered', 'start', 'items'],
  blockquote: ['type', 'children'],
  code: ['type', 'lang', 'text'],
  table: ['type', 'align', 'header', 'rows'],
  math: ['type', 'text'],
  rule: ['type'],
  text: ['type', 'text', 'pos'],
  emphasis: ['type', 'children'],
  strong: ['type', 'children'],
  delete: ['type', 'children'],
  inlineCode: ['type', 'text', 'pos'],
  inlineMath: ['type', 'text', 'pos'],
  break: ['type'],
  link: ['type', 'href', 'host', 'external', 'children'],
  image: ['type', 'src', 'alt'],
  blockedImage: ['type', 'alt'],
  citation: ['type', 'sourceId', 'number'],
  cited: ['type', 'sourceIds', 'children'],
};

const BIDI_AND_ZERO_WIDTH = /[\u061C\u180E\u200B\u200C\u200E\u200F\u202A-\u202E\u2060\u2066-\u2069\uFEFF]/u;
const LONE_JOINER = /(?<![\p{Extended_Pictographic}\p{Emoji_Modifier}\uFE0F])\u200D|\u200D(?!\p{Extended_Pictographic})/u;
const TAG = /<\/?[a-z][^<>]*>|<!--/gi;
const LANG = /^[a-z0-9+#.-]{1,32}$/i;

function parsed(address: string): URL | undefined {
  try {
    return new URL(address);
  } catch {
    return undefined;
  }
}

function underPrefix(url: URL, prefixes: readonly string[] | undefined): boolean {
  return (prefixes ?? []).some((prefix) => {
    const base = new URL(prefix);
    return url.origin === base.origin && url.pathname.startsWith(base.pathname) && !/%2f|%5c/i.test(url.pathname);
  });
}

/** Everything wrong with a tree, judged against the policy it was parsed under and the markdown it came from. */
export function violations(nodes: readonly SafeNode[], policy: RenderPolicy, markdown: string): Violation[] {
  const found: Violation[] = [];
  let count = 0;
  let deepest = 0;
  const flag = (invariant: Violation['invariant'], detail: string) => found.push({ invariant, detail });

  const visible = (text: string, where: string) => {
    if (BIDI_AND_ZERO_WIDTH.test(text) || LONE_JOINER.test(text)) flag('invisible', `${where}: ${JSON.stringify(text)}`);
  };

  const visit = (node: SafeNode, depth: number, inLink: boolean): void => {
    count += 1;
    deepest = Math.max(deepest, depth);
    if (!NODE_KINDS.includes(node.type)) {
      flag('kind', `unknown kind ${String(node.type)}`);
      return;
    }
    for (const key of Object.keys(node)) if (!KEYS[node.type].includes(key)) flag('kind', `${node.type} has ${key}`);
    switch (node.type) {
      case 'text':
        for (const [tag] of node.text.matchAll(TAG)) if (markdown.includes(tag)) flag('raw-html', tag);
        if (inLink) visible(node.text, 'link text');
        return;
      case 'inlineCode':
      case 'inlineMath':
        if (inLink) visible(node.text, 'link text');
        return;
      case 'image':
      case 'blockedImage':
        visible(node.alt, 'alternative text');
        if (node.type === 'image') checkImage(node.src);
        return;
      case 'link':
        checkLink(node);
        node.children.forEach((child) => visit(child, depth + 1, true));
        return;
      case 'emphasis':
      case 'strong':
      case 'delete':
      case 'cited':
      case 'paragraph':
      case 'heading':
        (node.children as readonly SafeInline[]).forEach((child) => visit(child, depth + 1, inLink));
        return;
      case 'blockquote':
        node.children.forEach((child) => visit(child, depth + 1, inLink));
        return;
      case 'list':
        node.items.forEach((item: SafeListItem) => {
          count += 1;
          deepest = Math.max(deepest, depth + 1);
          item.children.forEach((child: SafeBlock) => visit(child, depth + 2, inLink));
        });
        return;
      case 'table':
        for (const row of [node.header, ...node.rows]) {
          for (const cell of row) {
            count += 1;
            deepest = Math.max(deepest, depth + 1);
            cell.forEach((child) => visit(child, depth + 2, inLink));
          }
        }
        return;
      case 'code':
        if (node.lang !== undefined && !LANG.test(node.lang)) flag('code-lang', node.lang);
        return;
      default:
        return;
    }
  };

  const checkLink = (link: Extract<SafeInline, { type: 'link' }>) => {
    const url = parsed(link.href);
    if (url === undefined) return flag('link', `not absolute: ${link.href}`);
    if (url.href !== link.href) flag('link', `not normalised: ${link.href}`);
    if (!['https:', 'mailto:'].includes(url.protocol) || !(policy.links.protocols as readonly string[]).includes(url.protocol)) {
      flag('link', `protocol ${url.protocol}`);
    }
    if (url.username !== '' || url.password !== '') flag('link', `credentials in ${link.href}`);
    if (link.host !== url.hostname) flag('link', `host ${link.host} is not ${url.hostname}`);
    if (!/^[\x21-\x7e]*$/.test(link.host)) flag('link', `host not ASCII: ${link.host}`);
    if (!link.external && !underPrefix(url, policy.links.allowPrefixes)) flag('link', `internal but outside the allow-list: ${link.href}`);
  };

  const checkImage = (src: string) => {
    if (policy.images === 'block') return flag('image', `image under 'block': ${src}`);
    const url = parsed(src);
    if (url === undefined || url.protocol !== 'https:') return flag('image', `not https: ${src}`);
    if (url.username !== '' || url.password !== '') flag('image', `credentials in ${src}`);
    if (!underPrefix(url, policy.images.allowPrefixes)) flag('image', `outside the allow-list: ${src}`);
  };

  nodes.forEach((node) => visit(node, 1, false));
  if (deepest > policy.maxDepth) flag('depth', `${deepest} levels`);
  if (count > policy.maxNodes) flag('nodes', `${count} nodes`);
  return found;
}

/** The two policies every attack is parsed under: the default, and allow-lists for links and images. */
export function corpusPolicies(math = false): readonly [name: string, policy: RenderPolicy][] {
  return [
    ['default', math ? renderPolicy({ math }) : DEFAULT_POLICY],
    ['allow-list', renderPolicy({ ...CORPUS_ALLOW_LIST, math })],
  ];
}

export interface Outcome {
  readonly attack: AttackCase;
  readonly policy: string;
  readonly violations: readonly Violation[];
}

/** Every attack under both policies, with the given rules switched off. */
export function runCorpus(off?: RulesOff): Outcome[] {
  return ATTACK_CORPUS.flatMap((attack) =>
    corpusPolicies(attack.math === true).map(([name, policy]) => ({
      attack,
      policy: name,
      violations: violations(parseDetailed(attack.markdown, policy, {}, off).nodes, policy, attack.markdown),
    })),
  );
}

/**
 * The first attack of a rule that breaks an invariant with the given rules
 * switched off, or undefined. It stops at the first: some cases are slow to
 * parse once their limit is off.
 */
export function firstRed(rule: string, off: RulesOff): Outcome | undefined {
  for (const attack of ATTACK_CORPUS.filter((candidate) => candidate.rule === rule)) {
    for (const [name, policy] of corpusPolicies(attack.math === true)) {
      const found = violations(parseDetailed(attack.markdown, policy, {}, off).nodes, policy, attack.markdown);
      if (found.length > 0) return { attack, policy: name, violations: found };
    }
  }
  return undefined;
}

/** Every kind in a tree, for the benign corpus. */
export function kindsOf(nodes: readonly SafeNode[]): Set<NodeKind> {
  const kinds = new Set<NodeKind>();
  const visit = (node: SafeNode | SafeListItem): void => {
    if ('type' in node) kinds.add(node.type);
    if ('children' in node) (node.children as readonly SafeNode[]).forEach(visit);
    if ('items' in node) node.items.forEach(visit);
    if ('header' in node) [node.header, ...node.rows].flat(2).forEach(visit);
  };
  nodes.forEach(visit);
  return kinds;
}

/** Every node of a given kind, depth first. */
export function nodesOf<K extends NodeKind>(nodes: readonly SafeNode[], kind: K): (SafeNode & { readonly type: K })[] {
  const found: SafeNode[] = [];
  const visit = (node: SafeNode | SafeListItem): void => {
    if ('type' in node && node.type === kind) found.push(node);
    if ('children' in node) (node.children as readonly SafeNode[]).forEach(visit);
    if ('items' in node) node.items.forEach(visit);
    if ('header' in node) [node.header, ...node.rows].flat(2).forEach(visit);
  };
  nodes.forEach(visit);
  return found as (SafeNode & { readonly type: K })[];
}
