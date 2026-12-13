// The command palette, ported from web/angular/ui/src/commands/commands.spec.ts.
import { act } from '@testing-library/react';
import type { Command } from '@keanui/ui-core';
import { type ReactNode, useState } from 'react';
import { afterEach, describe, expect, it } from 'vitest';

import { type Commands, CommandsTrigger, useCommands } from '../src/index.ts';
import type { Voice } from '../src/feedback/voice.ts';
import { useUi } from '../src/provider/context.ts';
import { clearOverlays, renderWithUi } from '../src/testing/index.ts';

afterEach(clearOverlays);

const COMMANDS: readonly Command[] = [
  { id: 'new-project', label: 'New project', group: 'Projects', hint: 'Ctrl+N', icon: 'add' },
  { id: 'open-project', label: 'Open a project', group: 'Projects' },
  { id: 'archive', label: 'Archive the project', group: 'Projects', disabled: true },
  { id: 'settings', label: 'Settings', group: 'Account' },
  { id: 'help', label: 'Help' },
];

const palette = () => document.querySelector<HTMLElement>('.keanu-command-palette');
const input = () => palette()!.querySelector<HTMLInputElement>('input.keanu-command-palette-input')!;
const options = () => [...palette()!.querySelectorAll<HTMLElement>('[role=option]')];
const type = (text: string) =>
  act(() => {
    const field = input();
    Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value')!.set!.call(field, text);
    field.dispatchEvent(new Event('input', { bubbles: true }));
  });
const key = (name: string, target: EventTarget = input(), extra: KeyboardEventInit = {}) => {
  const event = new KeyboardEvent('keydown', { key: name, bubbles: true, cancelable: true, ...extra });
  act(() => void target.dispatchEvent(event));
  return event;
};
const settle = () => act(() => new Promise((resolve) => setTimeout(resolve, 0)));

/** What a test reads of the tree: the opener of the palette and the voice of the messages. */
const seen: { commands?: Commands; voice?: Voice } = {};
function Probe(): ReactNode {
  Object.assign(seen, { commands: useCommands(), voice: useUi().voice });
  return null;
}

/** Opens the palette with the commands; `result` resolves when it closes. */
async function openAndSettle(): Promise<{ result: Promise<string | null> }> {
  renderWithUi(<Probe />);
  let result!: Promise<string | null>;
  act(() => {
    result = seen.commands!.open({ commands: COMMANDS });
  });
  await settle();
  return { result };
}

const said = () => seen.voice!.waiting.get().map((spoken) => spoken.text);

describe('useCommands', () => {
  it('opens a dialog with a combobox over a listbox of the commands in their groups, the first one active', async () => {
    await openAndSettle();
    const dialog = palette()!.closest('[role=dialog]')!;
    expect(dialog.getAttribute('aria-label')).toBe('Commands');
    expect(input().getAttribute('role')).toBe('combobox');
    expect(input().getAttribute('aria-expanded')).toBe('true');
    expect(input().getAttribute('aria-autocomplete')).toBe('list');
    expect(input().getAttribute('autocomplete')).toBe('off');
    expect(input().getAttribute('placeholder')).toBe('Type a command or a name');
    const list = palette()!.querySelector('[role=listbox]')!;
    expect(input().getAttribute('aria-controls')).toBe(list.id);
    expect(list.getAttribute('aria-label')).toBe('Commands');
    expect([...list.querySelectorAll('.keanu-command-palette-heading')].map((heading) => heading.textContent?.trim())).toEqual(['Projects', 'Account']);
    const groups = [...list.querySelectorAll('.keanu-command-palette-group')];
    expect(groups.map((group) => group.getAttribute('role'))).toEqual(['group', 'group', 'group']);
    expect(groups[0]!.getAttribute('aria-labelledby')).toBe(groups[0]!.querySelector('.keanu-command-palette-heading')!.id);
    expect(groups[2]!.hasAttribute('aria-labelledby')).toBe(false);
    expect(options().map((option) => option.querySelector('.keanu-command-palette-label')?.textContent?.trim())).toEqual([
      'New project',
      'Open a project',
      'Archive the project',
      'Settings',
      'Help',
    ]);
    expect(input().getAttribute('aria-activedescendant')).toBe(options()[0]!.id);
    expect(options().map((option) => option.id.replace(/^.*-option-/, ''))).toEqual(['0', '1', '2', '3', '4']);
    expect(input().getAttribute('enterkeyhint')).toBe('go');
    expect(options()[0]!.getAttribute('aria-selected')).toBe('true');
    expect(options()[1]!.getAttribute('aria-selected')).toBe('false');
    expect(options()[2]!.getAttribute('aria-disabled')).toBe('true');
    expect(options()[0]!.querySelector('.keanu-command-palette-hint')?.textContent?.trim()).toBe('Ctrl+N');
    expect(options()[0]!.querySelector('keanu-icon svg')?.getAttribute('data-icon')).toBe('add');
    expect(document.activeElement).toBe(input());
  });

  it('filters as it is typed, moves with the arrows past disabled commands, and chooses with Enter', async () => {
    const { result } = await openAndSettle();
    type('project');
    expect(options().length).toBe(3);
    key('ArrowDown');
    expect(input().getAttribute('aria-activedescendant')).toBe(options()[1]!.id);
    key('ArrowDown');
    expect(input().getAttribute('aria-activedescendant')).toBe(options()[0]!.id);
    key('ArrowUp');
    key('Enter');
    expect(await result).toBe('open-project');
  });

  it('says how many commands match, once the typing rests, and shows an empty line for none', async () => {
    await openAndSettle();
    type('zzz');
    expect(palette()!.querySelector('.keanu-command-palette-empty')?.textContent?.trim()).toBe('No results');
    expect(input().hasAttribute('aria-activedescendant')).toBe(false);
    await act(() => new Promise((resolve) => setTimeout(resolve, 250)));
    expect(said().at(-1)).toBe('No results');
    type('sett');
    await act(() => new Promise((resolve) => setTimeout(resolve, 250)));
    expect(said().at(-1)).toBe('1 results');
  });

  it('chooses a command with a click, never a disabled one', async () => {
    const { result } = await openAndSettle();
    act(() => options()[2]!.click());
    await settle();
    expect(palette()).not.toBeNull();
    act(() => options()[3]!.click());
    expect(await result).toBe('settings');
  });

  it('closes with Escape and gives nothing back', async () => {
    const { result } = await openAndSettle();
    key('Escape');
    expect(await result).toBeNull();
  });
});

