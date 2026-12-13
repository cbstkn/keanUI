/**
 * The logic of a command palette, for both frameworks: the commands that match what is typed, ranked, in their
 * groups, and the one active for Enter. Matching ignores accents and case: a label that starts with the query comes
 * first, then a label with a word that does, then one that holds it, then a keyword that holds it, then a label with
 * the query's letters in order (from three letters on). Ties keep the order given; groups keep the order of their first result.
 */
import { type Clock, systemClock } from './clock.ts';
import { createStore, type Store } from './store.ts';

/** How long the typing rests before the count of matching commands is said. */
export const COMMAND_COUNT_DELAY_MS = 200;

export interface Command {
  readonly id: string;
  readonly label: string;
  readonly group?: string;
  /** Other words that find it. */
  readonly keywords?: readonly string[];
  /** Shown at the end of its row: a shortcut, a place. */
  readonly hint?: string;
  /** The name of an icon of @keanui/design, drawn before the label (the package depends on none). */
  readonly icon?: string;
  readonly disabled?: boolean;
}

export interface CommandGroup {
  readonly name: string | null;
  readonly commands: readonly Command[];
}

export interface CommandState {
  readonly query: string;
  readonly groups: readonly CommandGroup[];
  /** The id of the command Enter would choose; none when nothing enabled matches. */
  readonly active: string | null;
  readonly count: number;
}

export interface CommandStore extends Store<CommandState> {
  setQuery(text: string): void;
  /** The next or the previous enabled result, wrapping. */
  move(step: 1 | -1): void;
  first(): void;
  last(): void;
  /** The active command, or none. */
  chosen(): Command | null;
}

/** How well a command matches a query: lower is better, `null` not at all. */
function rank(command: Command, query: string, fold: (text: string) => string): number | null {
  if (!query) return 0;
  const label = fold(command.label);
  if (label.startsWith(query)) return 0;
  if (label.split(/[\s\-_/.,:;]+/).some((word) => word.startsWith(query))) return 1;
  if (label.includes(query)) return 2;
  if ((command.keywords ?? []).some((keyword) => fold(keyword).includes(query))) return 3;
  // Letters in order only from three on: fewer find nearly everything.
  if (query.length < 3) return null;
  let at = 0;
  for (const letter of label) if (letter === query[at]) at++;
  return at === query.length ? 4 : null;
}

export interface CommandStoreOptions {
  readonly locale: string;
  /** The clock of the delay before the count is said; the real one by default. */
  readonly clock?: Clock;
  /** Says how many commands match (none included), once the typing rests for COMMAND_COUNT_DELAY_MS. */
  readonly announce?: (count: number) => void;
}

export function createCommandStore(commands: readonly Command[], options: CommandStoreOptions): CommandStore {
  const clock = options.clock ?? systemClock;
  let cancel: (() => void) | undefined;
  const fold = (text: string): string => text.normalize('NFD').replace(/\p{M}/gu, '').toLocaleLowerCase(options.locale);
  let query = '';
  let active: string | null = null;

  function results(): readonly Command[] {
    const folded = fold(query.trim());
    return commands
      .map((command, index) => ({ command, index, score: rank(command, folded, fold) }))
      .filter((item): item is { command: Command; index: number; score: number } => item.score !== null)
      .sort((a, b) => a.score - b.score || a.index - b.index)
      .map((item) => item.command);
  }

  function grouped(list: readonly Command[]): readonly CommandGroup[] {
    const groups: { name: string | null; commands: Command[] }[] = [];
    for (const command of list) {
      const name = command.group ?? null;
      const found = groups.find((item) => item.name === name);
      if (found) found.commands.push(command);
      else groups.push({ name, commands: [command] });
    }
    return groups;
  }

  /** The results in the order they are shown: group by group. */
  let ordered: readonly Command[] = [];

  function state(): CommandState {
    const groups = grouped(results());
    ordered = groups.flatMap((group) => group.commands);
    if (!ordered.some((command) => command.id === active && !command.disabled)) active = ordered.find((command) => !command.disabled)?.id ?? null;
    return { query, groups, active, count: ordered.length };
  }

  const store = createStore(state());
  const changed = (): void => store.set(state());
  const enabled = (): readonly Command[] => ordered.filter((command) => !command.disabled);

  return {
    get: store.get,
    subscribe: store.subscribe,
    setQuery(text) {
      if (text === query) return;
      query = text;
      active = null;
      changed();
      cancel?.();
      const announce = options.announce;
      if (announce) cancel = clock.setTimeout(() => announce(store.get().count), COMMAND_COUNT_DELAY_MS);
    },
    move(step) {
      const list = enabled();
      if (!list.length) return;
      const at = list.findIndex((command) => command.id === active);
      active = list[(at + step + list.length) % list.length]?.id ?? null;
      changed();
    },
    first() {
      active = enabled()[0]?.id ?? null;
      changed();
    },
    last() {
      active = enabled().at(-1)?.id ?? null;
      changed();
    },
    chosen() {
      return ordered.find((command) => command.id === active && !command.disabled) ?? null;
    },
  };
}
