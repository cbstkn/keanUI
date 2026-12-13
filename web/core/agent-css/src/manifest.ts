/**
 * The component manifest of the agent set: what every adapter of it must offer, as data both are checked against.
 * The shape is that of `ComponentManifest` of the UI set (name, parts, options, states, tokens, messages, apg,
 * status), so that the guards and the parity tests read both alike; the agent set keeps its own copy until that type
 * and these entries move into @keanui/agent-core (request R1 of the handoff).
 *
 * Conventions: a part's class is `keanu-<name>` for `root` and `keanu-<name>-<part>` otherwise. An option's default
 * `''` means none of its own: the region's around it, the application's, then the brand's. `stateAttributes` are the
 * attributes a component sets on its root (or on the part its description names) in a state, which the stylesheet
 * reads; `states` are the views of the gallery screen the guards open for it. A part, an option or a state attribute
 * enters here before a component uses it: a contract test fails an adapter that misses one.
 */
import type { AgentMessageId } from './messages.ts';

/** How far an adapter has come with a component: released only when both are `stable` and parity passes. */
export type AdapterStatus = 'stable' | 'preview' | 'missing';

export interface AgentOption {
  readonly values: readonly string[];
  readonly default: string;
  /** The option must be given; its `default` is then `''`. */
  readonly required?: boolean;
  /** The attribute of the root that shows the value in use, where the stylesheet reads it. */
  readonly attribute?: string;
}

export interface AgentComponentManifest {
  readonly name: string;
  /** The class of the root: `keanu-<name>`. */
  readonly selector: string;
  /** `root` is the element of the component; the others are inside it (or in its overlay). */
  readonly parts: readonly string[];
  readonly options: Readonly<Record<string, AgentOption>>;
  /** The attributes it takes in a state, with what each says; the stylesheet reads them. */
  readonly stateAttributes: Readonly<Record<string, string>>;
  /** The gallery states the guards open for it: `agent-ui` or `agent-ui-<view>`. */
  readonly states: readonly string[];
  /** The component tokens it declares (`--keanu-agent-*`), which a brand may set. */
  readonly tokens: readonly string[];
  readonly messages: readonly AgentMessageId[];
  /** The pattern of the WAI-ARIA Authoring Practices it follows, where one applies. */
  readonly apg?: string;
  readonly status: { readonly angular: AdapterStatus; readonly react: AdapterStatus };
  /** The parts no rule of the stylesheet styles: hooks for the guards, the tests and an application. */
  readonly unstyled?: readonly string[];
  /** The components it holds, whose roots its own rules may place (the thread lays out its messages and composer). */
  readonly holds?: readonly string[];
}

/** The class of a part of a component: `keanu-agent-thread` for `root`, `keanu-agent-thread-status` for `status`. */
export function partClass(entry: AgentComponentManifest, part: string): string {
  if (!entry.parts.includes(part)) throw new Error(`${entry.name} has no part "${part}"`);
  return part === 'root' ? entry.selector : `${entry.selector}-${part}`;
}

const DENSITIES = ['compact', 'standard', 'comfortable'] as const;
const ICONS = ['none', 'leading', 'only'] as const;
const WIDTHS = ['narrow', 'regular', 'wide'] as const;

const density: AgentOption = { values: DENSITIES, default: '', attribute: 'data-keanu-density' };
const icons = (fallback: (typeof ICONS)[number]): AgentOption => ({ values: ICONS, default: fallback, attribute: 'data-icons' });
const width = (fallback: (typeof WIDTHS)[number]): AgentOption => ({ values: WIDTHS, default: fallback, attribute: 'data-width' });
const preview = { angular: 'preview', react: 'missing' } as const;
const VIEWS = 'agent-ui';
const view = (...names: string[]): string[] => names.map((name) => `${VIEWS}-${name}`);

interface Spec {
  readonly name: string;
  readonly parts: readonly string[];
  readonly options?: Readonly<Record<string, AgentOption>>;
  readonly stateAttributes?: Readonly<Record<string, string>>;
  readonly states: readonly string[];
  readonly apg?: string;
  readonly holds?: readonly string[];
  readonly messages: readonly AgentMessageId[];
}

