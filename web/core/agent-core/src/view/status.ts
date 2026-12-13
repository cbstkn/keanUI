// The one visible line that says what a run is doing now: connecting, thinking, writing, using a tool, waiting for
// a decision, reconnecting. Nothing while no run is going. Framework-free.
import type { Thread, ToolPart } from '../thread.ts';

/** The texts of the status line. */
export type StatusId = `keanu.agentActivity.${'connecting' | 'reconnecting' | 'approval' | 'writing' | 'thinking' | 'tool' | 'subagent'}`;

export interface StatusLine {
  readonly id: StatusId;
  /** `TOOL` and `NAME` are the tool's name as the stream gave it: untrusted text, to show as text or to look up. */
  readonly values?: Readonly<Record<string, string | number>>;
}

function tools(thread: Thread): readonly ToolPart[] {
  const head = thread.head !== null && Object.hasOwn(thread.messages, thread.head) ? thread.messages[thread.head] : undefined;
  return head?.role === 'assistant' ? head.parts.filter((part) => part.type === 'tool') : [];
}

/** A tool at work; a tool that runs another agent is said as working with it. */
function using(tool: ToolPart): StatusLine {
  return tool.subagentRunId === undefined
    ? { id: 'keanu.agentActivity.tool', values: { TOOL: tool.name } }
    : { id: 'keanu.agentActivity.subagent', values: { NAME: tool.name } };
}

export function statusLine(thread: Thread): StatusLine | null {
  switch (thread.run.status) {
    case 'idle':
    case 'error':
      return null;
    case 'submitted':
      return { id: 'keanu.agentActivity.connecting' };
    case 'reconnecting':
      return { id: 'keanu.agentActivity.reconnecting' };
    case 'awaiting-input':
      return { id: 'keanu.agentActivity.approval' };
  }
  const calls = tools(thread);
  // What the run opened last and has not closed says what it is doing.
  for (const key of thread.run.open.toReversed()) {
    if (key.startsWith('text:')) return { id: 'keanu.agentActivity.writing' };
    if (key.startsWith('reasoning:')) return { id: 'keanu.agentActivity.thinking' };
    const call = key.startsWith('tool:') ? calls.find((tool) => tool.id === key.slice(5)) : undefined;
    if (call) return using(call);
  }
  // Between the end of a call's arguments and its result nothing is open: the call is running.
  const running = calls.findLast((tool) => tool.state === 'running');
  return running ? using(running) : { id: 'keanu.agentActivity.thinking' };
}
