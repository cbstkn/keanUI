import type { InputSignal, Type } from '@angular/core';
import type { Message, Part } from '@keanui/agent-core';

import { KeanuAgentActions } from '../actions/actions';
import { KeanuAgentReasoning } from '../reasoning/reasoning';
import { KeanuAgentToolCall } from '../tool-call/tool-call';

/** A component that draws one part of a message: it takes the part as its `part` input. */
export interface PartRenderer<P extends Part = Part> {
  readonly part: InputSignal<P>;
}

/** The kinds of part a message hands to a component of their own. Text and files it draws itself. */
export type RenderedPartType = Exclude<Part['type'], 'text' | 'file'>;

/**
 * The component of each kind of part: `reasoning`, `tool`, `activity`, `data`. A kind without one is not drawn.
 * This table is the one place a part's component is named: the message reads it, and nothing else does.
 */
export const PART_RENDERERS: { readonly [K in RenderedPartType]?: Type<PartRenderer<Extract<Part, { type: K }>>> } = {
  reasoning: KeanuAgentReasoning,
  tool: KeanuAgentToolCall,
};

/** The component under a finished answer (copy, and what goes with it): it takes the message as its `message` input. */
export const MESSAGE_ACTIONS: Type<{ readonly message: InputSignal<Message> }> | undefined = KeanuAgentActions;