const entry = (spec: Spec): AgentComponentManifest => ({
  name: spec.name,
  selector: `keanu-${spec.name}`,
  parts: ['root', ...spec.parts],
  options: spec.options ?? {},
  stateAttributes: spec.stateAttributes ?? {},
  states: spec.states,
  tokens: [],
  messages: spec.messages,
  ...(spec.apg ? { apg: spec.apg } : {}),
  ...(spec.holds ? { holds: spec.holds } : {}),
  status: preview,
});

export const AGENT_MANIFEST: readonly AgentComponentManifest[] = [
  entry({
    name: 'agent-thread',
    parts: ['status', 'approvals', 'decisions'],
    options: { layout: { values: ['fill', 'flow'], default: 'fill', attribute: 'data-layout' }, width: width('narrow'), density },
    stateAttributes: { 'data-keanu-status': 'the status of the run: idle, submitted, streaming, reconnecting, awaiting-input or error' },
    states: [VIEWS, ...view('fx-plain-text', 'plain-text', 'interrupts-three', 'reconnecting')],
    holds: ['agent-messages', 'agent-composer', 'agent-approval'],
    messages: [
      'keanu.agentThread.region', 'keanu.agentThread.announceStarted', 'keanu.agentThread.announceNeedsAnswer',
      'keanu.agentThread.announceReady', 'keanu.agentThread.announceStopped', 'keanu.agentThread.announceFailed',
      'keanu.agentThread.announceReconnecting', 'keanu.agentThread.decisionsHeading',
      'keanu.agentThread.decisionsLeft', 'keanu.agentThread.decisionsHelp', 'keanu.agentThread.decisionsSend',
    ],
  }),
  entry({
    name: 'agent-messages',
    parts: ['list', 'earlier', 'latest', 'empty'],
    stateAttributes: { 'data-keanu-following': 'the list follows the end of the answer (true) or the reader scrolled away (false)' },
    states: view('empty', 'sixty-messages'),
    messages: [
      'keanu.agentMessages.region', 'keanu.agentMessages.earlier', 'keanu.agentMessages.latest',
      'keanu.agentMessages.latestUnseen', 'keanu.agentMessages.emptyTitle', 'keanu.agentMessages.emptyHelp',
    ],
  }),
  entry({
    name: 'agent-message',
    parts: ['heading', 'body', 'text', 'file', 'end', 'grounding', 'actions'],
    stateAttributes: {
      'data-keanu-role': 'user or assistant',
      'data-keanu-end': 'how the answer ended where it did not finish: stopped, truncated or error',
      'data-keanu-pending': 'the answer has not finished',
    },
    states: view('fx-plain-text', 'truncated', 'stopped', 'error'),
    messages: [
      'keanu.agentMessage.roleUser', 'keanu.agentMessage.roleAssistant', 'keanu.agentMessage.pending',
      'keanu.agentMessage.stopped', 'keanu.agentMessage.truncated', 'keanu.agentMessage.failed',
      'keanu.agentMessage.retry', 'keanu.agentMessage.groundingSources', 'keanu.agentMessage.groundingNone',
      'keanu.agentMessage.groundingPartial', 'keanu.agentMessage.groundingConflicting', 'keanu.agentMessage.attachment',
    ],
  }),
  entry({
    name: 'agent-markdown',
    parts: ['block', 'link', 'external', 'address', 'image', 'blocked', 'code', 'lang', 'table', 'math', 'cited', 'task'],
    stateAttributes: {
      'data-keanu-streaming': 'the text is still arriving',
      'data-keanu-active': 'on a cited passage: its source is the one selected in the source panel',
      'data-keanu-align': 'on a table cell: left, right or center (the tree never carries a style)',
      'data-keanu-level': 'on a heading: its level in the markdown (1 to 6), which its look follows; its element is placed under the heading of its message',
    },
    states: view('markdown-split', 'security-corpus', 'citations-codepoints'),
    holds: ['agent-citation'],
    messages: [
      'keanu.agentMarkdown.externalLink', 'keanu.agentMarkdown.linkTitle', 'keanu.agentMarkdown.linkBody',
      'keanu.agentMarkdown.linkAddress', 'keanu.agentMarkdown.linkOpen', 'keanu.agentMarkdown.linkCancel',
      'keanu.agentMarkdown.imageBlocked', 'keanu.agentMarkdown.imageBlockedNoAlt',
      'keanu.agentMarkdown.imageBlockedWhy', 'keanu.agentMarkdown.code', 'keanu.agentMarkdown.codeLanguage',
      'keanu.agentMarkdown.table', 'keanu.agentMarkdown.math', 'keanu.agentMarkdown.taskDone',
      'keanu.agentMarkdown.taskOpen', 'keanu.agentMarkdown.cited',
    ],
  }),
  entry({
    name: 'agent-reasoning',
    parts: ['summary', 'time', 'text'],
    stateAttributes: { 'data-keanu-streaming': 'the reasoning is still arriving' },
    states: view('reasoning-then-text', 'reasoning-open'),
    apg: 'disclosure',
    messages: [
      'keanu.agentReasoning.thinking', 'keanu.agentReasoning.thought', 'keanu.agentReasoning.thoughtDone',
    ],
  }),
  entry({
    name: 'agent-activity',
    parts: ['label'],
    stateAttributes: { 'data-keanu-status': 'the status of the run the line speaks of' },
    states: view('plain-text', 'tool-call'),
    messages: [
      'keanu.agentActivity.connecting', 'keanu.agentActivity.thinking', 'keanu.agentActivity.writing',
      'keanu.agentActivity.tool', 'keanu.agentActivity.subagent', 'keanu.agentActivity.approval',
      'keanu.agentActivity.reconnecting',
    ],
  }),
  entry({
    name: 'agent-tool-call',
    parts: ['summary', 'label', 'name', 'subagent', 'arguments', 'result', 'error', 'more'],
    options: { icons: icons('leading'), density },
    stateAttributes: { 'data-keanu-state': 'the state of the call: preparing, awaiting-approval, running, done, failed, denied or cancelled' },
    states: view('tool-call', 'parallel-tool-calls', 'tool-open'),
    apg: 'disclosure',
    messages: [
      'keanu.agentToolCall.preparing', 'keanu.agentToolCall.awaitingApproval', 'keanu.agentToolCall.running',
      'keanu.agentToolCall.done', 'keanu.agentToolCall.failed', 'keanu.agentToolCall.denied',
      'keanu.agentToolCall.cancelled', 'keanu.agentToolCall.unknown', 'keanu.agentToolCall.argumentsHeading',
      'keanu.agentToolCall.noArguments', 'keanu.agentToolCall.resultHeading', 'keanu.agentToolCall.noResult',
      'keanu.agentToolCall.errorHeading', 'keanu.agentToolCall.more', 'keanu.agentToolCall.less',
      'keanu.agentToolCall.subagent',
    ],
  }),
  entry({
    name: 'agent-approval',
    parts: ['title', 'message', 'summary', 'term', 'value', 'tainted', 'sources', 'arguments', 'reference', 'help', 'expiry', 'form', 'actions', 'decided'],
    options: { density },
    stateAttributes: {
      'data-keanu-state': 'open, decided or expired',
      'data-keanu-level': 'the check the server asks for: none, notify, confirm, step-up or dual',
      'data-keanu-effect': 'what the action does: read, write or external',
      'data-keanu-tainted': 'the request includes content from outside sources',
    },
    states: view('approval-single', 'approval-edited', 'interrupts-three', 'interrupt-expired'),
    messages: [
      'keanu.agentApproval.title', 'keanu.agentApproval.titleQuestion', 'keanu.agentApproval.termTool',
      'keanu.agentApproval.termEffect', 'keanu.agentApproval.termLevel', 'keanu.agentApproval.termPolicy',
      'keanu.agentApproval.effectRead', 'keanu.agentApproval.effectWrite', 'keanu.agentApproval.effectExternal',
      'keanu.agentApproval.levelConfirm', 'keanu.agentApproval.levelStepUp', 'keanu.agentApproval.levelDual',
      'keanu.agentApproval.tainted', 'keanu.agentApproval.taintedSources', 'keanu.agentApproval.argumentsHeading',
      'keanu.agentApproval.argumentsHelp', 'keanu.agentApproval.reference', 'keanu.agentApproval.serverChecks',
      'keanu.agentApproval.expiresAt', 'keanu.agentApproval.expired', 'keanu.agentApproval.expiredContinue',
      'keanu.agentApproval.approve', 'keanu.agentApproval.reject', 'keanu.agentApproval.edit',
      'keanu.agentApproval.editSend', 'keanu.agentApproval.editCancel', 'keanu.agentApproval.editHelp',
      'keanu.agentApproval.editInvalid', 'keanu.agentApproval.stepUpMissing', 'keanu.agentApproval.stepUpFailed',
      'keanu.agentApproval.dualHelp', 'keanu.agentApproval.formAnswer', 'keanu.agentApproval.formJson',
      'keanu.agentApproval.formSend', 'keanu.agentApproval.decidedApproved', 'keanu.agentApproval.decidedProposed', 'keanu.agentApproval.decidedRejected',
      'keanu.agentApproval.decidedAnswered', 'keanu.agentApproval.decidedAbandoned',
    ],
  }),
  entry({
    name: 'agent-citation',
    parts: ['number'],
    stateAttributes: { 'aria-pressed': 'the source of the chip is the one selected in the source panel' },
    states: view('citations-codepoints'),
    apg: 'button',
    messages: [
      'keanu.agentCitation.label', 'keanu.agentCitation.labelUntitled', 'keanu.agentCitation.tooltip',
    ],
  }),
  entry({
    name: 'agent-sources',
    parts: ['list', 'item', 'title', 'origin', 'snippet', 'quote', 'locator', 'open'],
    options: { width: width('regular') },
    stateAttributes: { 'aria-current': 'the source selected by the citation that was activated' },
    states: view('citations-sources', 'source-before-first-token'),
    apg: 'dialog-modal',
    messages: [
      'keanu.agentSources.title', 'keanu.agentSources.close', 'keanu.agentSources.empty',
      'keanu.agentSources.untitled', 'keanu.agentSources.origin', 'keanu.agentSources.quote',
      'keanu.agentSources.locator', 'keanu.agentSources.open', 'keanu.agentSources.noLink',
    ],
  }),
  entry({
    name: 'agent-actions',
    parts: ['copy'],
    options: { icons: icons('leading') },
    states: view('fx-plain-text'),
    messages: [
      'keanu.agentActions.copy', 'keanu.agentActions.copied',
    ],
  }),
  entry({
    name: 'agent-composer',
    parts: ['form', 'field', 'toolbar', 'tools', 'attach', 'send', 'error', 'help', 'disclosure'],
    options: { icons: icons('only'), density },
    stateAttributes: {
      'data-keanu-status': 'the status of the run: the one button is send while idle and stop while a run is going',
      'aria-busy': 'a run is going',
    },
    states: view('composer-draft', 'composer-running'),
    holds: ['agent-attachments'],
    messages: [
      'keanu.agentComposer.label', 'keanu.agentComposer.placeholder', 'keanu.agentComposer.send',
      'keanu.agentComposer.stop', 'keanu.agentComposer.stopping', 'keanu.agentComposer.attach',
      'keanu.agentComposer.help', 'keanu.agentComposer.disclosure', 'keanu.agentComposer.tooLong',
      'keanu.agentComposer.empty', 'keanu.agentComposer.busy', 'keanu.agentComposer.filesWait',
      'keanu.agentComposer.sendFailed',
    ],
  }),
  entry({
    name: 'agent-attachments',
    parts: ['item', 'preview', 'name', 'size', 'progress', 'error', 'remove', 'drop'],
    stateAttributes: {
      'data-keanu-state': 'the state of a file: uploading, ready or failed',
      'data-keanu-dragging': 'files are being dragged over the composer',
    },
    states: view('attachments'),
    messages: [
      'keanu.agentAttachments.list', 'keanu.agentAttachments.uploading', 'keanu.agentAttachments.progress',
      'keanu.agentAttachments.ready', 'keanu.agentAttachments.remove', 'keanu.agentAttachments.drop',
      'keanu.agentAttachments.tooLarge', 'keanu.agentAttachments.wrongType', 'keanu.agentAttachments.tooMany',
      'keanu.agentAttachments.failed',
    ],
  }),
  entry({
    name: 'agent-suggestions',
    parts: ['item'],
    states: view('empty'),
    messages: [
      'keanu.agentSuggestions.label',
    ],
  }),
  {
    ...entry({
      name: 'agent-mcp',
      parts: ['field', 'actions', 'frame', 'error'],
      states: [VIEWS],
      messages: [
        'keanu.agentMcp.accept', 'keanu.agentMcp.decline', 'keanu.agentMcp.cancel', 'keanu.agentMcp.invalid',
        'keanu.agentMcp.yes', 'keanu.agentMcp.no', 'keanu.agentMcp.choose', 'keanu.agentMcp.close',
        'keanu.agentMcp.failed', 'keanu.agentMcp.warning',
      ],
    }),
    status: { angular: 'preview', react: 'preview' },
  },
];
