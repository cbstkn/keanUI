// The public entry of @keanui/agent-markdown. The attack corpus has its own
// entry, './corpus', so that it never lands in an application bundle unless
// imported; the rule switches of the mutation test are not exported at all.
export { splitBlocks, type Block } from './blocks.ts';
export { applyCitations, type CitationRange } from './citations.ts';
export { NODE_KINDS, type Align, type NodeKind, type Pos, type SafeBlock, type SafeInline, type SafeListItem, type SafeNode } from './nodes.ts';
export { collectDefinitions, parseBlock, type ParseContext } from './parse.ts';
export { AgentMarkdownError, DEFAULT_POLICY, renderPolicy, type LinkProtocol, type PolicyOverrides, type RenderPolicy } from './policy.ts';
export { repairTail, type RepairOptions } from './repair.ts';
export { createMarkdownStream, type MarkdownStream, type RenderedBlock, type UpdateOptions } from './stream.ts';
// Where the headings of an answer sit in the outline of the page, for every adapter.
export { levelsBefore, placeHeadings } from './headings.ts';
export { plainText } from './text.ts';
export { checkUrl, type CheckedLink } from './url.ts';
