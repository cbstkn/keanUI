// MCP elicitation/create has a closed form schema. An unsupported field must never
// turn into an arbitrary JSON editor or disappear from the user's decision.
import type { FieldKind } from '../view/form.ts';

export type ElicitationValues = Record<string, string | boolean | string[]>;
type Format = 'email' | 'uri' | 'date' | 'date-time';
interface Option { readonly value: string; readonly label: string }
export interface ElicitationField {
  readonly name: string;
  readonly label: string;
  readonly description?: string;
  readonly kind: FieldKind | 'multi';
  readonly required: boolean;
  readonly options: readonly Option[];
  readonly initial?: string | boolean | string[];
  readonly format?: Format;
  readonly minLength?: number;
  readonly maxLength?: number;
  readonly minimum?: number;
  readonly maximum?: number;
  readonly minItems?: number;
  readonly maxItems?: number;
}

export type Elicitation =
  | { readonly mode: 'form'; readonly message: string; readonly fields: readonly ElicitationField[] }
  | { readonly mode: 'url'; readonly message: string; readonly url: string; readonly elicitationId: string };

type Dictionary = Record<string, unknown>;
function check(condition: unknown): asserts condition {
  // Avoid including server-controlled text or values in diagnostics.
  if (!condition) throw new TypeError('Invalid or unsupported MCP elicitation');
}

function object(value: unknown): Dictionary {
  check(value && typeof value === 'object' && !Array.isArray(value));
  const proto = Object.getPrototypeOf(value);
  check(proto === Object.prototype || proto === null);
  return value as Dictionary;
}

function only(input: Dictionary, keys: string[]) {
  check(Object.keys(input).every(key => keys.includes(key)));
}

function text(value: unknown): string {
  check(typeof value === 'string' && value.trim().length > 0);
  return value;
}

function strings(values: unknown): string[] {
  check(Array.isArray(values));
  return values.map(text);
}

function choices(input: Dictionary, multiple: boolean): Option[] {
  let options: Option[];
  if (input.enum !== undefined) {
    const values = strings(input.enum);
    const labels = input.enumNames === undefined ? values : strings(input.enumNames);
    check(labels.length === values.length && input.oneOf === undefined);
    options = values.map((value, i) => ({ value, label: text(labels[i]) }));
  } else {
    const titled = multiple ? input.anyOf : input.oneOf;
    check(Array.isArray(titled) && input.enumNames === undefined);
    options = titled.map(option => {
      const pair = object(option);
      only(pair, ['const', 'title']);
      return { value: text(pair.const), label: text(pair.title) };
    });
  }
  check(options.length > 0 && new Set(options.map(option => option.value)).size === options.length);
  return options;
}

function bounds<L extends string, H extends string>(input: Dictionary, lower: L, upper: H) {
  function bound(value: unknown) {
    if (value === undefined) return undefined;
    check(typeof value === 'number' && Number.isFinite(value));
    if (lower !== 'minimum') check(Number.isSafeInteger(value) && value >= 0);
    return value;
  }
  const low = bound(input[lower]);
  const high = bound(input[upper]);
  check(low === undefined || high === undefined || low <= high);
  return { ...(low === undefined ? {} : { [lower]: low }), ...(high === undefined ? {} : { [upper]: high }) };
}

function field(name: string, value: unknown, required: boolean): ElicitationField {
  check(!['__proto__', 'prototype', 'constructor'].includes(text(name)));
  // A guard against accidental credential prompts. The host must still vet its servers.
  check(!/^(?:pass(?:word|code|phrase)|apiKey|accessToken|refreshToken|clientSecret|privateKey|creditCard|cvv|otp)$/i.test(name.replace(/[-_ ]/g, '')));
  const input = object(value);
  const keys = ['type', 'title', 'description', 'default'];
  const common = {
    name, required, label: input.title === undefined ? name : text(input.title),
    ...(input.description === undefined ? {} : { description: text(input.description) }),
    options: [],
  };
  let result: ElicitationField;
  const kind = input.type;
  if (kind === 'array') {
    only(input, [...keys, 'items', 'minItems', 'maxItems']);
    const items = object(input.items);
    only(items, items.type === 'string' ? ['type', 'enum'] : ['anyOf']);
    const options = choices(items, true);
    result = { ...common, kind: 'multi', options, ...bounds(input, 'minItems', 'maxItems') };
    check((result.minItems ?? 0) <= options.length);
  } else if (kind === 'string' && (input.enum !== undefined || input.oneOf !== undefined)) {
    only(input, [...keys, 'enum', 'enumNames', 'oneOf']);
    result = { ...common, kind: 'enum', options: choices(input, false) };
  } else if (kind === 'string') {
    only(input, [...keys, 'format', 'minLength', 'maxLength']);
    const format = input.format;
    check(format === undefined || format === 'email' || format === 'uri' || format === 'date' || format === 'date-time');
    result = { ...common, kind, ...bounds(input, 'minLength', 'maxLength'), ...(format ? { format } : {}) };
  } else if (kind === 'integer' || kind === 'number') {
    only(input, [...keys, 'minimum', 'maximum']);
    result = { ...common, kind, ...bounds(input, 'minimum', 'maximum') };
  } else {
    check(kind === 'boolean');
    only(input, keys);
    result = { ...common, kind };
  }
  if (input.default === undefined) return result;
  check((kind === 'integer' || kind === 'number') === (typeof input.default === 'number'));
  const initial = typeof input.default === 'number' ? String(input.default) : input.default;
  check(typeof initial === 'string' || typeof initial === 'boolean' || Array.isArray(initial));
  check(read(result, initial) !== undefined);
  return { ...result, initial: Array.isArray(initial) ? [...initial] : initial };
}

