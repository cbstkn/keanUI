import { NgComponentOutlet } from '@angular/common';
import { ChangeDetectionStrategy, Component, computed, input, signal } from '@angular/core';
import type { ToolPart, ToolState } from '@keanui/agent-core';
import { prettyJson, resultText, toolTone } from '@keanui/agent-core/view';
import type { Density } from '@keanui/design';
import { KeanuButton, KeanuCard, KeanuIcon, KeanuStatusChip, type Icons } from '@keanui/ui';

import { agentLabel, type AgentLabelId } from '../labels';
import { injectToolLabels, injectToolRenderers } from './registry';

const STATES: Readonly<Record<ToolState, AgentLabelId>> = {
  preparing: 'keanu.agentToolCall.preparing',
  'awaiting-approval': 'keanu.agentToolCall.awaitingApproval',
  running: 'keanu.agentToolCall.running',
  done: 'keanu.agentToolCall.done',
  failed: 'keanu.agentToolCall.failed',
  denied: 'keanu.agentToolCall.denied',
  cancelled: 'keanu.agentToolCall.cancelled',
};

/**
 * What the assistant asked a tool to do: a disclosure, closed, whose line names the tool (the label the application
 * gave it with `provideAgentToolLabels`, and its own name as code) and says its state in words, in the chip of
 * `@keanui/ui`. Opened, it shows the arguments and the result as text (they are the model's and the tool's: markup in
 * them is characters), each cut at 4,000 characters with "Show all", and what failed. A call a helper agent made
 * says so. A component the application registers for the tool (`provideAgentToolRenderers`) replaces the body.
 *
 * Variants: `icons` (`leading` by default; `none`; `only`, where the label is kept for assistive technology),
 * `density`.
 */
@Component({
  selector: 'keanu-agent-tool-call',
  imports: [KeanuButton, KeanuCard, KeanuIcon, KeanuStatusChip, NgComponentOutlet],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <details keanuCard padding="none" class="keanu-agent-tool-call" [attr.data-keanu-state]="part().state" [attr.data-icons]="shownIcons()" [attr.data-keanu-density]="density() ?? null">
      <summary class="keanu-agent-tool-call-summary">
        <keanu-icon name="settings" />
        @if (label(); as words) {
          <span class="keanu-agent-tool-call-label">{{ words }}</span>
        }
        @if (part().name !== '') {
          <code class="keanu-agent-tool-call-name">{{ part().name }}</code>
        }
        <keanu-status-chip [tone]="tone()">{{ stateWords() }}</keanu-status-chip>
      </summary>
      @if (part().subagentRunId !== undefined) {
        <p class="keanu-agent-tool-call-subagent">{{ subagentLabel }}</p>
      }
      @if (renderer(); as component) {
        <ng-container *ngComponentOutlet="component; inputs: { part: part() }" />
      } @else {
        @if (args(); as shown) {
          <p>{{ argumentsHeading }}</p>
          <pre class="keanu-agent-tool-call-arguments" tabindex="0">{{ shown.text }}</pre>
          @if (shown.truncated || (expanded() && argsLong())) {
            <button type="button" keanuButton class="keanu-agent-tool-call-more" (click)="toggle()">{{ moreWords(argsLength()) }}</button>
          }
        } @else {
          <p>{{ noArguments }}</p>
        }
        @if (result(); as shown) {
          <p>{{ resultHeading }}</p>
          <pre class="keanu-agent-tool-call-result" tabindex="0">{{ shown.text }}</pre>
          @if (shown.truncated || (expanded() && resultLong())) {
            <button type="button" keanuButton class="keanu-agent-tool-call-more" (click)="toggle()">{{ moreWords(resultLength()) }}</button>
          }
        } @else if (part().state !== 'failed' && part().state !== 'denied' && part().state !== 'cancelled') {
          <p>{{ noResult }}</p>
        }
        @if (part().error; as error) {
          <p class="keanu-agent-tool-call-error"><strong>{{ errorHeading }}</strong> {{ error }}</p>
        }
      }
    </details>
  `,
})
export class KeanuAgentToolCall {
  readonly part = input.required<ToolPart>();
  readonly icons = input<Icons | undefined>(undefined);
  readonly density = input<Density | undefined>(undefined);

  private readonly labels = injectToolLabels();
  private readonly renderers = injectToolRenderers();
  /** "Show all" was pressed: nothing of this call is cut. */
  protected readonly expanded = signal(false);
  protected readonly argumentsHeading = agentLabel('keanu.agentToolCall.argumentsHeading');
  protected readonly noArguments = agentLabel('keanu.agentToolCall.noArguments');
  protected readonly resultHeading = agentLabel('keanu.agentToolCall.resultHeading');
  protected readonly noResult = agentLabel('keanu.agentToolCall.noResult');
  protected readonly errorHeading = agentLabel('keanu.agentToolCall.errorHeading');
  protected readonly subagentLabel = agentLabel('keanu.agentToolCall.subagent');

  protected readonly shownIcons = computed<Icons>(() => this.icons() ?? 'leading');
  /** Our name for the tool; a tool the stream did not name is the unknown tool. */
  protected readonly label = computed(() => {
    const name = this.part().name;
    return name === '' ? agentLabel('keanu.agentToolCall.unknown') : (this.labels(name) ?? null);
  });
  protected readonly stateWords = computed(() => agentLabel(STATES[this.part().state] ?? 'keanu.agentToolCall.unknown'));
  protected readonly tone = computed(() => toolTone(this.part().state));
  protected readonly renderer = computed(() => this.renderers(this.part().name) ?? null);

  private readonly limit = computed(() => (this.expanded() ? Infinity : undefined));
  private readonly argsFull = computed(() => {
    const { args, argsText } = this.part();
    return args === undefined && argsText === '' ? null : prettyJson(args, argsText, Infinity).text;
  });
  private readonly resultFull = computed(() => resultText(this.part().result) ?? null);
  protected readonly args = computed(() => {
    const full = this.argsFull();
    return full === null ? null : prettyJson(undefined, full, this.limit());
  });
  protected readonly result = computed(() => {
    const full = this.resultFull();
    return full === null ? null : prettyJson(undefined, full, this.limit());
  });
  protected readonly argsLength = computed(() => this.argsFull()?.length ?? 0);
  protected readonly resultLength = computed(() => this.resultFull()?.length ?? 0);
  protected readonly argsLong = computed(() => prettyJson(undefined, this.argsFull() ?? '').truncated);
  protected readonly resultLong = computed(() => prettyJson(undefined, this.resultFull() ?? '').truncated);

  protected moreWords(length: number): string {
    return this.expanded() ? agentLabel('keanu.agentToolCall.less') : agentLabel('keanu.agentToolCall.more', { COUNT: length });
  }

  protected toggle(): void {
    this.expanded.update((open) => !open);
  }
}
