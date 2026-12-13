import { ApplicationRef, Component, signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import type { Command } from '@keanui/ui-core';

import { KeanuVoice } from '../feedback/voice';
import { clearOverlays } from '../testing/overlays';
import { KeanuCommands, KeanuCommandsTrigger } from './commands';

const COMMANDS: readonly Command[] = [
  { id: 'new-project', label: 'New project', group: 'Projects', hint: 'Ctrl+N', icon: 'add' },
  { id: 'open-project', label: 'Open a project', group: 'Projects' },
  { id: 'archive', label: 'Archive the project', group: 'Projects', disabled: true },
  { id: 'settings', label: 'Settings', group: 'Account' },
  { id: 'help', label: 'Help' },
];

@Component({
  imports: [KeanuCommandsTrigger],
  template: `<button type="button" keanuCommands [commands]="commands" (chosen)="chosen.set($event)">Commands</button>`,
})
class Host {
  readonly commands = COMMANDS;
  readonly chosen = signal<string | null>(null);
}

const palette = () => document.querySelector<HTMLElement>('.keanu-command-palette');
const input = () => palette()!.querySelector<HTMLInputElement>('input.keanu-command-palette-input')!;
const options = () => [...palette()!.querySelectorAll<HTMLElement>('[role=option]')];
const type = (text: string) => {
  input().value = text;
  input().dispatchEvent(new Event('input'));
};
const key = (name: string, extra: KeyboardEventInit = {}) =>
  input().dispatchEvent(new KeyboardEvent('keydown', { key: name, bubbles: true, cancelable: true, ...extra }));

@Component({
  imports: [KeanuCommandsTrigger],
  template: `<button type="button" keanuCommands [commands]="commands" (chosen)="first.set($event)">One</button>
    @if (second()) {
      <button type="button" keanuCommands [commands]="others" (chosen)="last.set($event)">Two</button>
    }`,
})
class Two {
  readonly commands = COMMANDS;
  readonly others: readonly Command[] = [{ id: 'only', label: 'Only here' }];
  readonly second = signal(true);
  readonly first = signal<string | null>(null);
  readonly last = signal<string | null>(null);
}

describe('KeanuCommands', () => {
  afterEach(() => clearOverlays());

  it('opens a dialog with a combobox over a listbox of the commands in their groups, the first one active', async () => {
    await openAndSettle();
    const dialog = palette()!.closest('[role=dialog]')!;
    expect(dialog.getAttribute('aria-label')).toBe('Commands');
    expect(input().getAttribute('role')).toBe('combobox');
    expect(input().getAttribute('aria-expanded')).toBe('true');
    const list = palette()!.querySelector('[role=listbox]')!;
    expect(input().getAttribute('aria-controls')).toBe(list.id);
    expect([...list.querySelectorAll('.keanu-command-palette-heading')].map((heading) => heading.textContent?.trim())).toEqual(['Projects', 'Account']);
    expect(options().map((option) => option.querySelector('.keanu-command-palette-label')?.textContent?.trim())).toEqual([
      'New project', 'Open a project', 'Archive the project', 'Settings', 'Help',
    ]);
    expect(input().getAttribute('aria-activedescendant')).toBe(options()[0]!.id);
    expect(options().map((option) => option.id.replace(/^.*-option-/, ''))).toEqual(['0', '1', '2', '3', '4']);
    expect(input().getAttribute('enterkeyhint')).toBe('go');
    expect(options()[0]!.getAttribute('aria-selected')).toBe('true');
    expect(options()[2]!.getAttribute('aria-disabled')).toBe('true');
    expect(options()[0]!.querySelector('.keanu-command-palette-hint')?.textContent?.trim()).toBe('Ctrl+N');
    expect(document.activeElement).toBe(input());
  });

  it('filters as it is typed, moves with the arrows past disabled commands, and chooses with Enter', async () => {
    const { result } = await openAndSettle();
    type('project');
    await settle();
    expect(options().length).toBe(3);
    key('ArrowDown');
    await settle();
    expect(input().getAttribute('aria-activedescendant')).toBe(options()[1]!.id);
    key('ArrowDown');
    await settle();
    expect(input().getAttribute('aria-activedescendant')).toBe(options()[0]!.id);
    key('ArrowUp');
    await settle();
    key('Enter');
    expect(await result).toBe('open-project');
  });

  it('says how many commands match, once the typing rests, and shows an empty line for none', async () => {
    const said: string[] = [];
    TestBed.inject(KeanuVoice).say = (text: string) => void said.push(text);
    await openAndSettle();
    type('zzz');
    await settle();
    expect(palette()!.querySelector('.keanu-command-palette-empty')?.textContent?.trim()).toBe('No results');
    expect(input().hasAttribute('aria-activedescendant')).toBe(false);
    await new Promise((resolve) => setTimeout(resolve, 250));
    expect(said.at(-1)).toBe('No results');
  });

  it('chooses a command with a click, never a disabled one', async () => {
    const { result } = await openAndSettle();
    options()[2]!.click();
    await settle();
    expect(palette()).not.toBeNull();
    options()[3]!.click();
    expect(await result).toBe('settings');
  });

  it('closes with Escape and gives nothing back', async () => {
    const { result } = await openAndSettle();
    key('Escape', { keyCode: 27 });
    expect(await result).toBeNull();
  });

  it('opens from its trigger by a press or by Ctrl+K and Meta+K, which the trigger announces', async () => {
    const fixture = TestBed.createComponent(Host);
    await fixture.whenStable();
    const button = (fixture.nativeElement as HTMLElement).querySelector('button')!;
    expect(button.getAttribute('aria-keyshortcuts')).toBe('Control+K Meta+K');
    expect(button.getAttribute('aria-haspopup')).toBe('dialog');
    document.dispatchEvent(new KeyboardEvent('keydown', { key: 'k', ctrlKey: true, bubbles: true, cancelable: true }));
    await fixture.whenStable();
    expect(palette()).not.toBeNull();
    type('sett');
    await fixture.whenStable();
    key('Enter');
    await fixture.whenStable();
    await new Promise((resolve) => setTimeout(resolve, 0));
    expect(fixture.componentInstance.chosen()).toBe('settings');
    clearOverlays();
    document.dispatchEvent(new KeyboardEvent('keydown', { key: 'k', metaKey: true, bubbles: true, cancelable: true }));
    await fixture.whenStable();
    expect(palette()).not.toBeNull();
  });
});

async function settle(): Promise<void> {
  await TestBed.inject(ApplicationRef).whenStable();
}

/** Opens the palette with the commands and waits for it to draw; `result` resolves when it closes. */
async function openAndSettle(): Promise<{ result: Promise<string | null> }> {
  const result = TestBed.inject(KeanuCommands).open({ commands: COMMANDS });
  await settle();
  return { result };
}

describe('KeanuCommandsTrigger, more than one on a page', () => {
  afterEach(() => clearOverlays());
  const ctrlK = () => document.dispatchEvent(new KeyboardEvent('keydown', { key: 'k', ctrlKey: true, bubbles: true, cancelable: true }));

  it('lets only the last trigger answer Ctrl+K, and hands it back when that one leaves', async () => {
    const fixture = TestBed.createComponent(Two);
    await fixture.whenStable();
    ctrlK();
    await fixture.whenStable();
    expect(options().map((option) => option.textContent?.trim())).toEqual(['Only here']);
    key('Escape', { keyCode: 27 });
    await new Promise((resolve) => setTimeout(resolve, 300));
    await fixture.whenStable();
    expect(palette()).toBeNull();
    fixture.componentInstance.second.set(false);
    await fixture.whenStable();
    ctrlK();
    await fixture.whenStable();
    expect(options().length).toBe(COMMANDS.length);
  });

  it('opens nothing while a dialog is open, and leaves the keys to the page', async () => {
    const fixture = TestBed.createComponent(Two);
    await fixture.whenStable();
    void TestBed.inject(KeanuCommands).open({ commands: [{ id: 'x', label: 'Already open' }] });
    await fixture.whenStable();
    const event = new KeyboardEvent('keydown', { key: 'k', ctrlKey: true, bubbles: true, cancelable: true });
    document.dispatchEvent(event);
    await fixture.whenStable();
    expect(document.querySelectorAll('.keanu-command-palette').length).toBe(1);
    expect(event.defaultPrevented).toBe(false);
  });
});
