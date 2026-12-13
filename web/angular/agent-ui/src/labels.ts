/**
 * The texts the package says from code: each a `$localize` message whose id and English words are those of the
 * catalogue of `@keanui/agent-css` (test/catalogue.test.ts holds them to it), so an application that loads the Italian
 * catalogue gets them translated like the texts of the templates. A value is put where its placeholder is, as text.
 */
import type { AgentMessageId } from '@keanui/agent-css';

type Values = Readonly<Record<string, string | number>>;
type Labels = Readonly<Partial<Record<AgentMessageId, (values: Values) => string>>>;

const LABELS = {
  // MCP elicitation and app controls.
  'keanu.agentMcp.accept': () => $localize`:@@keanu.agentMcp.accept:Accept`,
  'keanu.agentMcp.decline': () => $localize`:@@keanu.agentMcp.decline:Decline`,
  'keanu.agentMcp.cancel': () => $localize`:@@keanu.agentMcp.cancel:Cancel`,
  'keanu.agentMcp.invalid': () => $localize`:@@keanu.agentMcp.invalid:Check this value.`,
  'keanu.agentMcp.yes': () => $localize`:@@keanu.agentMcp.yes:Yes`,
  'keanu.agentMcp.no': () => $localize`:@@keanu.agentMcp.no:No`,
  'keanu.agentMcp.choose': () => $localize`:@@keanu.agentMcp.choose:Choose`,
  'keanu.agentMcp.close': () => $localize`:@@keanu.agentMcp.close:Close app`,
  'keanu.agentMcp.failed': () => $localize`:@@keanu.agentMcp.failed:The app could not be loaded.`,
  'keanu.agentMcp.warning': () => $localize`:@@keanu.agentMcp.warning:Never enter passwords or secret keys here.`,

  // The thread: its name, and what its status region says.
  'keanu.agentThread.region': () => $localize`:@@keanu.agentThread.region:Conversation`,
  'keanu.agentThread.announceStarted': () => $localize`:@@keanu.agentThread.announceStarted:The assistant is working on an answer.`,
  'keanu.agentThread.announceNeedsAnswer': () => $localize`:@@keanu.agentThread.announceNeedsAnswer:The assistant is waiting for your decision.`,
  'keanu.agentThread.announceReady': () => $localize`:@@keanu.agentThread.announceReady:The answer is ready.`,
  'keanu.agentThread.announceStopped': () => $localize`:@@keanu.agentThread.announceStopped:The answer was stopped.`,
  'keanu.agentThread.announceFailed': () => $localize`:@@keanu.agentThread.announceFailed:The answer could not be completed.`,
  'keanu.agentThread.announceReconnecting': () => $localize`:@@keanu.agentThread.announceReconnecting:The connection was lost. Reconnecting.`,
  // The decisions of the thread, which the approval cards use.
  'keanu.agentThread.decisionsHeading': () => $localize`:@@keanu.agentThread.decisionsHeading:Decisions needed`,
  'keanu.agentThread.decisionsLeft': (v) => $localize`:@@keanu.agentThread.decisionsLeft:${v['COUNT']}:COUNT: decisions still to make`,
  'keanu.agentThread.decisionsHelp': () => $localize`:@@keanu.agentThread.decisionsHelp:Nothing is sent until every decision is made.`,
  'keanu.agentThread.decisionsSend': () => $localize`:@@keanu.agentThread.decisionsSend:Send decisions`,

  // The list of messages.
  'keanu.agentMessages.region': () => $localize`:@@keanu.agentMessages.region:Messages`,
  'keanu.agentMessages.earlier': (v) => $localize`:@@keanu.agentMessages.earlier:Show ${v['COUNT']}:COUNT: earlier messages`,
  'keanu.agentMessages.latest': () => $localize`:@@keanu.agentMessages.latest:Jump to latest`,
  'keanu.agentMessages.latestUnseen': () => $localize`:@@keanu.agentMessages.latestUnseen:New messages. Jump to latest`,
  'keanu.agentMessages.emptyTitle': () => $localize`:@@keanu.agentMessages.emptyTitle:Ask your first question`,
  'keanu.agentMessages.emptyHelp': () => $localize`:@@keanu.agentMessages.emptyHelp:Write below or choose a suggestion.`,

  // One message.
  'keanu.agentMessage.roleUser': () => $localize`:@@keanu.agentMessage.roleUser:You`,
  'keanu.agentMessage.roleAssistant': () => $localize`:@@keanu.agentMessage.roleAssistant:Assistant`,
  'keanu.agentMessage.pending': () => $localize`:@@keanu.agentMessage.pending:Answer in progress`,
  'keanu.agentMessage.stopped': () => $localize`:@@keanu.agentMessage.stopped:This answer was stopped before the end.`,
  'keanu.agentMessage.truncated': () => $localize`:@@keanu.agentMessage.truncated:This answer was cut short.`,
  'keanu.agentMessage.failed': () => $localize`:@@keanu.agentMessage.failed:This answer could not be completed.`,
  'keanu.agentMessage.retry': () => $localize`:@@keanu.agentMessage.retry:Try again`,
  'keanu.agentMessage.groundingSources': (v) => $localize`:@@keanu.agentMessage.groundingSources:Based on ${v['COUNT']}:COUNT: sources.`,
  'keanu.agentMessage.groundingNone': () => $localize`:@@keanu.agentMessage.groundingNone:No sources were used for this answer.`,
  'keanu.agentMessage.attachment': (v) => $localize`:@@keanu.agentMessage.attachment:Attachment: ${v['NAME']}:NAME:`,

  // The markdown of an answer.
  'keanu.agentMarkdown.externalLink': () => $localize`:@@keanu.agentMarkdown.externalLink:(opens an external site)`,
  'keanu.agentMarkdown.linkTitle': () => $localize`:@@keanu.agentMarkdown.linkTitle:Open this link?`,
  'keanu.agentMarkdown.linkBody': (v) =>
    $localize`:@@keanu.agentMarkdown.linkBody:This link goes to ${v['HOST']}:HOST:, a site outside this application. Check the address before you continue.`,
  'keanu.agentMarkdown.linkAddress': () => $localize`:@@keanu.agentMarkdown.linkAddress:Address`,
  'keanu.agentMarkdown.linkOpen': (v) => $localize`:@@keanu.agentMarkdown.linkOpen:Open ${v['HOST']}:HOST:`,
  'keanu.agentMarkdown.linkCancel': () => $localize`:@@keanu.agentMarkdown.linkCancel:Stay here`,
  'keanu.agentMarkdown.imageBlocked': (v) => $localize`:@@keanu.agentMarkdown.imageBlocked:Image not shown: ${v['ALT']}:ALT:`,
  'keanu.agentMarkdown.imageBlockedNoAlt': () => $localize`:@@keanu.agentMarkdown.imageBlockedNoAlt:Image not shown`,
  'keanu.agentMarkdown.imageBlockedWhy': () => $localize`:@@keanu.agentMarkdown.imageBlockedWhy:External images are blocked to protect your privacy.`,
  'keanu.agentMarkdown.code': () => $localize`:@@keanu.agentMarkdown.code:Code`,
  'keanu.agentMarkdown.codeLanguage': (v) => $localize`:@@keanu.agentMarkdown.codeLanguage:Code in ${v['LANGUAGE']}:LANGUAGE:`,
  'keanu.agentMarkdown.table': () => $localize`:@@keanu.agentMarkdown.table:Table`,
  'keanu.agentMarkdown.math': () => $localize`:@@keanu.agentMarkdown.math:Formula`,
  'keanu.agentMarkdown.taskDone': () => $localize`:@@keanu.agentMarkdown.taskDone:Done`,
  'keanu.agentMarkdown.taskOpen': () => $localize`:@@keanu.agentMarkdown.taskOpen:Not done`,
  'keanu.agentMarkdown.cited': () => $localize`:@@keanu.agentMarkdown.cited:Supported by a source`,

  // The marker of a source in the text.
  'keanu.agentCitation.labelUntitled': (v) => $localize`:@@keanu.agentCitation.labelUntitled:Source ${v['NUMBER']}:NUMBER:`,

  // The grounding note of an answer whose support is partial or contested.
  'keanu.agentMessage.groundingPartial': () => $localize`:@@keanu.agentMessage.groundingPartial:Only part of this answer is supported by its sources.`,
  'keanu.agentMessage.groundingConflicting': () =>
    $localize`:@@keanu.agentMessage.groundingConflicting:Its sources disagree. Check them before you rely on this answer.`,

  // The card of a tool call.
  'keanu.agentToolCall.argumentsHeading': () => $localize`:@@keanu.agentToolCall.argumentsHeading:Arguments`,
  'keanu.agentToolCall.awaitingApproval': () => $localize`:@@keanu.agentToolCall.awaitingApproval:Waiting for approval`,
  'keanu.agentToolCall.cancelled': () => $localize`:@@keanu.agentToolCall.cancelled:Cancelled`,
  'keanu.agentToolCall.denied': () => $localize`:@@keanu.agentToolCall.denied:Not allowed`,
  'keanu.agentToolCall.done': () => $localize`:@@keanu.agentToolCall.done:Done`,
  'keanu.agentToolCall.errorHeading': () => $localize`:@@keanu.agentToolCall.errorHeading:Error`,
  'keanu.agentToolCall.failed': () => $localize`:@@keanu.agentToolCall.failed:Failed`,
  'keanu.agentToolCall.less': () => $localize`:@@keanu.agentToolCall.less:Show less`,
  'keanu.agentToolCall.more': (v) => $localize`:@@keanu.agentToolCall.more:Show all (${v['COUNT']}:COUNT: characters)`,
  'keanu.agentToolCall.noArguments': () => $localize`:@@keanu.agentToolCall.noArguments:No arguments`,
  'keanu.agentToolCall.noResult': () => $localize`:@@keanu.agentToolCall.noResult:No result yet`,
  'keanu.agentToolCall.preparing': () => $localize`:@@keanu.agentToolCall.preparing:Preparing`,
  'keanu.agentToolCall.resultHeading': () => $localize`:@@keanu.agentToolCall.resultHeading:Result`,
  'keanu.agentToolCall.running': () => $localize`:@@keanu.agentToolCall.running:Running`,
  'keanu.agentToolCall.subagent': () => $localize`:@@keanu.agentToolCall.subagent:Called by a helper agent`,
  'keanu.agentToolCall.unknown': () => $localize`:@@keanu.agentToolCall.unknown:Unknown tool`,

  // The approval card: the request of the guard, the exact arguments, the decisions, expiry.
  'keanu.agentApproval.approve': () => $localize`:@@keanu.agentApproval.approve:Approve`,
  'keanu.agentApproval.argumentsHeading': () => $localize`:@@keanu.agentApproval.argumentsHeading:Exact arguments`,
  'keanu.agentApproval.argumentsHelp': () => $localize`:@@keanu.agentApproval.argumentsHelp:These are the values the action will use.`,
  'keanu.agentApproval.decidedAbandoned': () => $localize`:@@keanu.agentApproval.decidedAbandoned:You continued without it.`,
  'keanu.agentApproval.decidedAnswered': () => $localize`:@@keanu.agentApproval.decidedAnswered:You answered.`,
  'keanu.agentApproval.decidedApproved': () => $localize`:@@keanu.agentApproval.decidedApproved:You approved this.`,
  'keanu.agentApproval.decidedProposed': () => $localize`:@@keanu.agentApproval.decidedProposed:You sent changed arguments. You will be asked again.`,
  'keanu.agentApproval.decidedRejected': () => $localize`:@@keanu.agentApproval.decidedRejected:You rejected this.`,
  'keanu.agentApproval.dualHelp': () => $localize`:@@keanu.agentApproval.dualHelp:A second person must also approve this.`,
  'keanu.agentApproval.edit': () => $localize`:@@keanu.agentApproval.edit:Change the arguments`,
  'keanu.agentApproval.editCancel': () => $localize`:@@keanu.agentApproval.editCancel:Discard changes`,
  'keanu.agentApproval.editHelp': () =>
    $localize`:@@keanu.agentApproval.editHelp:Changed arguments are checked again, and you are asked again before anything runs.`,
  'keanu.agentApproval.editInvalid': () => $localize`:@@keanu.agentApproval.editInvalid:The arguments are not valid JSON.`,
  'keanu.agentApproval.editSend': () => $localize`:@@keanu.agentApproval.editSend:Send changed arguments`,
  'keanu.agentApproval.effectExternal': () => $localize`:@@keanu.agentApproval.effectExternal:Sends data outside`,
  'keanu.agentApproval.effectRead': () => $localize`:@@keanu.agentApproval.effectRead:Reads data`,
  'keanu.agentApproval.effectWrite': () => $localize`:@@keanu.agentApproval.effectWrite:Changes data`,
  'keanu.agentApproval.expired': () => $localize`:@@keanu.agentApproval.expired:This request expired. Nothing was done.`,
  'keanu.agentApproval.expiredContinue': () => $localize`:@@keanu.agentApproval.expiredContinue:Continue without it`,
  'keanu.agentApproval.expiresAt': (v) => $localize`:@@keanu.agentApproval.expiresAt:Valid until ${v['TIME']}:TIME:`,
  'keanu.agentApproval.formAnswer': () => $localize`:@@keanu.agentApproval.formAnswer:Your answer`,
  'keanu.agentApproval.formJson': () => $localize`:@@keanu.agentApproval.formJson:Answer as JSON`,
  'keanu.agentApproval.formSend': () => $localize`:@@keanu.agentApproval.formSend:Send answer`,
  'keanu.agentApproval.levelConfirm': () => $localize`:@@keanu.agentApproval.levelConfirm:Your confirmation`,
  'keanu.agentApproval.levelDual': () => $localize`:@@keanu.agentApproval.levelDual:A second person`,
  'keanu.agentApproval.levelStepUp': () => $localize`:@@keanu.agentApproval.levelStepUp:A stronger sign-in`,
  'keanu.agentApproval.reference': (v) => $localize`:@@keanu.agentApproval.reference:Reference ${v['HASH']}:HASH:`,
  'keanu.agentApproval.reject': () => $localize`:@@keanu.agentApproval.reject:Reject`,
  'keanu.agentApproval.serverChecks': () => $localize`:@@keanu.agentApproval.serverChecks:The server checks your answer again before anything runs.`,
  'keanu.agentApproval.stepUpFailed': () => $localize`:@@keanu.agentApproval.stepUpFailed:The sign-in check did not pass. Nothing was done.`,
  'keanu.agentApproval.stepUpMissing': () =>
    $localize`:@@keanu.agentApproval.stepUpMissing:A stronger sign-in is not available here, so this cannot be approved.`,
  'keanu.agentApproval.tainted': () => $localize`:@@keanu.agentApproval.tainted:Careful: this request includes content from outside sources.`,
  'keanu.agentApproval.taintedSources': () => $localize`:@@keanu.agentApproval.taintedSources:Where that content came from`,
  'keanu.agentApproval.termEffect': () => $localize`:@@keanu.agentApproval.termEffect:Effect`,
  'keanu.agentApproval.termLevel': () => $localize`:@@keanu.agentApproval.termLevel:Check required`,
  'keanu.agentApproval.termPolicy': () => $localize`:@@keanu.agentApproval.termPolicy:Policy version`,
  'keanu.agentApproval.termTool': () => $localize`:@@keanu.agentApproval.termTool:Action`,
  'keanu.agentApproval.title': () => $localize`:@@keanu.agentApproval.title:Approval needed`,
  'keanu.agentApproval.titleQuestion': () => $localize`:@@keanu.agentApproval.titleQuestion:The assistant needs your answer`,

  // The marker of a source (the untitled label is above) and the source panel.
  'keanu.agentCitation.label': (v) => $localize`:@@keanu.agentCitation.label:Source ${v['NUMBER']}:NUMBER:: ${v['TITLE']}:TITLE:`,
  'keanu.agentCitation.tooltip': (v) => $localize`:@@keanu.agentCitation.tooltip:${v['TITLE']}:TITLE: (${v['ORIGIN']}:ORIGIN:)`,
  'keanu.agentSources.close': () => $localize`:@@keanu.agentSources.close:Close sources`,
  'keanu.agentSources.empty': () => $localize`:@@keanu.agentSources.empty:This answer has no sources.`,
  'keanu.agentSources.locator': (v) => $localize`:@@keanu.agentSources.locator:Location: ${v['LOCATOR']}:LOCATOR:`,
  'keanu.agentSources.noLink': () => $localize`:@@keanu.agentSources.noLink:No link available`,
  'keanu.agentSources.open': (v) => $localize`:@@keanu.agentSources.open:Open source: ${v['TITLE']}:TITLE:`,
  'keanu.agentSources.origin': (v) => $localize`:@@keanu.agentSources.origin:From ${v['ORIGIN']}:ORIGIN:`,
  'keanu.agentSources.quote': () => $localize`:@@keanu.agentSources.quote:Quoted passage`,
  'keanu.agentSources.title': () => $localize`:@@keanu.agentSources.title:Sources`,
  'keanu.agentSources.untitled': () => $localize`:@@keanu.agentSources.untitled:Untitled source`,

  // The composer: the field, the one button, the keys, and why a message was not sent.
  'keanu.agentComposer.label': () => $localize`:@@keanu.agentComposer.label:Message`,
  'keanu.agentComposer.placeholder': () => $localize`:@@keanu.agentComposer.placeholder:Ask a question…`,
  'keanu.agentComposer.send': () => $localize`:@@keanu.agentComposer.send:Send`,
  'keanu.agentComposer.stop': () => $localize`:@@keanu.agentComposer.stop:Stop`,
  'keanu.agentComposer.stopping': () => $localize`:@@keanu.agentComposer.stopping:Stopping…`,
  'keanu.agentComposer.attach': () => $localize`:@@keanu.agentComposer.attach:Attach files`,
  'keanu.agentComposer.help': () => $localize`:@@keanu.agentComposer.help:Enter sends. Shift and Enter add a new line.`,
  'keanu.agentComposer.disclosure': () => $localize`:@@keanu.agentComposer.disclosure:Answers are generated by AI and can be wrong.`,
  'keanu.agentComposer.tooLong': (v) => $localize`:@@keanu.agentComposer.tooLong:The message is longer than ${v['MAX']}:MAX: characters.`,
  'keanu.agentComposer.empty': () => $localize`:@@keanu.agentComposer.empty:Write a message to send it.`,
  'keanu.agentComposer.busy': () => $localize`:@@keanu.agentComposer.busy:An answer is in progress. Wait for it or stop it before sending.`,
  'keanu.agentComposer.filesWait': () => $localize`:@@keanu.agentComposer.filesWait:Wait for the files to finish uploading.`,
  'keanu.agentComposer.sendFailed': () => $localize`:@@keanu.agentComposer.sendFailed:The message was not sent. Your text is still here.`,

  // The files of the composer.
  'keanu.agentAttachments.list': () => $localize`:@@keanu.agentAttachments.list:Attachments`,
  'keanu.agentAttachments.uploading': (v) => $localize`:@@keanu.agentAttachments.uploading:Uploading ${v['NAME']}:NAME:`,
  'keanu.agentAttachments.progress': (v) => $localize`:@@keanu.agentAttachments.progress:Upload progress for ${v['NAME']}:NAME:`,
  'keanu.agentAttachments.ready': (v) => $localize`:@@keanu.agentAttachments.ready:${v['NAME']}:NAME: is ready`,
  'keanu.agentAttachments.remove': (v) => $localize`:@@keanu.agentAttachments.remove:Remove ${v['NAME']}:NAME:`,
  'keanu.agentAttachments.drop': () => $localize`:@@keanu.agentAttachments.drop:Drop files here to attach them`,
  'keanu.agentAttachments.tooLarge': (v) => $localize`:@@keanu.agentAttachments.tooLarge:${v['NAME']}:NAME: is larger than ${v['SIZE']}:SIZE:.`,
  'keanu.agentAttachments.wrongType': (v) => $localize`:@@keanu.agentAttachments.wrongType:${v['NAME']}:NAME: is not a type of file that can be attached.`,
  'keanu.agentAttachments.tooMany': (v) => $localize`:@@keanu.agentAttachments.tooMany:You can attach up to ${v['COUNT']}:COUNT: files.`,
  'keanu.agentAttachments.failed': (v) => $localize`:@@keanu.agentAttachments.failed:${v['NAME']}:NAME: could not be uploaded.`,

  // Suggestions, and what is done with an answer.
  'keanu.agentSuggestions.label': () => $localize`:@@keanu.agentSuggestions.label:Suggestions`,
  'keanu.agentActions.copy': () => $localize`:@@keanu.agentActions.copy:Copy answer`,
  'keanu.agentActions.copied': () => $localize`:@@keanu.agentActions.copied:Answer copied`,

  // The reasoning of the model.
  'keanu.agentReasoning.thinking': () => $localize`:@@keanu.agentReasoning.thinking:Thinking…`,
  'keanu.agentReasoning.thought': (v) => $localize`:@@keanu.agentReasoning.thought:Thought for ${v['SECONDS']}:SECONDS: s`,
  'keanu.agentReasoning.thoughtDone': () => $localize`:@@keanu.agentReasoning.thoughtDone:Thought`,

  // The status line (src/model/status.ts chooses among them).
  'keanu.agentActivity.connecting': () => $localize`:@@keanu.agentActivity.connecting:Connecting…`,
  'keanu.agentActivity.thinking': () => $localize`:@@keanu.agentActivity.thinking:Thinking…`,
  'keanu.agentActivity.writing': () => $localize`:@@keanu.agentActivity.writing:Writing the answer…`,
  'keanu.agentActivity.tool': (v) => $localize`:@@keanu.agentActivity.tool:Using ${v['TOOL']}:TOOL:…`,
  'keanu.agentActivity.subagent': (v) => $localize`:@@keanu.agentActivity.subagent:Working with ${v['NAME']}:NAME:…`,
  'keanu.agentActivity.approval': () => $localize`:@@keanu.agentActivity.approval:Waiting for your decision`,
  'keanu.agentActivity.reconnecting': () => $localize`:@@keanu.agentActivity.reconnecting:Connection lost. Reconnecting…`,
} satisfies Labels;

/** The ids of the texts the package has so far. */
export type AgentLabelId = keyof typeof LABELS;

/** A text of the package in the language of the page, its placeholders filled with `values`. */
export function agentLabel(id: AgentLabelId, values: Values = {}): string {
  return LABELS[id](values);
}
