import { Dialog, DIALOG_DATA, DialogRef } from '@angular/cdk/dialog';
import {
  ChangeDetectionStrategy,
  Component,
  computed,
  DestroyRef,
  Directive,
  ElementRef,
  inject,
  Injectable,
  input,
  LOCALE_ID,
  output,
  signal,
} from '@angular/core';
import type { IconName } from '@keanui/design';
import { type Command, commandShortcut, createCommandStore, formatNumber } from '@keanui/ui-core';

import { KeanuVoice } from '../feedback/voice';
import { KeanuIcon } from '../icon/icon';
import { KeanuSheets } from '../sheet/sheets';

/** What the palette shows: the commands, and its own words where the application has others. */
export interface CommandsOptions {
  readonly commands: readonly Command[];
  /** The name of the palette and of its field. */
  readonly label?: string;
  readonly placeholder?: string;
}

/** A name for each palette opened, so that the ids of its options never meet another's. */
let palettes = 0;

/**
 * The palette inside its dialog: a field (APG combobox) over a listbox of the commands in their groups. The arrows
 * move the active command, Enter chooses it, Escape (the dialog's) closes with nothing. Opened by `KeanuCommands`.
 */
@Component({
  selector: 'keanu-command-palette',
  imports: [KeanuIcon],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `<div class="keanu-command-palette">
    <input
      class="keanu-input keanu-command-palette-input"
      role="combobox"
      aria-expanded="true"
      aria-autocomplete="list"
      autocomplete="off"
      enterkeyhint="go"
      [attr.aria-controls]="id + '-list'"
      [attr.aria-activedescendant]="activeId()"
      [attr.aria-label]="label"
      [placeholder]="placeholder"
      (input)="search($event)"
      (keydown)="keys($event)"
    />
    <div class="keanu-command-palette-list" role="listbox" [id]="id + '-list'" [attr.aria-label]="label">
      @for (group of state().groups; track group.name; let index = $index) {
        <div class="keanu-command-palette-group" role="group" [attr.aria-labelledby]="group.name ? id + '-group-' + index : null">
          @if (group.name) {
            <div class="keanu-command-palette-heading" [id]="id + '-group-' + index">{{ group.name }}</div>
          }
          @for (command of group.commands; track command.id) {
            <!-- The keys belong to the field (aria-activedescendant): an option takes no focus, a press chooses it. -->
            <!-- eslint-disable-next-line @angular-eslint/template/click-events-have-key-events, @angular-eslint/template/interactive-supports-focus -->
            <div
              class="keanu-command-palette-option"
              role="option"
              [id]="optionId(command)"
              [attr.aria-selected]="command.id === state().active"
              [attr.aria-disabled]="command.disabled ? 'true' : null"
              (click)="choose(command)"
            >
              @if (command.icon) {
                <keanu-icon [name]="iconOf(command)" />
              }
              <span class="keanu-command-palette-label">{{ command.label }}</span>
              @if (command.hint) {
                <span class="keanu-command-palette-hint">{{ command.hint }}</span>
              }
            </div>
          }
        </div>
      }
    </div>
    @if (!state().count) {
      <p class="keanu-command-palette-empty">{{ emptyText }}</p>
    }
  </div>`,
})
export class KeanuCommandPalette {
  private readonly options = inject<CommandsOptions>(DIALOG_DATA);
  private readonly ref = inject<DialogRef<string | null>>(DialogRef);
  private readonly voice = inject(KeanuVoice);
  private readonly locale = inject(LOCALE_ID);
  private readonly host = inject<ElementRef<HTMLElement>>(ElementRef);
  private readonly store = createCommandStore(this.options.commands, {
    locale: this.locale,
    announce: (count) => this.voice.say(count ? this.resultsText(count) : this.emptyText, false),
  });

  protected readonly id = `keanu-command-palette-${++palettes}`;
  protected readonly label = this.options.label ?? $localize`:@@keanu.commands.label:Commands`;
  protected readonly placeholder = this.options.placeholder ?? $localize`:@@keanu.commands.placeholder:Type a command or a name`;
  protected readonly emptyText = $localize`:@@keanu.commands.empty:No results`;
  protected readonly state = signal(this.store.get());
  /** The position of each command shown, for its id: a command's own id may hold spaces or repeat elsewhere. */
  private readonly positions = computed(() => new Map(this.state().groups.flatMap((group) => group.commands).map((command, index) => [command, index])));
  protected readonly activeId = computed(() => {
    const active = this.state().groups.flatMap((group) => group.commands).find((command) => command.id === this.state().active);
    return active ? this.optionId(active) : null;
  });

