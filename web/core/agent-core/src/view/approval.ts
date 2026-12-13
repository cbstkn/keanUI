// What an approval card shows and what it sends. The card is drawn from an open interrupt of the run and from
// nothing the model wrote: the confirmation request of the guard (read field by field, and dropped whole when any
// field is not what the contract says), the exact arguments of the tool part the interrupt names, and the time it
// expires by the thread's clock. A decision becomes one resume entry; the server checks it again whatever it says.
// Framework-free, so that the other adapter can share it.
import { approvalAnswer, type Confirmation } from '../approval.ts';
import { AgentCoreError, EXTENSION_NAMESPACE } from '../errors.ts';
import { visiblePath, type Thread, type ToolPart } from '../thread.ts';
import type { Interrupt, Json, JsonObject, ResumeEntry } from '../wire.ts';

/**
 * The confirmation a guard asks for before an action with an effect: the contract's `ConfirmationRequest`, here read
 * strictly (every field checked), where `confirmationOf` checks only the two an answer names.
 */
export type ConfirmationRequest = Confirmation;

const EFFECTS: readonly string[] = ['read', 'write', 'external'];
const LEVELS: readonly string[] = ['none', 'notify', 'confirm', 'step-up', 'dual'];
const FIELDS: readonly string[] = ['id', 'tool', 'effect', 'level', 'summary', 'tainted', 'sources', 'argumentsHash', 'policyVersion', 'expiresAt'];

type Fields = Readonly<Record<string, unknown>>;

/** An object of exactly these own keys, each a string. */
function strings(value: unknown, keys: readonly string[]): value is Readonly<Record<string, string>> {
  return exactly(value, keys) && keys.every((key) => typeof value[key] === 'string');
}

/** A plain object whose own keys are exactly `keys`. */
function exactly(value: unknown, keys: readonly string[]): value is Fields {
  if (typeof value !== 'object' || value === null || Array.isArray(value)) return false;
  const own = Object.keys(value);
  return own.length === keys.length && keys.every((key) => Object.hasOwn(value, key));
}

/** A list of objects of exactly these keys, each a string, copied. */
function rows<K extends string>(value: unknown, keys: readonly K[]): Readonly<Record<K, string>>[] | undefined {
  if (!Array.isArray(value) || !value.every((row) => strings(row, keys))) return undefined;
  return value.map((row: Readonly<Record<K, string>>) => Object.fromEntries(keys.map((key) => [key, row[key]])) as Record<K, string>);
}

/**
 * The confirmation request an interrupt carries in `metadata.keanu.confirmation`, when every field is there, of its
 * type and among its values, and no other field is: a request that is anything else is not shown at all, since the
 * card must not present half of what the guard asked.
 */
export function readConfirmation(interrupt: Interrupt): ConfirmationRequest | undefined {
  const metadata = interrupt.metadata;
  const ours: unknown = metadata !== undefined && Object.hasOwn(metadata, EXTENSION_NAMESPACE) ? metadata[EXTENSION_NAMESPACE] : undefined;
  if (typeof ours !== 'object' || ours === null || !Object.hasOwn(ours, 'confirmation')) return undefined;
  const request = (ours as Fields)['confirmation'];
  if (!exactly(request, FIELDS)) return undefined;
  const { id, tool, effect, level, tainted, argumentsHash, policyVersion, expiresAt } = request;
  if (typeof id !== 'string' || id === '' || typeof tool !== 'string' || typeof argumentsHash !== 'string' || argumentsHash === '') return undefined;
  if (typeof policyVersion !== 'string' || typeof expiresAt !== 'string' || Number.isNaN(Date.parse(expiresAt))) return undefined;
  if (typeof effect !== 'string' || !EFFECTS.includes(effect) || typeof level !== 'string' || !LEVELS.includes(level) || typeof tainted !== 'boolean') return undefined;
  const summary = rows(request['summary'], ['label', 'value']);
  const sources = rows(request['sources'], ['kind', 'ref']);
  if (!summary || !sources) return undefined;
  return {
    id,
    tool,
    effect: effect as ConfirmationRequest['effect'],
    level: level as ConfirmationRequest['level'],
    summary,
    tainted,
    sources,
    argumentsHash,
    policyVersion,
    expiresAt,
  };
}

/** Everything an approval card draws, worked out once from the thread, the interrupt and the time. */
export interface ApprovalView {
  readonly interrupt: Interrupt;
  /** `approval` for a call that waits for a decision; `question` for an answer the run asks for. */
  readonly kind: 'approval' | 'question';
  readonly confirmation?: ConfirmationRequest;
  /** The tool part of the call the interrupt names, on the visible path. */
  readonly tool?: ToolPart;
  /** The exact arguments of that call, as text: indented JSON when that reads back to the same text, else as they came. */
  readonly argumentsText: string;
  /** When it expires (ms): the earlier of the interrupt's time and the request's. */
  readonly expiresAt?: number;
  readonly expired: boolean;
  /** It can be approved: an approval with a confirmation of the guard to name, still open. */
  readonly canApprove: boolean;
  /** Other arguments can be proposed: an approval that can be approved and whose call is shown. */
  readonly canEdit: boolean;
  readonly needsStepUp: boolean;
  readonly needsSecondPerson: boolean;
}

