'use client';
/**
 * The command palette: a field (APG combobox) over a listbox of the commands in their groups, in a dialog of the set
 * from 600 px up and a bottom sheet on a phone. `useCommands().open({ commands })` resolves with the id of the
 * command chosen, or `null` when the palette closes without one; `<CommandsTrigger commands={…} onChosen={…}>` is a
 * button that opens it by a press or by Ctrl+K (⌘K) anywhere in the page while it is there.
 *
 * The twin of `KeanuCommands`, `keanu-command-palette` and `keanuCommands`: the same markup, the command store of
 * @keanui/ui-core (ranking, the active command, the count said once the typing rests) and its one owner of the shortcut,
 * so that a page with both frameworks' triggers still answers Ctrl+K once.
 */
import { useRender } from '@base-ui/react/use-render';
import type { IconName } from '@keanui/design';
import { type Command, commandShortcut, createCommandStore, formatNumber } from '@keanui/ui-core';
import { type ButtonHTMLAttributes, type KeyboardEvent, type MouseEvent, type ReactNode, type Ref, useEffect, useId, useRef, useState } from 'react';

import { useStore } from '../bindings/store.ts';
import { classes, host, type RenderProp } from '../host.ts';
import { Icon } from '../icon/icon.tsx';
import { useUi } from '../provider/context.ts';
import { useText } from '../provider/texts.ts';
import type { SheetProps } from '../sheet/sheets.tsx';
import { useSheets } from '../sheet/use-sheets.ts';

/** What the palette shows: the commands, and its own words where the application has others. */
export interface CommandsOptions {
  readonly commands: readonly Command[];
  /** The name of the palette and of its field. */
  readonly label?: string | undefined;
  readonly placeholder?: string | undefined;
}

/** The opener of the palette of the tree. */
export interface Commands {
  open(options: CommandsOptions): Promise<string | null>;
}

/** The palette inside its dialog: the arrows move the active command, Enter chooses it, Escape (the sheet's) closes. */
function CommandPalette({ data, close }: SheetProps<CommandsOptions, string>): ReactNode {
  const { locale, voice, clock } = useUi();
  const t = useText();
  const id = `keanu-command-palette-${useId().replace(/[^\w-]/g, '')}`;
  const root = useRef<HTMLDivElement>(null);
  const label = data.label ?? t('keanu.commands.label');
  const [store] = useState(() =>
    createCommandStore(data.commands, {
      locale,
      clock,
      announce: (count) => voice.say(count ? t('keanu.commands.results', { count: formatNumber(locale, count) }) : t('keanu.commands.empty'), false),
    }),
  );
  const state = useStore(store);
  // The position of each command shown, for its id: a command's own id may hold spaces or repeat elsewhere.
  const shown = state.groups.flatMap((group) => group.commands);
  const optionId = (command: Command): string => `${id}-option-${shown.indexOf(command)}`;
  const active = shown.find((command) => command.id === state.active);

  const choose = (command: Command): void => {
    if (!command.disabled) close(command.id);
  };
  const keys = (event: KeyboardEvent<HTMLInputElement>): void => {
    if (event.key === 'ArrowDown' || event.key === 'ArrowUp') {
      event.preventDefault();
      store.move(event.key === 'ArrowDown' ? 1 : -1);
      // Keeps the active option in view as the arrows move it.
      queueMicrotask(() => {
        const now = store.chosen();
        const index = now ? store.get().groups.flatMap((group) => group.commands).indexOf(now) : -1;
        if (index >= 0) root.current?.querySelector(`[id="${id}-option-${index}"]`)?.scrollIntoView?.({ block: 'nearest' });
      });
    } else if (event.key === 'Enter') {
      event.preventDefault();
      const command = store.chosen();
      if (command) close(command.id);
    }
  };

  return host(
    'keanu-command-palette',
    {},
    <div className="keanu-command-palette" ref={root}>
      <input
        className="keanu-input keanu-command-palette-input"
        role="combobox"
        aria-expanded="true"
        aria-autocomplete="list"
        autoComplete="off"
        enterKeyHint="go"
        aria-controls={`${id}-list`}
        aria-activedescendant={active ? optionId(active) : undefined}
        aria-label={label}
        placeholder={data.placeholder ?? t('keanu.commands.placeholder')}
        onInput={(event) => store.setQuery(event.currentTarget.value)}
        onKeyDown={keys}
      />
      <div className="keanu-command-palette-list" role="listbox" id={`${id}-list`} aria-label={label}>
        {state.groups.map((group, index) => (
          <div
            key={group.name ?? `-${index}`}
            className="keanu-command-palette-group"
            role="group"
            aria-labelledby={group.name ? `${id}-group-${index}` : undefined}
          >
            {group.name ? (
              <div className="keanu-command-palette-heading" id={`${id}-group-${index}`}>
                {group.name}
              </div>
            ) : null}
            {group.commands.map((command) => (
              // The keys belong to the field (aria-activedescendant): an option takes no focus, a press chooses it.
              <div
                key={command.id}
                className="keanu-command-palette-option"
                role="option"
                id={optionId(command)}
                aria-selected={command.id === state.active}
                aria-disabled={command.disabled ? 'true' : undefined}
                onClick={() => choose(command)}
              >
                {command.icon ? <Icon name={command.icon as IconName} /> : null}
                <span className="keanu-command-palette-label">{command.label}</span>
                {command.hint ? <span className="keanu-command-palette-hint">{command.hint}</span> : null}
              </div>
            ))}
          </div>
        ))}
      </div>
      {state.count ? null : <p className="keanu-command-palette-empty">{t('keanu.commands.empty')}</p>}
    </div>,
  );
}

