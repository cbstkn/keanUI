// A file a user adds to the composer has a life of its own, apart from the
// message: it is checked, uploaded with progress, and only then can the message
// be sent. The life is a state machine, pure, so both component sets show the
// same thing; the small controller under it runs the application's adapter.
import { AgentCoreError } from './errors.ts';
import type { FilePart } from './thread.ts';
import type { PartSource } from './wire.ts';

export type AttachmentStatus = 'validating' | 'uploading' | 'ready' | 'failed';

export interface Attachment {
  readonly id: string;
  readonly name: string;
  readonly mediaType: string;
  readonly size: number;
  readonly status: AttachmentStatus;
  /** From 0 to 1, and never backwards. */
  readonly progress: number;
  /** Why it failed, as a code the interface words. */
  readonly error?: string;
  /** What the message will carry, once uploaded. */
  readonly part?: FilePart;
}

export type AttachmentAction =
  | { readonly type: 'add'; readonly id: string; readonly name: string; readonly mediaType: string; readonly size: number }
  | { readonly type: 'validated'; readonly id: string }
  | { readonly type: 'progress'; readonly id: string; readonly loaded: number; readonly total: number }
  | { readonly type: 'uploaded'; readonly id: string; readonly part: FilePart }
  | { readonly type: 'failed'; readonly id: string; readonly code: string }
  | { readonly type: 'remove'; readonly id: string }
  | { readonly type: 'clear' };

/**
 * The next state of the attachment list. An action that does not fit the state
 * an attachment is in (progress for one that failed, a second upload) changes
 * nothing: late news from an upload that was removed is simply ignored.
 */
export function reduceAttachments(state: readonly Attachment[], action: AttachmentAction): readonly Attachment[] {
  if (action.type === 'clear') return state.length === 0 ? state : [];
  if (action.type === 'add') {
    if (state.some((item) => item.id === action.id)) return state;
    return [...state, { id: action.id, name: action.name, mediaType: action.mediaType, size: action.size, status: 'validating', progress: 0 }];
  }
  if (action.type === 'remove') return state.some((item) => item.id === action.id) ? state.filter((item) => item.id !== action.id) : state;
  const current = state.find((item) => item.id === action.id);
  if (!current) return state;
  let next: Attachment | undefined;
  if (action.type === 'validated' && current.status === 'validating') next = { ...current, status: 'uploading' };
  else if (action.type === 'progress' && current.status === 'uploading' && action.total > 0) {
    const progress = Math.min(1, Math.max(current.progress, action.loaded / action.total));
    if (progress > current.progress) next = { ...current, progress };
  } else if (action.type === 'uploaded' && current.status === 'uploading') next = { ...current, status: 'ready', progress: 1, part: action.part };
  else if (action.type === 'failed' && (current.status === 'validating' || current.status === 'uploading')) next = { ...current, status: 'failed', error: action.code };
  return next ? state.map((item) => (item === current ? (next as Attachment) : item)) : state;
}

/** Whether a message may be sent: nothing is still on its way and nothing failed. */
export const attachmentsReady = (state: readonly Attachment[]): boolean => state.every((item) => item.status === 'ready');

/** The parts a message carries for its uploaded files, in the order they were added. */
export const attachmentParts = (state: readonly Attachment[]): readonly FilePart[] => state.flatMap((item) => (item.part ? [item.part] : []));

/** What the controller needs to know of a file: a browser `File` fits, and so does a test's plain object. */
export interface AttachmentFile {
  readonly name: string;
  readonly type: string;
  readonly size: number;
}

/** The application's side: its rules for what may be attached, and where a file is uploaded to. */
export interface AttachmentAdapter<F extends AttachmentFile = AttachmentFile> {
  /** Throws an `AgentCoreError` whose message is the reason code (`too_large`, `type_not_allowed`…). */
  validate?(file: F): void | Promise<void>;
  /** Uploads to the application's own backend and says how the message refers to the file. */
  upload(file: F, context: { readonly signal: AbortSignal; readonly onProgress: (loaded: number, total: number) => void }): Promise<PartSource>;
  /** Called when an uploaded file is taken out again. */
  remove?(part: FilePart): void | Promise<void>;
}

export interface AttachmentsController<F extends AttachmentFile = AttachmentFile> {
  getSnapshot(): readonly Attachment[];
  subscribe(listener: () => void): () => void;
  /** Adds a file and follows it to `ready` or `failed`. Never rejects: a failure is a state. */
  add(file: F): Promise<void>;
  remove(id: string): void;
  /** Empties the list after a message was sent: the files now belong to the message. */
  clear(): void;
}

const kindOf = (mediaType: string): FilePart['kind'] => (/^(image|audio|video)\//.exec(mediaType)?.[1] as FilePart['kind'] | undefined) ?? 'document';

export function createAttachments<F extends AttachmentFile>(options: { readonly adapter: AttachmentAdapter<F>; readonly idGenerator?: () => string }): AttachmentsController<F> {
  const { adapter } = options;
  const newId = options.idGenerator ?? (() => crypto.randomUUID());
  const listeners = new Set<() => void>();
  const uploads = new Map<string, AbortController>();
  let state: readonly Attachment[] = [];

  function dispatch(action: AttachmentAction): void {
    const next = reduceAttachments(state, action);
    if (next === state) return;
    state = next;
    for (const listener of [...listeners]) listener();
  }
  function release(item: Attachment): void {
    uploads.get(item.id)?.abort();
    uploads.delete(item.id);
  }

  return {
    getSnapshot: () => state,
    subscribe(listener) {
      listeners.add(listener);
      return () => listeners.delete(listener);
    },
    async add(file) {
      const id = newId();
      const abort = new AbortController();
      uploads.set(id, abort);
      dispatch({ type: 'add', id, name: file.name, mediaType: file.type, size: file.size });
      try {
        await adapter.validate?.(file);
        dispatch({ type: 'validated', id });
        const source = await adapter.upload(file, { signal: abort.signal, onProgress: (loaded, total) => dispatch({ type: 'progress', id, loaded, total }) });
        dispatch({ type: 'uploaded', id, part: { type: 'file', id, kind: kindOf(file.type), source, name: file.name } });
      } catch (error) {
        // Only our own error carries a code meant to be shown; anything else is an upload that failed.
        dispatch({ type: 'failed', id, code: error instanceof AgentCoreError ? error.message : 'upload_failed' });
      } finally {
        uploads.delete(id);
      }
    },
    remove(id) {
      const item = state.find((other) => other.id === id);
      if (!item) return;
      release(item);
      dispatch({ type: 'remove', id });
      if (item.part) void Promise.resolve(adapter.remove?.(item.part)).catch(() => undefined);
    },
    clear() {
      state.forEach(release);
      dispatch({ type: 'clear' });
    },
  };
}
