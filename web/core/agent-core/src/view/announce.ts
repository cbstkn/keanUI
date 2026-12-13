// What the status region says, and how often. A screen reader hears a run a few times (it started, it lost its
// connection, it ended and how), never the text as it grows: the words come from what the run's status did between
// two threads, not from what arrived. Framework-free, so both adapters can share it.
import type { RunStatus, Thread } from '../thread.ts';

/** The texts the status region can say. */
export type AnnouncementId = `keanu.agentThread.announce${'Started' | 'Reconnecting' | 'NeedsAnswer' | 'Failed' | 'Stopped' | 'Ready'}`;

export interface Announcement {
  readonly id: AnnouncementId;
  readonly values?: Readonly<Record<string, string | number>>;
  /** A failure: said at once where the announcer can interrupt. */
  readonly urgent: boolean;
}

/** The most a run says from the moment it starts to the moment it rests: started, reconnecting, how it ended, and one to spare. */
export const MAX_ANNOUNCEMENTS_PER_RUN = 4;

/** The statuses of a run that is going. The others rest: nothing arrives until someone acts. */
const WORKING: readonly RunStatus[] = ['submitted', 'streaming', 'reconnecting'];

const STARTED: Announcement = { id: 'keanu.agentThread.announceStarted', urgent: false };
const RECONNECTING: Announcement = { id: 'keanu.agentThread.announceReconnecting', urgent: false };

/** How a run that rests ended, in the words for it; nothing for a thread that has had no run. */
function outcome(next: Thread): readonly Announcement[] {
  const { status, end } = next.run;
  if (status === 'awaiting-input') return [{ id: 'keanu.agentThread.announceNeedsAnswer', urgent: false }];
  if (status === 'error') return [{ id: 'keanu.agentThread.announceFailed', urgent: true }];
  if (end === 'stopped') return [{ id: 'keanu.agentThread.announceStopped', urgent: false }];
  return end === 'complete' ? [{ id: 'keanu.agentThread.announceReady', urgent: false }] : [];
}

/**
 * What to say when the thread went from `previous` to `next`: that a run started, that its connection was lost,
 * or how it ended (ready, stopped, waiting for an answer, failed). Text that grew says nothing.
 */
export function announcements(previous: Thread, next: Thread): readonly Announcement[] {
  const before = previous.run;
  const now = next.run;
  const sameRun = before.runId === now.runId;
  const wasWorking = WORKING.includes(before.status);
  if (WORKING.includes(now.status)) {
    if (!wasWorking || !sameRun) return [STARTED];
    return now.status === 'reconnecting' && before.status !== 'reconnecting' ? [RECONNECTING] : [];
  }
  // At rest before and after, with nothing of the run changed: a suggestion or a warning arrived.
  if (!wasWorking && sameRun && before.status === now.status && before.end === now.end) return [];
  return outcome(next);
}

/** What a run has said so far. */
export interface Spoken {
  readonly count: number;
  readonly reconnecting: boolean;
}

export const NOTHING_SPOKEN: Spoken = { count: 0, reconnecting: false };

/**
 * Which of the proposed announcements are said, given what the run has said: a lost connection once per run however
 * often it is lost, and never more than `MAX_ANNOUNCEMENTS_PER_RUN` in all. A run that starts counts from nothing.
 */
export function admit(spoken: Spoken, proposed: readonly Announcement[]): { readonly spoken: Spoken; readonly say: readonly Announcement[] } {
  const say: Announcement[] = [];
  let { count, reconnecting } = spoken;
  for (const announcement of proposed) {
    if (announcement.id === STARTED.id) {
      count = 0;
      reconnecting = false;
    }
    const again = announcement.id === RECONNECTING.id && reconnecting;
    if (again || count >= MAX_ANNOUNCEMENTS_PER_RUN) continue;
    reconnecting ||= announcement.id === RECONNECTING.id;
    count++;
    say.push(announcement);
  }
  return { spoken: { count, reconnecting }, say };
}
