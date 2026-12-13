// What a person approves is what they were shown: the guard's confirmation
// request on the interrupt. An answer names that confirmation, so it is never
// applied to arguments nobody saw, and only an explicit `true` runs a call.
import { AgentCoreError, EXTENSION_NAMESPACE } from './errors.ts';
import type { Interrupt, Json, JsonObject, ResumeEntry } from './wire.ts';

/** The guard's request for a decision (contracts/agent-stream/extensions.schema.json, `ConfirmationRequest`). */
export interface Confirmation {
  readonly id: string;
  readonly tool: string;
  readonly effect: 'read' | 'write' | 'external';
  readonly level: 'none' | 'notify' | 'confirm' | 'step-up' | 'dual';
  readonly summary: readonly { readonly label: string; readonly value: string }[];
  readonly tainted: boolean;
  readonly sources: readonly { readonly kind: string; readonly ref: string }[];
  readonly argumentsHash: string;
  readonly policyVersion: string;
  readonly expiresAt: string;
}

const isObject = (value: unknown): value is JsonObject => typeof value === 'object' && value !== null && !Array.isArray(value);

/**
 * The confirmation an interrupt asks about, or nothing when it carries none
 * with an id and a hash. Only those two are checked: the rest is as the server
 * sent it, and a card checks a field before it shows it.
 */
export function confirmationOf(interrupt: Interrupt): Confirmation | undefined {
  const ours = interrupt.metadata?.[EXTENSION_NAMESPACE];
  const confirmation = isObject(ours) ? ours['confirmation'] : undefined;
  return isObject(confirmation) && typeof confirmation['id'] === 'string' && typeof confirmation['argumentsHash'] === 'string' ? (confirmation as unknown as Confirmation) : undefined;
}

/**
 * The answer to a tool approval: `true` approves the call as shown, `false`
 * refuses it, and `{ proposedArgs }` refuses it and proposes other arguments,
 * which the server checks as a new call with a new confirmation. Each names
 * the confirmation it answers. Throws `not_applicable` for an interrupt without
 * one: such a call cannot be approved, only cancelled.
 */
export function approvalAnswer(interrupt: Interrupt, decision: boolean | { readonly proposedArgs: JsonObject }): ResumeEntry {
  const confirmation = confirmationOf(interrupt);
  if (!confirmation) throw new AgentCoreError('not_applicable', 'the interrupt asks for no confirmation');
  const proposal = typeof decision === 'object' ? { proposedArgs: decision.proposedArgs } : {};
  return { interruptId: interrupt.id, status: 'resolved', payload: { approved: decision === true, confirmationId: confirmation.id, argumentsHash: confirmation.argumentsHash, ...proposal } };
}

/** Whether an answer approves the call its interrupt names: exactly `true`, naming the confirmation shown, and nothing more. */
export function approves(answer: ResumeEntry, interrupt: Interrupt): boolean {
  const confirmation = confirmationOf(interrupt);
  const payload: Json | undefined = answer.payload;
  return (
    answer.status === 'resolved' &&
    confirmation !== undefined &&
    isObject(payload) &&
    Object.keys(payload).length === 3 &&
    payload['approved'] === true &&
    payload['confirmationId'] === confirmation.id &&
    payload['argumentsHash'] === confirmation.argumentsHash
  );
}