/** Pass the request params, after the host has verified the originating MCP server. */
export function parseElicitation(params: unknown): Elicitation {
  const request = object(params);
  const message = text(request.message);
  if (request.mode === 'url') {
    const url = text(request.url);
    check(request.requestedSchema === undefined && /^https:\/\//i.test(url) && !/[\s\\]/.test(url));
    const parsed = new URL(url);
    check(!parsed.username && !parsed.password);
    return { mode: 'url', message, url: parsed.href, elicitationId: text(request.elicitationId) };
  }
  check((request.mode === undefined || request.mode === 'form') && request.url === undefined && request.elicitationId === undefined);
  const schema = object(request.requestedSchema);
  only(schema, ['type', 'properties', 'required', '$schema', 'title', 'description', 'additionalProperties']);
  check(schema.type === 'object' && (schema.additionalProperties === undefined || schema.additionalProperties === false));
  const properties = object(schema.properties);
  const required = schema.required === undefined ? [] : strings(schema.required);
  const names = new Set(required);
  check(names.size === required.length && required.every(name => Object.hasOwn(properties, name)));
  const fields = Object.entries(properties).map(([name, value]) => field(name, value, names.has(name)));
  return { mode: 'form', message, fields };
}

export function initialElicitationValues(request: Elicitation): ElicitationValues {
  const values: ElicitationValues = {};
  if (request.mode === 'form') {
    for (const { name, initial } of request.fields) {
      if (initial !== undefined) values[name] = Array.isArray(initial) ? [...initial] : initial;
    }
  }
  return values;
}

function validFormat(value: string, format: Format | undefined): boolean {
  if (!format) return true;
  if (format === 'email') return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value);
  if (format === 'uri') return !/\s/.test(value) && URL.canParse(value);
  const day = value.slice(0, 10);
  if (!/^\d{4}-\d{2}-\d{2}$/.test(day) || !Number.isFinite(Date.parse(day)) || !new Date(day).toISOString().startsWith(day)) return false;
  if (format === 'date') return day === value;
  return /^T(?:[01]\d|2[0-3]):[0-5]\d:[0-5]\d(?:\.\d+)?(?:Z|[+-](?:[01]\d|2[0-3]):[0-5]\d)$/i.test(value.slice(10));
}

const within = (n: number, min = -Infinity, max = Infinity) => n >= min && n <= max;
type Answer = Record<string, string | boolean | number | string[]>;
function read(field: ElicitationField, raw: ElicitationValues[string]): Answer[string] | undefined {
  const selected = (value: string) => field.options.some(option => option.value === value);
  if (field.kind === 'boolean') return typeof raw === 'boolean' ? raw : undefined;
  if (field.kind === 'multi') {
    if (!Array.isArray(raw) || !within(raw.length, field.minItems, field.maxItems)) return undefined;
    return new Set(raw).size === raw.length && raw.every(selected) ? [...raw] : undefined;
  }
  if (typeof raw !== 'string') return undefined;
  if (field.kind === 'enum') return selected(raw) ? raw : undefined;
  if (field.kind === 'string') return within([...raw].length, field.minLength, field.maxLength) && validFormat(raw, field.format) ? raw : undefined;
  const number = Number(raw);
  if (!/^[+-]?(?:\d+\.?\d*|\.\d+)(?:e[+-]?\d+)?$/i.test(raw) || !Number.isFinite(number)) return undefined;
  if (field.kind === 'integer' && !Number.isSafeInteger(number)) return undefined;
  return within(number, field.minimum, field.maximum) ? number : undefined;
}

/** Never silently submit a default that the person cleared, or an undeclared field. */
export function answerElicitation(request: Elicitation, values: ElicitationValues): { invalid: string[] } | { content: Answer } {
  const content: Answer = {};
  const invalid: string[] = [];
  if (request.mode === 'form') {
    for (const item of request.fields) {
      const raw = Object.hasOwn(values, item.name) ? values[item.name] : undefined;
      if (raw === undefined || (typeof raw === 'string' && !raw.trim()) || (Array.isArray(raw) && !raw.length)) {
        if (item.required) invalid.push(item.name);
        continue;
      }
      const value = read(item, raw);
      if (value === undefined) invalid.push(item.name);
      else content[item.name] = value;
    }
  }
  return invalid.length ? { invalid } : { content };
}
