import { ChangeDetectionStrategy, Component, ElementRef, inject, LOCALE_ID, output, signal, viewChild } from '@angular/core';
import type { Attachment } from '@keanui/agent-core';
import { KeanuButton, KeanuProgress } from '@keanui/ui';

import { agentLabel } from '../labels';
import { KEANU_AGENT_ATTACHMENTS } from './service';
import { formatBytes } from './size';

/** How a chip reads: a file that is only being checked is as good as one that is uploading. */
type ChipState = 'uploading' | 'ready' | 'failed';
type NamedLabel = 'keanu.agentAttachments.uploading' | 'keanu.agentAttachments.progress' | 'keanu.agentAttachments.ready' | 'keanu.agentAttachments.remove';

/**
 * The files the person has chosen, pasted or dropped, as chips over the composer, over `provideAgentAttachments`.
 * A chip has the name, the size, a bar while it uploads, the reason in words if it failed, and a remove button
 * that is a 44 px square. The list is gone while it is empty. An image has a small thumbnail whose `blob:`
 * address is revoked with the file. Nothing here moves the focus: the composer, which holds the list, puts it back
 * in the field after a removal (`removed`).
 *
 * The composer forwards the paste of the field and the drag over it to `paste`, `dragOver`, `dragLeave` and
 * `drop`; `pick` opens the picker of the browser.
 */
@Component({
  selector: 'keanu-agent-attachments',
  imports: [KeanuButton, KeanuProgress],
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: {
    class: 'keanu-agent-attachments',
    role: 'list',
    '[attr.aria-label]': 'listLabel',
    '[attr.hidden]': "empty() ? '' : null",
    '[attr.data-keanu-dragging]': "dragging() ? 'true' : null",
  },
  template: `
    <input #picker type="file" multiple hidden tabindex="-1" (change)="picked($event)" />
    @for (item of items(); track item.id) {
      <div class="keanu-agent-attachments-item" role="listitem" [attr.data-keanu-state]="state(item)">
        @if (previews().get(item.id); as address) {
          <img class="keanu-agent-attachments-preview" alt="" [src]="address" />
        }
        <span class="keanu-agent-attachments-name">{{ item.name }}</span>
        <span class="keanu-agent-attachments-size">{{ size(item) }}</span>
        @switch (state(item)) {
          @case ('uploading') {
            <span class="keanu-visually-hidden">{{ label('keanu.agentAttachments.uploading', item) }}</span>
            <keanu-progress class="keanu-agent-attachments-progress" [label]="label('keanu.agentAttachments.progress', item)" [value]="percent(item)" />
          }
          @case ('ready') {
            <span class="keanu-visually-hidden">{{ label('keanu.agentAttachments.ready', item) }}</span>
          }
          @case ('failed') {
            <span class="keanu-agent-attachments-error">{{ failure(item) }}</span>
          }
        }
        <button type="button" keanuButton class="keanu-agent-attachments-remove" icon="close" icons="only" (click)="remove(item)">{{ label('keanu.agentAttachments.remove', item) }}</button>
      </div>
    }
    @if (tooMany(); as most) {
      <div class="keanu-agent-attachments-error" role="listitem">{{ tooManyLabel(most) }}</div>
    }
    <div class="keanu-agent-attachments-drop" aria-hidden="true">{{ dropLabel }}</div>
  `,
})
export class KeanuAgentAttachments {
  /** A file was taken away. */
  readonly removed = output();

  private readonly files = inject(KEANU_AGENT_ATTACHMENTS);
  private readonly locale = inject(LOCALE_ID);
  private readonly picker = viewChild.required<ElementRef<HTMLInputElement>>('picker');
  protected readonly items = this.files.items;
  protected readonly previews = this.files.previews;
  protected readonly tooMany = this.files.tooMany;
  protected readonly dragging = signal(false);
  protected readonly listLabel = agentLabel('keanu.agentAttachments.list');
  protected readonly dropLabel = agentLabel('keanu.agentAttachments.drop');

  protected empty(): boolean {
    return this.items().length === 0 && !this.dragging() && this.tooMany() === null;
  }

  protected state(item: Attachment): ChipState {
    return item.status === 'failed' ? 'failed' : item.status === 'ready' ? 'ready' : 'uploading';
  }

  /** A file that is only being checked has no progress to show yet: its bar is indeterminate. */
  protected percent(item: Attachment): number | null {
    return item.status === 'validating' ? null : Math.round(item.progress * 100);
  }

  protected size(item: Attachment): string {
    return formatBytes(item.size, this.locale);
  }

  protected label(id: NamedLabel, item: Attachment): string {
    return agentLabel(id, { NAME: item.name });
  }

  protected tooManyLabel(count: number): string {
    return agentLabel('keanu.agentAttachments.tooMany', { COUNT: count });
  }

  /** Why it failed, in words: the codes the application's adapter and the limits give, and anything else as a failed upload. */
  protected failure(item: Attachment): string {
    const { maxBytes } = this.files.limits;
    switch (item.error) {
      case 'too_large':
        return maxBytes === undefined
          ? agentLabel('keanu.agentAttachments.failed', { NAME: item.name })
          : agentLabel('keanu.agentAttachments.tooLarge', { NAME: item.name, SIZE: formatBytes(maxBytes, this.locale) });
      case 'type_not_allowed':
        return agentLabel('keanu.agentAttachments.wrongType', { NAME: item.name });
      default:
        return agentLabel('keanu.agentAttachments.failed', { NAME: item.name });
    }
  }

  protected remove(item: Attachment): void {
    this.files.remove(item.id);
    this.removed.emit();
  }

  /** Opens the picker of the browser. */
  pick(): void {
    this.picker().nativeElement.click();
  }

  protected picked(event: Event): void {
    const input = event.target as HTMLInputElement;
    this.files.add(Array.from(input.files ?? []));
    // The same file may be chosen again.
    input.value = '';
  }

  /** The paste of the field: files are taken, and cancelled so that no name is pasted as text; text is left alone. */
  paste(event: ClipboardEvent): void {
    const pasted = Array.from(event.clipboardData?.files ?? []);
    if (pasted.length === 0) return;
    event.preventDefault();
    this.files.add(pasted);
  }

  /** Files are over the composer: the drop zone shows, and the browser is told they may be dropped. */
  dragOver(event: DragEvent): void {
    if (!carriesFiles(event)) return;
    event.preventDefault();
    this.dragging.set(true);
  }

  /** The drag left the composer (not just one element inside it). */
  dragLeave(event?: DragEvent): void {
    const inside = event?.relatedTarget instanceof Node && event.currentTarget instanceof Node && event.currentTarget.contains(event.relatedTarget);
    if (!inside) this.dragging.set(false);
  }

  drop(event: DragEvent): void {
    this.dragging.set(false);
    if (!carriesFiles(event)) return;
    event.preventDefault();
    this.files.add(Array.from(event.dataTransfer?.files ?? []));
  }
}

function carriesFiles(event: DragEvent): boolean {
  return Array.from(event.dataTransfer?.types ?? []).includes('Files');
}