/** The newest tool part of this id on the visible path. */
function toolPart(thread: Thread, toolCallId: string): ToolPart | undefined {
  for (const message of visiblePath(thread).toReversed()) {
    const part = message.parts.find((item): item is ToolPart => item.type === 'tool' && item.id === toolCallId);
    if (part) return part;
  }
  return undefined;
}

/** The arguments as the call sent them: indented only when nothing of the text is lost by reading it as JSON. */
function argumentsText(tool: ToolPart): string {
  return tool.args !== undefined && JSON.stringify(tool.args) === tool.argsText ? JSON.stringify(tool.args, null, 2) : tool.argsText;
}

/** The earlier of the times that can be read; none when neither can. */
function earliest(...times: readonly (string | undefined)[]): number | undefined {
  const read = times.map((time) => (time === undefined ? Number.NaN : Date.parse(time))).filter((time) => !Number.isNaN(time));
  return read.length === 0 ? undefined : Math.min(...read);
}

export function approvalView(thread: Thread, interrupt: Interrupt, now: number): ApprovalView {
  const confirmation = readConfirmation(interrupt);
  const tool = interrupt.toolCallId === undefined ? undefined : toolPart(thread, interrupt.toolCallId);
  const kind = interrupt.toolCallId !== undefined || confirmation !== undefined ? 'approval' : 'question';
  const expiresAt = earliest(interrupt.expiresAt, confirmation?.expiresAt);
  // The same instant as the controller, which refuses an answer to an interrupt at or past its time.
  const expired = expiresAt !== undefined && expiresAt <= now;
  return {
    interrupt,
    kind,
    ...(confirmation ? { confirmation } : {}),
    ...(tool ? { tool } : {}),
    argumentsText: tool ? argumentsText(tool) : '',
    ...(expiresAt === undefined ? {} : { expiresAt }),
    expired,
    canApprove: kind === 'approval' && confirmation !== undefined && !expired,
    canEdit: kind === 'approval' && confirmation !== undefined && tool !== undefined && !expired,
    needsStepUp: confirmation?.level === 'step-up',
    needsSecondPerson: confirmation?.level === 'dual',
  };
}

/** What the person decided on one card. */
export type Decision =
  | { readonly kind: 'approve' }
  | { readonly kind: 'propose'; readonly proposedArgs: JsonObject }
  | { readonly kind: 'reject' }
  | { readonly kind: 'answer'; readonly payload: Json }
  | { readonly kind: 'abandon' };

const isObject = (value: unknown): value is JsonObject => typeof value === 'object' && value !== null && !Array.isArray(value);

/**
 * The resume entry of a decision, as the contract's `ApprovalPayload` for a tool approval: `approved`, and the
 * `confirmationId` and `argumentsHash` of the confirmation the card showed, so an answer is never applied to arguments
 * nobody saw. Changed arguments are a proposal, never an approval: `approved: false` with `proposedArgs` whole, which
 * the server checks as a new call and asks about again. A call without a confirmation can only be refused, which
 * cancels it. An expired request can only be left or refused: approving, proposing or answering it throws.
 */
export function toResumeEntry(view: ApprovalView, decision: Decision): ResumeEntry {
  const interrupt = view.interrupt;
  if ((decision.kind === 'approve' || decision.kind === 'propose' || decision.kind === 'answer') && view.expired) {
    throw new AgentCoreError('interrupt_expired', 'an expired request can only be left or refused');
  }
  switch (decision.kind) {
    case 'approve':
      if (!view.canApprove) throw new AgentCoreError('not_applicable', 'a call without a confirmation of the guard cannot be approved');
      return approvalAnswer(interrupt, true);
    case 'propose':
      if (!view.canEdit) throw new AgentCoreError('not_applicable', 'the arguments of a call that is not shown, or not confirmed, cannot be changed');
      if (!isObject(decision.proposedArgs)) throw new AgentCoreError('not_applicable', 'proposed arguments are an object');
      return approvalAnswer(interrupt, { proposedArgs: decision.proposedArgs });
    case 'reject':
      return view.confirmation ? approvalAnswer(interrupt, false) : { interruptId: interrupt.id, status: 'cancelled' };
    case 'answer':
      return { interruptId: interrupt.id, status: 'resolved', payload: decision.payload };
    case 'abandon':
      return { interruptId: interrupt.id, status: 'cancelled' };
  }
}

/** Every open interrupt has a decision: the answers can go, in one call. With none open there is nothing to send. */
export function decisionsComplete(interrupts: readonly Interrupt[], decisions: ReadonlyMap<string, Decision>): boolean {
  return interrupts.length > 0 && interrupts.every((interrupt) => decisions.has(interrupt.id));
}