  constructor() {
    const stop = this.store.subscribe(() => this.state.set(this.store.get()));
    inject(DestroyRef).onDestroy(stop);
  }

  protected optionId(command: Command): string {
    return `${this.id}-option-${this.positions().get(command) ?? 0}`;
  }

  private resultsText(total: number): string {
    const count = formatNumber(this.locale, total);
    return $localize`:@@keanu.commands.results:${count}:count: results`;
  }

  protected iconOf(command: Command): IconName {
    return command.icon as IconName;
  }

  protected search(event: Event): void {
    this.store.setQuery((event.target as HTMLInputElement).value);
  }

  protected keys(event: KeyboardEvent): void {
    if (event.key === 'ArrowDown' || event.key === 'ArrowUp') {
      event.preventDefault();
      this.store.move(event.key === 'ArrowDown' ? 1 : -1);
      this.showActive();
    } else if (event.key === 'Enter') {
      event.preventDefault();
      const command = this.store.chosen();
      if (command) this.ref.close(command.id);
    }
  }

  protected choose(command: Command): void {
    if (!command.disabled) this.ref.close(command.id);
  }

  /** Keeps the active option in view as the arrows move it. */
  private showActive(): void {
    queueMicrotask(() => {
      const id = this.activeId();
      if (id) this.host.nativeElement.querySelector(`[id="${id}"]`)?.scrollIntoView?.({ block: 'nearest' });
    });
  }
}

/**
 * Opens the command palette: `commands.open({ commands })` resolves with the id of the command chosen, or `null` when
 * the palette is closed without one. A dialog of the set from 600 px up, a bottom sheet on a phone; the field takes
 * the focus either way, and the focus goes back where it was when it closes.
 */
@Injectable({ providedIn: 'root' })
export class KeanuCommands {
  private readonly sheets = inject(KeanuSheets);

  open(options: CommandsOptions): Promise<string | null> {
    const ref = this.sheets.openDialog<string | null, CommandsOptions, KeanuCommandPalette>(KeanuCommandPalette, options, {
      ariaLabel: options.label ?? $localize`:@@keanu.commands.label:Commands`,
      autoFocus: '.keanu-command-palette-input',
    });
    return new Promise((resolve) => ref.closed.subscribe((id) => resolve(id ?? null)));
  }
}

/**
 * A button that opens the command palette, by a press or by Ctrl+K (⌘K) anywhere in the page while it is there:
 * `<button keanuCommands [commands]="commands" (chosen)="run($event)">`. It says its shortcut to assistive technology
 * (`aria-keyshortcuts`) and shows no key of its own, so no platform changes what a page draws. Where a page has more
 * than one, the last placed answers the shortcut (`commandShortcut` of @keanui/ui-core, shared with React); none opens
 * while a dialog is open, and the keys are left to the page then.
 */
@Directive({
  selector: 'button[keanuCommands]',
  host: {
    'aria-haspopup': 'dialog',
    'aria-keyshortcuts': 'Control+K Meta+K',
    '(click)': 'open()',
    '(document:keydown)': 'shortcut($event)',
  },
})
export class KeanuCommandsTrigger {
  readonly commands = input.required<readonly Command[]>();
  readonly label = input<string | undefined>(undefined);
  readonly placeholder = input<string | undefined>(undefined);
  /** The id of the command chosen; nothing when the palette closes without one. */
  readonly chosen = output<string>();
  private readonly palette = inject(KeanuCommands);
  private readonly dialogs = inject(Dialog);
  private readonly claim = commandShortcut.claim();
  private opened = false;

  constructor() {
    inject(DestroyRef).onDestroy(() => this.claim.release());
  }

  protected shortcut(event: KeyboardEvent): void {
    if (event.key.toLowerCase() !== 'k' || !(event.ctrlKey || event.metaKey) || event.altKey || event.shiftKey) return;
    if (!this.claim.owns() || this.opened || this.dialogs.openDialogs.length > 0) return;
    event.preventDefault();
    void this.open();
  }

  protected async open(): Promise<void> {
    if (this.opened) return;
    this.opened = true;
    const label = this.label();
    const placeholder = this.placeholder();
    const id = await this.palette.open({
      commands: this.commands(),
      ...(label ? { label } : {}),
      ...(placeholder ? { placeholder } : {}),
    });
    this.opened = false;
    if (id) this.chosen.emit(id);
  }
}
