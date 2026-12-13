// @keanui/agent-core: the framework-free client of the agent stream.
// Everything an interface needs is exported from here; nothing else is public.
export { AgentCoreError, EXTENSION_NAMESPACE, type ErrorCode } from './errors.ts';
export { parseSse, readBody, type SseEvent, type SseOptions } from './sse.ts';
export { decodeAgUi, isWarning } from './decode.ts';
export { isReplay, reduce, type LocalAction } from './reduce.ts';
export { applyFrame, foldRecording } from './fold.ts';
export { applyPatch, type PatchResult } from './patch.ts';
export { toUtf16Range } from './text.ts';
export { toRunMessages } from './input.ts';
export { approvalAnswer, confirmationOf, type Confirmation } from './approval.ts';
export { agUiHttpTransport, fakeTransport, manualClock, systemClock, type Clock, type FakeCall, type FakeTransport, type HttpTransportOptions, type ManualClock, type Timing, type Transport } from './transport.ts';
export { createThread, type CreateThreadOptions, type OutgoingMessage, type ThreadController } from './controller.ts';
export {
  attachmentParts,
  attachmentsReady,
  createAttachments,
  reduceAttachments,
  type Attachment,
  type AttachmentAction,
  type AttachmentAdapter,
  type AttachmentFile,
  type AttachmentsController,
  type AttachmentStatus,
} from './attachments.ts';
export {
  currentStep,
  emptyThread,
  visiblePath,
  type ActivityPart,
  type ChunkStream,
  type Citation,
  type DataPart,
  type EndReason,
  type FilePart,
  type Grounding,
  type Locator,
  type Message,
  type Part,
  type ReasoningPart,
  type Role,
  type RunError,
  type RunState,
  type RunStatus,
  type Source,
  type TextPart,
  type Thread,
  type ToolPart,
  type ToolState,
  type Warning,
  type WarningCode,
} from './thread.ts';
export type { AgentEvent, Content, ContentPart, EventOf, Interrupt, Json, JsonObject, PartSource, PatchOperation, ResumeEntry, RunInput, RunOutcome, SequencedEvent, TextRole, TokenUsage, WireMessage, WireToolCall } from './wire.ts';
