/** The name token of the extension events and metadata key: the one place an export renames. */
export const EXTENSION_NAMESPACE = 'keanu';

/** A name from the stream, shortened for a warning: it is not ours to print whole. */
export const clip = (text: string) => (text.length > 80 ? `${text.slice(0, 80)}…` : text);

export type ErrorCode =
  /** A field the protocol describes carries a value its schema rejects. */
  | 'malformed_event'
  /** Events in an order the protocol forbids. */
  | 'sequence_violation'
  /** A frame past the next sequence number: one was lost on the way, and the reader reads again from its last. */
  | 'sequence_gap'
  /** A frame that is not one JSON object, has no usable sequence number, or is larger than the limit. */
  | 'malformed_frame'
  /** The server refused the request before any run started. */
  | 'rejected'
  /** The connection failed or ended before the run did. */
  | 'truncated'
  /** A run is going, so another cannot start. */
  | 'busy'
  /** There is nothing to retry, stop or answer. */
  | 'not_applicable'
  /** An answer set that leaves an interrupt open. */
  | 'resume_incomplete'
  /** An answer to an interrupt whose time is over. */
  | 'interrupt_expired'
  /** An attachment the adapter refused or could not upload. */
  | 'attachment_failed';

/** Every error this package throws. `message` is ours and names a place, never a value from the stream. */
export class AgentCoreError extends Error {
  readonly code: ErrorCode;
  /** The HTTP status, when the server answered with one. */
  readonly status?: number;
  /** The problem body the server sent, as it came: untrusted. */
  readonly problem?: unknown;

  constructor(code: ErrorCode, message: string, detail?: { status?: number; problem?: unknown }) {
    super(message);
    this.name = 'AgentCoreError';
    this.code = code;
    if (detail?.status !== undefined) this.status = detail.status;
    if (detail?.problem !== undefined) this.problem = detail.problem;
  }
}
