// A frame from a transport, through the decoder, into the reducer: the one
// path every event takes, whether it came from the network, a resume or a
// recorded file.
import { decodeAgUi, isWarning } from './decode.ts';
import { AgentCoreError } from './errors.ts';
import { placeFrame, reduce } from './reduce.ts';
import type { Thread, Warning } from './thread.ts';
import type { SequencedEvent } from './wire.ts';

/**
 * Decodes one frame and applies it. A frame already applied changes nothing; a
 * dropped event or a stripped field leaves a warning in the thread.
 * Throws `AgentCoreError` (`malformed_event`, `malformed_frame`, `sequence_violation`) when the frame breaks the protocol,
 * and `sequence_gap` when frames before it are missing: nothing of it is applied, and the reader reads again after `lastSeq`.
 */
export function applyFrame(thread: Thread, frame: SequencedEvent): Thread {
  const { seq, event } = frame;
  // Placed by its number before it is decoded: a frame that is not the next one is never read.
  if (placeFrame(thread, seq, typeof event === 'object' && event !== null ? event : {})) return thread;
  const stripped: Warning[] = [];
  const decoded = decodeAgUi(event, (warning) => stripped.push(warning));
  let next = thread;
  for (const warning of stripped) next = reduce(next, { type: 'local.warning', warning: { ...warning, seq } });
  return isWarning(decoded) ? reduce(next, { type: 'local.warning', warning: decoded }, seq) : reduce(next, decoded, seq);
}

/**
 * Folds a whole recorded stream, as the golden files of the contract define it:
 * frames in order; a frame that breaks the protocol fails the run and ends the
 * fold; a recording that ends with its run still open, or that misses a frame,
 * is a truncated run.
 */
export function foldRecording(thread: Thread, recording: Iterable<SequencedEvent>): Thread {
  let next = thread;
  for (const frame of recording) {
    try {
      next = applyFrame(next, frame);
    } catch (error) {
      if (!(error instanceof AgentCoreError)) throw error;
      // A missing frame cuts the recording there, as a lost connection would.
      if (error.code === 'sequence_gap') break;
      return reduce(next, { type: 'local.failed', error: { code: error.code, message: error.message } });
    }
  }
  return next.run.active ? reduce(next, { type: 'local.truncated' }) : next;
}
