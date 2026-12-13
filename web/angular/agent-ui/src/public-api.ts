/**
 * `@keanui/agent-ui`: the agent interface for Angular. Signals over the thread controller of `@keanui/agent-core`, the
 * markdown of `@keanui/agent-markdown` drawn by templates only, the look of `@keanui/agent-css` (no component carries a
 * style), and every text an Angular i18n message whose translations are the catalogues in `i18n/`.
 */

// The conversation and the options of the components
export { KeanuAgentAssistant, provideAssistant, type AssistantOptions } from './assistant';
export { injectAgentThread, type AgentThreadOptions, KEANU_AGENT_FRAME, provideAgentThread, type AgentThread, type AgentThreadSource } from './thread/store';
export { provideAgentUi, type AgentUiOptions } from './thread/options';
export { KEANU_AGENT_ANNOUNCER, type AgentAnnouncer } from './thread/announcer';

// The thread, its messages, and the markdown of an answer
export { KeanuAgentThread, type AgentThreadLayout } from './thread/thread';
export { KeanuAgentMessages } from './messages/messages';
export { KeanuAgentMessage } from './message/message';
export { KeanuAgentReasoning } from './reasoning/reasoning';
export { KeanuAgentActivity } from './activity/activity';
export { KeanuAgentActions } from './actions/actions';
export { KeanuAgentMarkdown, type CitationActivation } from './markdown/markdown';
export type { PartRenderer } from './message/parts';

// The composer, its files and the suggestions
export { KeanuAgentComposer, KeanuComposerTools } from './composer/composer';
export { KeanuAgentAttachments } from './attachments/attachments';
export { provideAgentAttachments, type AgentAttachmentLimits, type AgentAttachments } from './attachments/service';
export { KeanuAgentSuggestions } from './suggestions/suggestions';

// The evidence and the actions: tool calls, approvals, the markers of sources and their panel
export { KeanuAgentToolCall } from './tool-call/tool-call';
export { provideAgentToolLabels, provideAgentToolRenderers, type ToolRenderer } from './tool-call/registry';
export { KeanuAgentApproval, provideAgentStepUp, type ApprovalDecided } from './approval/approval';
export { KeanuAgentCitation } from './sources/citation';
export { KeanuAgentSources, type SourceOpened } from './sources/sources';
export type { SourceSelection } from './sources/selection';

// What the status region says, the status line, how the list scrolls, the numbers of the sources, what a tool card
// and an approval card show: the same for every adapter, so an application that draws its own takes them from
// @keanui/agent-core/view.
