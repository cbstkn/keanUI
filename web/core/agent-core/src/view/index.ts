// @keanui/agent-core/view: what an interface shows of a thread, worked out the same for every adapter (ADR-0019,
// item 4): what the status region says and how often, the status line of a run, how the list of messages follows the
// answer, the numbers of the sources, what a tool card shows, and what an approval card or a question form draws and
// sends. A separate entry, so that the client alone stays within its budget.
export { admit, announcements, MAX_ANNOUNCEMENTS_PER_RUN, NOTHING_SPOKEN, type Announcement, type AnnouncementId, type Spoken } from './announce.ts';
export { statusLine, type StatusId, type StatusLine } from './status.ts';
export { FOLLOW_WITHIN, FOLLOWING, scrollPolicy, type ScrollEvent, type ScrollState } from './scroll.ts';
export { citationNumbers, locatorText } from './citations.ts';
export { prettyJson, resultText, TOOL_TEXT_LIMIT, toolTone, type ToolTone } from './tool.ts';
export { approvalView, decisionsComplete, readConfirmation, toResumeEntry, type ApprovalView, type ConfirmationRequest, type Decision } from './approval.ts';
export { flatFields, formAnswer, readJson, type FieldKind, type FormField, type FormValues } from './form.ts';
export { createBranches, type BranchAction, type Branches } from './branches.ts';
