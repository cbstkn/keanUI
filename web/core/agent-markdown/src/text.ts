// The words of a tree without its structure: inlines run together, blocks are
// one per line, table cells are separated by tabs. Citation marks add nothing,
// so wrapping a tree in citations does not change its words.
import type { SafeNode } from './nodes.ts';

const BLOCKS: ReadonlySet<string> = new Set(['paragraph', 'heading', 'list', 'blockquote', 'code', 'table', 'math', 'rule']);

function words(node: SafeNode): string {
  switch (node.type) {
    case 'text':
    case 'inlineCode':
    case 'inlineMath':
    case 'code':
    case 'math':
      return node.text;
    case 'break':
      return '\n';
    case 'image':
    case 'blockedImage':
      return node.alt;
    case 'citation':
    case 'rule':
      return '';
    case 'list':
      return node.items.map((item) => plainText(item.children)).join('\n');
    case 'table':
      return [node.header, ...node.rows].map((row) => row.map((cell) => plainText(cell)).join('\t')).join('\n');
    default:
      return plainText(node.children);
  }
}

export function plainText(nodes: readonly SafeNode[]): string {
  let text = '';
  let previous: boolean | undefined;
  for (const node of nodes) {
    const block = BLOCKS.has(node.type);
    if (previous !== undefined && (block || previous)) text += '\n';
    text += words(node);
    previous = block;
  }
  return text;
}
