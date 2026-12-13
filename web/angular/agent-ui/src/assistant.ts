import { booleanAttribute, ChangeDetectionStrategy, Component, inject, input, output, type Provider } from '@angular/core';
import { agUiHttpTransport, type AttachmentAdapter, type OutgoingMessage } from '@keanui/agent-core';
import type { McpHost } from '@keanui/agent-core/mcp';
import type { Width } from '@keanui/ui';

import { KeanuAgentActivity } from './activity/activity';
import { provideAgentAttachments, type AgentAttachmentLimits } from './attachments/service';
import { KeanuAgentComposer } from './composer/composer';
import { KEANU_AGENT_MCP, KeanuAgentMcp } from './mcp';
import { KeanuAgentMessages } from './messages/messages';
import { KeanuAgentSources, type SourceOpened } from './sources/sources';
import { provideAgentUi, type AgentUiOptions } from './thread/options';
import { injectAgentThread, provideAgentThread, type AgentThreadOptions } from './thread/store';
import { KeanuAgentThread, type AgentThreadLayout } from './thread/thread';

export type AssistantOptions = Omit<AgentThreadOptions, 'transport'> & {
  readonly mcp?: McpHost;
  readonly attachments?: AttachmentAdapter<File>;
  readonly limits?: AgentAttachmentLimits;
  readonly ui?: AgentUiOptions;
} & (
  | { readonly endpoint: string; readonly transport?: never }
  | { readonly endpoint?: never; readonly transport: AgentThreadOptions['transport'] }
);

/** One provider per conversation. Hosting the provider on a component gives each instance its own session. */
export function provideAssistant(options: AssistantOptions): Provider[] {
  const { mcp, endpoint, transport, attachments, limits, ui, ...thread } = options;
  if (thread.initial && thread.initial.id !== thread.threadId) throw new Error('The saved thread belongs to a different conversation');
  return [
    ...provideAgentThread(() => ({ ...thread, transport: transport ?? agUiHttpTransport({ baseUrl: endpoint }) })),
    { provide: KEANU_AGENT_MCP, useValue: mcp ?? null },
    provideAgentUi({ reasoning: 'hidden', ...ui }),
    ...(attachments ? [provideAgentAttachments(() => attachments, limits)] : []),
  ];
}

/** The standard conversation. Custom compositions can use the same provider with the individual parts instead. */
@Component({
  selector: 'keanu-agent-assistant',
  imports: [KeanuAgentActivity, KeanuAgentMcp, KeanuAgentThread, KeanuAgentMessages, KeanuAgentSources, KeanuAgentComposer],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <keanu-agent-thread [layout]="layout()" [width]="width()">
      <keanu-agent-messages />
      <keanu-agent-sources (opened)="opened.emit($event)" />
      <keanu-agent-activity />
      @if (mcp && mcp.threadId === thread().id) { <keanu-agent-mcp /> }
      <keanu-agent-composer [disabled]="disabled()" [maxLength]="maxLength()" [placeholder]="placeholder()" (sent)="sent.emit($event)" />
    </keanu-agent-thread>
  `,
})
export class KeanuAgentAssistant {
  protected readonly thread = injectAgentThread().thread;
  protected readonly mcp = inject(KEANU_AGENT_MCP, { optional: true });
  readonly layout = input<AgentThreadLayout>('flow');
  readonly width = input<Width>('regular');
  readonly disabled = input(false, { transform: booleanAttribute });
  readonly placeholder = input<string | undefined>(undefined);
  readonly maxLength = input<number | undefined>(undefined);
  readonly sent = output<OutgoingMessage>();
  readonly opened = output<SourceOpened>();
}
