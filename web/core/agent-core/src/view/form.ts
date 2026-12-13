// The form of a question the run asks (an interrupt for input): drawn from its `responseSchema` when that is flat
// (an object of strings, numbers, integers, booleans and choices), else one JSON field. The schema is the server's;
// its names and titles are shown as text.
import type { Json, JsonObject } from '../wire.ts';

export type FieldKind = 'string' | 'number' | 'integer' | 'boolean' | 'enum';

export interface FormField {
  readonly name: string;
  readonly label: string;
  readonly kind: FieldKind;
  readonly required: boolean;
  /** The choices of an `enum` field. */
  readonly options: readonly (string | number | boolean | null)[];
}

const isObject = (value: Json | undefined): value is JsonObject => typeof value === 'object' && value !== null && !Array.isArray(value);
const KINDS: readonly string[] = ['string', 'number', 'integer', 'boolean'];

/** The fields of a flat schema; `null` when the schema is anything else. */
export function flatFields(schema: JsonObject | undefined): readonly FormField[] | null {
  if (!schema || schema['type'] !== 'object') return null;
  const properties = schema['properties'];
  if (!isObject(properties)) return null;
  const listed = schema['required'];
  const required = Array.isArray(listed) ? listed.filter((name): name is string => typeof name === 'string') : [];
  const fields: FormField[] = [];
  for (const [name, property] of Object.entries(properties)) {
    if (!isObject(property)) return null;
    const title = typeof property['title'] === 'string' && property['title'].trim() !== '' ? property['title'] : name;
    const choices = property['enum'];
    if (Array.isArray(choices)) {
      if (choices.length === 0 || !choices.every((choice) => choice === null || typeof choice !== 'object')) return null;
      fields.push({ name, label: title, kind: 'enum', required: required.includes(name), options: choices as (string | number | boolean | null)[] });
      continue;
    }
    const type = property['type'];
    if (typeof type !== 'string' || !KINDS.includes(type)) return null;
    fields.push({ name, label: title, kind: type as FieldKind, required: required.includes(name), options: [] });
  }
  return fields.length > 0 ? fields : null;
}

/** The value of each field as the person left it: the text of a field or of a choice, a checkbox. */
export type FormValues = Readonly<Record<string, string | boolean>>;

/** The answer of a filled form, or the names of the fields that are not right (missing, or not a number). */
export function formAnswer(fields: readonly FormField[], values: FormValues): { readonly payload: JsonObject } | { readonly invalid: readonly string[] } {
  const payload: Record<string, Json> = {};
  const invalid: string[] = [];
  for (const field of fields) {
    const value = values[field.name];
    if (field.kind === 'boolean') {
      payload[field.name] = value === true;
      continue;
    }
    const text = typeof value === 'string' ? value.trim() : '';
    if (text === '') {
      if (field.required) invalid.push(field.name);
      continue;
    }
    if (field.kind === 'enum') {
      const chosen = field.options.find((option) => String(option) === text);
      if (chosen !== undefined) payload[field.name] = chosen;
      else invalid.push(field.name);
    } else if (field.kind === 'string') {
      payload[field.name] = text;
    } else {
      const number = Number(text);
      if (Number.isFinite(number) && (field.kind === 'number' || Number.isInteger(number))) payload[field.name] = number;
      else invalid.push(field.name);
    }
  }
  return invalid.length > 0 ? { invalid } : { payload };
}

/** JSON text, read; `undefined` when it is not JSON. */
export function readJson(text: string): Json | undefined {
  try {
    return JSON.parse(text) as Json;
  } catch {
    return undefined;
  }
}
