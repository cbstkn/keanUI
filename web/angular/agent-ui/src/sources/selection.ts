import { inject, Injectable, InjectionToken, signal, type Signal } from '@angular/core';
import type { Message } from '@keanui/agent-core';

/** The source a marker was pressed for: in which message, which source, and the number the marker shows. */
export interface SourceSelection {
  readonly messageId: string;
  readonly sourceId: string;
  readonly number: number;
}

/**
 * Which source of which message the reader asked for, shared by the markers in the text (pressed while their source
 * is the one), the cited passages (marked), and the source panel (which opens on it). A conversation has one, with
 * its `provideAgentThread`.
 */
@Injectable()
export class AgentSourceSelection {
  private readonly current = signal<SourceSelection | null>(null);
  private readonly listeners = new Set<(selection: SourceSelection, trigger: HTMLElement | null) => void>();
  readonly selected: Signal<SourceSelection | null> = this.current.asReadonly();

  /**
   * A marker was pressed. Pressed again while its source is the one selected, it lets it go; otherwise it selects it
   * and whoever listens (the panel) is told, with the marker to give the focus back to.
   */
  activate(selection: SourceSelection, trigger: HTMLElement | null): void {
    const now = this.current();
    if (now && now.messageId === selection.messageId && now.sourceId === selection.sourceId) {
      this.current.set(null);
      return;
    }
    this.current.set(selection);
    for (const listener of [...this.listeners]) listener(selection, trigger);
  }

  clear(): void {
    this.current.set(null);
  }

  /** Called on every selection; returns how to stop. */
  listen(listener: (selection: SourceSelection, trigger: HTMLElement | null) => void): () => void {
    this.listeners.add(listener);
    return () => this.listeners.delete(listener);
  }
}

/** The message a marker or a cited passage is in: the message component provides itself. */
export interface MessageScope {
  readonly message: Signal<Message>;
}
export const KEANU_AGENT_MESSAGE = new InjectionToken<MessageScope>('KEANU_AGENT_MESSAGE');

/** The selection of the conversation and the message around, where there are; markdown drawn on its own has neither. */
export function injectSourceContext(): { readonly selection: AgentSourceSelection | null; readonly scope: MessageScope | null } {
  return { selection: inject(AgentSourceSelection, { optional: true }), scope: inject(KEANU_AGENT_MESSAGE, { optional: true }) };
}
