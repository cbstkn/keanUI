// The closed tree that markdown becomes. A renderer draws these kinds with its
// own templates and nothing else: no node carries markup, styles or handlers,
// and a kind that is not listed here never reaches a renderer.

/** Where a leaf's text came from: UTF-16 offsets `[start, end)` in the whole text of the part. */
export type Pos = readonly [start: number, end: number];

export type SafeInline =
  | { readonly type: 'text'; readonly text: string; readonly pos?: Pos }
  | { readonly type: 'emphasis' | 'strong' | 'delete'; readonly children: readonly SafeInline[] }
  | { readonly type: 'inlineCode' | 'inlineMath'; readonly text: string; readonly pos?: Pos }
  | { readonly type: 'break' }
  | { readonly type: 'link'; readonly href: string; readonly host: string; readonly external: boolean; readonly children: readonly SafeInline[] }
  | { readonly type: 'image'; readonly src: string; readonly alt: string }
  | { readonly type: 'blockedImage'; readonly alt: string }
  | { readonly type: 'citation'; readonly sourceId: string; readonly number: number }
  | { readonly type: 'cited'; readonly sourceIds: readonly string[]; readonly children: readonly SafeInline[] };

export interface SafeListItem {
  readonly checked?: boolean;
  readonly children: readonly SafeBlock[];
}

export type Align = 'left' | 'right' | 'center' | null;

export type SafeBlock =
  | { readonly type: 'paragraph'; readonly children: readonly SafeInline[] }
  | { readonly type: 'heading'; readonly level: 1 | 2 | 3 | 4 | 5 | 6; readonly children: readonly SafeInline[] }
  | { readonly type: 'list'; readonly ordered: boolean; readonly start?: number; readonly items: readonly SafeListItem[] }
  | { readonly type: 'blockquote'; readonly children: readonly SafeBlock[] }
  | { readonly type: 'code'; readonly lang?: string; readonly text: string }
  | {
      readonly type: 'table';
      readonly align: readonly Align[];
      readonly header: readonly (readonly SafeInline[])[];
      readonly rows: readonly (readonly (readonly SafeInline[])[])[];
    }
  | { readonly type: 'math'; readonly text: string }
  | { readonly type: 'rule' };

export type SafeNode = SafeBlock | SafeInline;

export type NodeKind = SafeNode['type'];

/** Every kind a tree may hold, blocks first. */
export const NODE_KINDS: readonly NodeKind[] = Object.freeze([
  'paragraph',
  'heading',
  'list',
  'blockquote',
  'code',
  'table',
  'math',
  'rule',
  'text',
  'emphasis',
  'strong',
  'delete',
  'inlineCode',
  'inlineMath',
  'break',
  'link',
  'image',
  'blockedImage',
  'citation',
  'cited',
] as const);