function Host(): ReactNode {
  const [chosen, setChosen] = useState<string | null>(null);
  return (
    <>
      <CommandsTrigger commands={COMMANDS} onChosen={setChosen}>
        Commands
      </CommandsTrigger>
      <output>{chosen}</output>
    </>
  );
}

function Two({ second }: { readonly second: boolean }): ReactNode {
  return (
    <>
      <CommandsTrigger commands={COMMANDS}>One</CommandsTrigger>
      {second ? <CommandsTrigger commands={[{ id: 'only', label: 'Only here' }]}>Two</CommandsTrigger> : null}
    </>
  );
}

const ctrlK = (extra: KeyboardEventInit = { ctrlKey: true }) => key('k', document, extra);

describe('CommandsTrigger', () => {
  it('is a button of the set that opens the palette by a press or by Ctrl+K and Meta+K, which it announces', async () => {
    const { container } = renderWithUi(<Host />);
    const button = container.querySelector('button')!;
    expect(button.className).toBe('keanu-button');
    expect(button.getAttribute('type')).toBe('button');
    expect(button.getAttribute('aria-keyshortcuts')).toBe('Control+K Meta+K');
    expect(button.getAttribute('aria-haspopup')).toBe('dialog');
    ctrlK();
    await settle();
    expect(palette()).not.toBeNull();
    type('sett');
    key('Enter');
    await settle();
    expect(container.querySelector('output')?.textContent).toBe('settings');
    expect(palette()).toBeNull();
    ctrlK({ metaKey: true });
    await settle();
    expect(palette()).not.toBeNull();
    key('Escape');
    await settle();
    act(() => button.click());
    await settle();
    expect(palette()).not.toBeNull();
  });

  it('renders the application element given in render, with the same attributes', () => {
    const { container } = renderWithUi(
      <CommandsTrigger commands={COMMANDS} render={<button type="button" className="keanu-icon-button" aria-label="Commands" />} />,
    );
    const button = container.querySelector('button')!;
    expect(button.className).toBe('keanu-icon-button');
    expect(button.getAttribute('aria-label')).toBe('Commands');
    expect(button.getAttribute('aria-keyshortcuts')).toBe('Control+K Meta+K');
  });

  it('lets only the last trigger answer Ctrl+K, and hands it back when that one leaves', async () => {
    const { rerender } = renderWithUi(<Two second />);
    ctrlK();
    await settle();
    expect(options().map((option) => option.textContent?.trim())).toEqual(['Only here']);
    key('Escape');
    await act(() => new Promise((resolve) => setTimeout(resolve, 300)));
    expect(palette()).toBeNull();
    rerender(<Two second={false} />);
    ctrlK();
    await settle();
    expect(options().length).toBe(COMMANDS.length);
  });

  it('opens nothing while a dialog is open, and leaves the keys to the page', async () => {
    renderWithUi(
      <>
        <Two second />
        <Probe />
      </>,
    );
    act(() => void seen.commands!.open({ commands: [{ id: 'x', label: 'Already open' }] }));
    await settle();
    const event = ctrlK();
    await settle();
    expect(document.querySelectorAll('.keanu-command-palette').length).toBe(1);
    expect(event.defaultPrevented).toBe(false);
  });
});
