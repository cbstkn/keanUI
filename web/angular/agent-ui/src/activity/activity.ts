import { ChangeDetectionStrategy, Component, computed } from '@angular/core';

import { agentLabel } from '../labels';
import { statusLine } from '@keanui/agent-core/view';
import { injectAgentThread } from '../thread/store';
import { injectToolLabels } from '../tool-call/registry';

/**
 * The one visible line that says what the run is doing: "Connecting…", "Thinking…", "Writing the answer…", "Using
 * search…", "Waiting for your decision". Nothing while no run is going. It is not a live region, and nothing in it
 * is announced: the status region of the thread says the changes that matter, a few times per run, and the words
 * here are for the eye (and for a reader who looks). A tool is named by the label the application gave it
 * (`provideAgentToolLabels`), or as the stream named it, as text.
 */
@Component({
  selector: 'keanu-agent-activity',
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { class: 'keanu-agent-activity', '[attr.data-keanu-status]': 'agent.status()' },
  template: `
    @if (words(); as line) {
      <span class="keanu-agent-activity-label">{{ line }}</span>
    }
  `,
})
export class KeanuAgentActivity {
  protected readonly agent = injectAgentThread();
  private readonly labels = injectToolLabels();
  protected readonly words = computed(() => {
    const line = statusLine(this.agent.thread());
    if (!line) return null;
    const values = Object.fromEntries(Object.entries(line.values ?? {}).map(([name, value]) => [name, typeof value === 'string' ? (this.labels(value) ?? value) : value]));
    return agentLabel(line.id, values);
  });
}
