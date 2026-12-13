import type { ConfirmationRequest, Decision, HomeDataSource } from './model.js';

export function confirmationSeconds(expiresAt: string, now: number): number {
  const difference = Date.parse(expiresAt) - now;
  return Number.isFinite(difference) ? Math.max(0, Math.ceil(difference / 1000)) : 0;
}

export async function submitDecision<T>(
  request: ConfirmationRequest,
  decision: Decision,
  source: { stepUp?: HomeDataSource['stepUp']; decide(id: string, decision: Decision): T },
  clock: () => number,
  isCurrent: () => boolean,
): Promise<Awaited<T> | null> {
  const valid = () => isCurrent() && confirmationSeconds(request.expiresAt, clock()) > 0;
  if (!valid()) return null;
  if (decision === 'approve' && request.level === 'step_up' && await source.stepUp?.(request) !== true) return null;
  return valid() ? await source.decide(request.id, decision) : null;
}