/**
 * Opens the command palette of the tree: a dialog of the set from 600 px up, a bottom sheet on a phone. The field takes
 * the focus either way, and the focus goes back where it was when it closes.
 */
export function useCommands(): Commands {
  const sheets = useSheets();
  const t = useText();
  return {
    open(options) {
      const ref = sheets.openDialog<CommandsOptions, string>(CommandPalette, options, {
        ariaLabel: options.label ?? t('keanu.commands.label'),
        autoFocus: '.keanu-command-palette-input',
      });
      return ref.closed.then((id) => id ?? null);
    },
  };
}

export interface CommandsTriggerProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  readonly commands: readonly Command[];
  readonly label?: string | undefined;
  readonly placeholder?: string | undefined;
  /** The id of the command chosen; nothing when the palette closes without one. */
  readonly onChosen?: ((id: string) => void) | undefined;
  /** The application's own element in place of the button of the set, as for `Button`. */
  readonly render?: RenderProp | undefined;
  readonly ref?: Ref<HTMLElement> | undefined;
}

/**
 * A button that opens the command palette, by a press or by Ctrl+K (⌘K) anywhere in the page while it is there. It
 * says its shortcut to assistive technology (`aria-keyshortcuts`) and shows no key of its own, so no platform changes
 * what a page draws. Where a page has more than one, the last placed answers the shortcut; none opens while a dialog
 * is open, and the keys are left to the page then.
 */
export function CommandsTrigger({ commands, label, placeholder, onChosen, render, ref, className, onClick, ...rest }: CommandsTriggerProps): ReactNode {
  const palette = useCommands();
  const { sheets } = useUi();
  const opened = useRef(false);

  const open = async (): Promise<void> => {
    if (opened.current) return;
    opened.current = true;
    const id = await palette.open({ commands, label, placeholder });
    opened.current = false;
    if (id) onChosen?.(id);
  };
  // The newest open, for the listener the effect keeps.
  const latest = useRef(open);
  useEffect(() => {
    latest.current = open;
  });

  useEffect(() => {
    const claim = commandShortcut.claim();
    const shortcut = (event: globalThis.KeyboardEvent): void => {
      if (event.key.toLowerCase() !== 'k' || !(event.ctrlKey || event.metaKey) || event.altKey || event.shiftKey) return;
      if (!claim.owns() || opened.current || sheets.open.get().length > 0) return;
      event.preventDefault();
      void latest.current();
    };
    document.addEventListener('keydown', shortcut);
    return () => {
      document.removeEventListener('keydown', shortcut);
      claim.release();
    };
  }, [sheets]);

  return useRender({
    defaultTagName: 'button',
    render,
    ref,
    props: {
      type: 'button',
      ...rest,
      className: render ? className : classes('keanu-button', className),
      'aria-haspopup': 'dialog',
      'aria-keyshortcuts': 'Control+K Meta+K',
      onClick: (event: MouseEvent<HTMLButtonElement>) => {
        onClick?.(event);
        if (!event.defaultPrevented) void open();
      },
    },
  });
}
