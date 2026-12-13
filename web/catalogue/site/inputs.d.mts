import type { InputKind, InputOptions, InputValues } from '../../core/ui-inputs/dist/index.js';

type Example<K extends InputKind> = {id: K; label: string; value: InputValues[K]; config: Omit<InputOptions, 'label'>};
type Examples = { [K in InputKind]: Example<K> };
export function inputExamples(lang: string): Examples;
export function inputGroups(lang: string): {id: InputKind; name: string; note: string; related: [string, string] | null; items: Examples[InputKind][]}[];
