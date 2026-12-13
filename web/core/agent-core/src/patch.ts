// JSON Patch (RFC 6902) for STATE_DELTA and ACTIVITY_DELTA, without a
// dependency. Nothing is changed in place: the document that goes in is the
// document that was, so a patch that fails half-way leaves no trace.
import type { Json, PatchOperation } from './wire.ts';

const FAIL = Symbol();
/** How deep a path, or a value compared by `test`, may reach: deeper fails the patch instead of the stack. */
const MAX_DEPTH = 256;
type Result = Json | typeof FAIL;
type Members = Readonly<Record<string, Json>>;
type Container = readonly Json[] | Members;

const isContainer = (value: Json): value is Container => typeof value === 'object' && value !== null;

/** `/a/b~1c` to `['a', 'b/c']`. The decoder has already checked the pointer's syntax. */
function tokens(pointer: string): string[] {
  return pointer
    .split('/')
    .slice(1)
    .map((token) => token.replaceAll('~1', '/').replaceAll('~0', '~'));
}

/** The position a token names in a list, or -1: digits without a leading zero, or `-` for the end when adding. */
function position(list: readonly Json[], token: string, adding: boolean): number {
  if (adding && token === '-') return list.length;
  if (!/^(0|[1-9]\d*)$/.test(token)) return -1;
  const index = Number(token);
  return index < list.length || (adding && index === list.length) ? index : -1;
}

function child(node: Json, token: string): Result {
  if (!isContainer(node)) return FAIL;
  if (Array.isArray(node)) {
    // A null element is a value: only a position outside the list is absent.
    const index = position(node, token, false);
    return index < 0 ? FAIL : (node[index] as Json);
  }
  // Own keys only, so that `/constructor` is absent and not the function every object inherits.
  return Object.hasOwn(node, token) ? ((node as Members)[token] as Json) : FAIL;
}

function read(document: Json, path: readonly string[]): Result {
  let node: Result = document;
  for (const token of path) {
    node = child(node, token);
    if (node === FAIL) return FAIL;
  }
  return node;
}

/** A copy of `node` with one child set (`value` given) or removed. */
function write(node: Json, token: string, value: Json | undefined, mode: 'add' | 'replace' | 'remove'): Result {
  if (!isContainer(node)) return FAIL;
  if (Array.isArray(node)) {
    const index = position(node, token, mode === 'add');
    if (index < 0) return FAIL;
    const copy = [...node];
    if (value === undefined) copy.splice(index, 1);
    else copy.splice(index, mode === 'add' ? 0 : 1, value);
    return copy;
  }
  // A key that would reach the prototype is refused rather than written.
  if (token === '__proto__' || (mode !== 'add' && !Object.hasOwn(node, token))) return FAIL;
  const others = Object.entries(node as Members).filter(([key]) => key !== token);
  // Listing the entries keeps the order of the keys that stay; a replaced key keeps its place.
  if (value === undefined) return Object.fromEntries(others);
  return mode === 'add' && !Object.hasOwn(node, token) ? { ...(node as Members), [token]: value } : Object.fromEntries(Object.entries(node as Members).map(([key, old]) => [key, key === token ? value : old]));
}

/** Rebuilds the path from the root down to the place of the change, sharing everything beside it. */
function change(node: Json, path: readonly string[], value: Json | undefined, mode: 'add' | 'replace' | 'remove'): Result {
  const [token, ...rest] = path;
  if (token === undefined) return value === undefined ? FAIL : value;
  if (rest.length === 0) return write(node, token, value, mode);
  const inner = child(node, token);
  if (inner === FAIL) return FAIL;
  const changed = change(inner, rest, value, mode);
  return changed === FAIL ? FAIL : write(node, token, changed, 'replace');
}

function equal(a: Json, b: Json, depth = 0): boolean {
  if (a === b) return true;
  if (depth > MAX_DEPTH || !isContainer(a) || !isContainer(b) || Array.isArray(a) !== Array.isArray(b)) return false;
  const keys = Object.keys(a);
  return keys.length === Object.keys(b).length && keys.every((key) => Object.hasOwn(b, key) && equal((a as Record<string, Json>)[key] as Json, (b as Record<string, Json>)[key] as Json, depth + 1));
}

function step(document: Json, operation: PatchOperation): Result {
  const path = tokens(operation.path);
  if (path.length > MAX_DEPTH || (operation.from !== undefined && tokens(operation.from).length > MAX_DEPTH)) return FAIL;
  const value = operation.value as Json;
  switch (operation.op) {
    case 'add':
      return change(document, path, value, 'add');
    case 'replace':
      return change(document, path, value, 'replace');
    case 'remove':
      return change(document, path, undefined, 'remove');
    case 'test': {
      const found = read(document, path);
      return found !== FAIL && equal(found, value) ? document : FAIL;
    }
    default: {
      const from = tokens(operation.from as string);
      const moved = read(document, from);
      if (moved === FAIL) return FAIL;
      if (operation.op === 'copy') return change(document, path, moved, 'add');
      // A value cannot be moved into itself.
      if (from.length < path.length && from.every((token, index) => token === path[index])) return FAIL;
      const without = change(document, from, undefined, 'remove');
      return without === FAIL ? FAIL : change(without, path, moved, 'add');
    }
  }
}

export type PatchResult = { readonly ok: true; readonly value: Json } | { readonly ok: false; readonly failedAt: number };

/** Applies a patch atomically: every operation in order, or none of them. */
export function applyPatch(document: Json, patch: readonly PatchOperation[]): PatchResult {
  let value = document;
  for (const [index, operation] of patch.entries()) {
    const next = step(value, operation);
    if (next === FAIL) return { ok: false, failedAt: index };
    value = next;
  }
  return { ok: true, value };
}
