import { afterRenderEffect, ChangeDetectionStrategy, Component, computed, DestroyRef, ElementRef, inject, InjectionToken, signal, viewChild } from '@angular/core';
import { initialElicitationValues, type ElicitationField, type ElicitationValues, type McpHost } from '@keanui/agent-core/mcp';
import { KeanuButton, KeanuCard } from '@keanui/ui';

import { agentLabel } from './labels';

export const KEANU_AGENT_MCP = new InjectionToken<McpHost>('KEANU_AGENT_MCP');
let cards = 0;

/** Mounted only while the host's thread is visible. The host owns the protocol and all app isolation. */
@Component({
  selector: 'keanu-agent-mcp',
  imports: [KeanuButton, KeanuCard],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    @if (app(); as item) {
      <section keanuCard surface="raised" class="keanu-agent-mcp" [attr.aria-labelledby]="id + '-app'">
        <strong [id]="id + '-app'"><bdi>{{ host.serverName }}</bdi> · <bdi>{{ item.title }}</bdi></strong>
        <div #surface class="keanu-agent-mcp-frame"></div>
        @if (failure() === item.id) {
          <p role="alert" class="keanu-agent-mcp-error">{{ label('keanu.agentMcp.failed') }}</p>
        }
        <div class="keanu-agent-mcp-actions">
          <button type="button" keanuButton (click)="host.closeApp(item.id)">{{ label('keanu.agentMcp.close') }}</button>
        </div>
      </section>
    }
    @for (request of requests(); track request.id) {
      <form keanuCard class="keanu-agent-mcp" novalidate autocomplete="off" [attr.aria-labelledby]="id + '-message'"
            (submit)="$event.preventDefault(); respond(request.id, 'accept')">
        <strong role="status" [id]="id + '-message'"><bdi>{{ host.serverName }}</bdi> · <bdi>{{ request.message }}</bdi></strong>
        @if (request.mode === 'url') {
          <a [href]="request.url" target="_blank" rel="noopener noreferrer" referrerpolicy="no-referrer">
            <bdi>{{ request.url }}</bdi>
            <span class="keanu-visually-hidden">{{ label('keanu.agentMarkdown.externalLink') }}</span>
          </a>
        } @else {
          <p class="keanu-field-hint">{{ label('keanu.agentMcp.warning') }}</p>
          @for (field of request.fields; track field; let index = $index) {
            @let key = id + '-field-' + index;
            @let wrong = invalid().includes(field.name);
            @let help = (field.description ? key + '-hint ' : '') + (wrong ? key + '-error' : '');
            <div class="keanu-agent-mcp-field keanu-field">
              <label class="keanu-field-label" [for]="key">
                <bdi>{{ field.label }}</bdi>
                @if (field.required) { <span aria-hidden="true">*</span> }
              </label>
              @if (field.kind === 'boolean' || field.kind === 'enum' || field.kind === 'multi') {
                <select #choice class="keanu-select" [id]="key" [required]="field.required" [multiple]="field.kind === 'multi'"
                        [attr.aria-invalid]="wrong || null" [attr.aria-describedby]="help.trim() || null"
                        (change)="choose(field, choice)">
                  @if (field.kind !== 'multi') {
                    <option value="" [selected]="value(field.name) === ''">{{ label('keanu.agentMcp.choose') }}</option>
                  }
                  @if (field.kind === 'boolean') {
                    <option value="true" [selected]="value(field.name) === true">{{ label('keanu.agentMcp.yes') }}</option>
                    <option value="false" [selected]="value(field.name) === false">{{ label('keanu.agentMcp.no') }}</option>
                  } @else {
                    @for (option of field.options; track option.value) {
                      <option [value]="option.value" [selected]="selected(field.name, option.value)">{{ option.label }}</option>
                    }
                  }
                </select>
              } @else {
                <input #control class="keanu-input" [id]="key" [type]="inputType(field)" [value]="value(field.name)"
                       [required]="field.required" [attr.aria-invalid]="wrong || null" [attr.aria-describedby]="help.trim() || null"
                       [attr.min]="field.minimum" [attr.max]="field.maximum" [attr.step]="field.kind === 'number' ? 'any' : null"
                       [attr.placeholder]="field.format === 'date-time' ? '2026-01-01T10:00:00Z' : null"
                       (input)="change(field.name, control.value)" />
              }
              @if (field.description) {
                <p class="keanu-field-hint" [id]="key + '-hint'">{{ field.description }}</p>
              }
              @if (wrong) {
                <p role="alert" class="keanu-agent-mcp-error" [id]="key + '-error'">{{ label('keanu.agentMcp.invalid') }}</p>
              }
            </div>
          }
        }
        <div class="keanu-agent-mcp-actions">
          <button type="submit" keanuButton class="keanu-button-primary">{{ label('keanu.agentMcp.accept') }}</button>
          <button type="button" keanuButton (click)="respond(request.id, 'decline')">{{ label('keanu.agentMcp.decline') }}</button>
          <button type="button" keanuButton (click)="respond(request.id, 'cancel')">{{ label('keanu.agentMcp.cancel') }}</button>
        </div>
      </form>
    }
  `,
})
export class KeanuAgentMcp {
  protected readonly id = `keanu-agent-mcp-${++cards}`;
  protected readonly label = agentLabel;
  protected readonly host = inject(KEANU_AGENT_MCP);
  private readonly root = inject<ElementRef<HTMLElement>>(ElementRef);
  private readonly surface = viewChild<ElementRef<HTMLDivElement>>('surface');
  private readonly snapshot = signal(this.host.getSnapshot());
  protected readonly app = computed(() => this.snapshot().app, { equal: (a, b) => a?.id === b?.id });
  // Key the entire form by id so that the next server question gets fresh controls and focus.
  protected readonly requests = computed(() => {
    const prompt = this.snapshot().prompt;
    return prompt ? [prompt] : [];
  });
  protected readonly failure = signal<number | null>(null);
  protected readonly invalid = signal<readonly string[]>([]);
  private readonly values = signal<ElicitationValues>({});

  constructor() {
    const refresh = () => {
      const next = this.host.getSnapshot();
      if (next.prompt?.id !== this.snapshot().prompt?.id) {
        this.values.set(next.prompt ? initialElicitationValues(next.prompt) : {});
        this.invalid.set([]);
      }
      this.snapshot.set(next);
    };
    const pending = this.snapshot().prompt;
    if (pending) this.values.set(initialElicitationValues(pending));
    const unsubscribe = this.host.subscribe(refresh);
    inject(DestroyRef).onDestroy(() => {
      unsubscribe();
      this.host.cancelAll();
    });
    afterRenderEffect((cleanup) => {
      const item = this.app();
      const target = this.surface();
      if (item && target) cleanup(this.host.mountApp(item.id, target.nativeElement, () => this.failure.set(item.id)));
    });
  }

  protected inputType(field: ElicitationField): string {
    if (field.kind === 'integer' || field.kind === 'number') return 'number';
    if (field.format === 'date' || field.format === 'email') return field.format;
    return field.format === 'uri' ? 'url' : 'text';
  }

  protected value(name: string) {
    const values = this.values();
    return Object.hasOwn(values, name) ? values[name] : '';
  }

  protected selected(name: string, option: string): boolean {
    const value = this.value(name);
    return Array.isArray(value) ? value.includes(option) : value === option;
  }

  protected choose(field: ElicitationField, control: HTMLSelectElement): void {
    const value = control.value;
    this.change(field.name, control.multiple ? Array.from(control.selectedOptions, (item) => item.value)
      : field.kind === 'boolean' && value !== '' ? value === 'true' : value);
  }

  protected change(name: string, value: ElicitationValues[string]): void {
    this.values.update((current) => ({ ...current, [name]: value }));
    this.invalid.update((fields) => fields.filter((field) => field !== name));
  }

  protected respond(id: number, action: 'accept' | 'decline' | 'cancel'): void {
    // An abort can dismiss the request before Angular removes its controls.
    const prompt = this.host.getSnapshot().prompt;
    if (prompt?.id !== id) return;
    if (action !== 'accept') {
      this.host.respond(id, action);
      return;
    }
    const errors = this.host.respond(id, action, this.values());
    this.invalid.set(errors);
    if (errors.length && prompt.mode === 'form') {
      const index = prompt.fields.findIndex((field) => errors.includes(field.name));
      this.root.nativeElement.querySelector<HTMLElement>('#' + this.id + '-field-' + index)?.focus();
    }
  }
}
