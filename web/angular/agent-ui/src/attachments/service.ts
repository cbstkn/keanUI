import { DestroyRef, inject, InjectionToken, type Provider, signal, computed, type Signal } from '@angular/core';
import {
  AgentCoreError,
  attachmentParts,
  attachmentsReady,
  createAttachments,
  type Attachment,
  type AttachmentAdapter,
  type FilePart,
} from '@keanui/agent-core';

/** What an application allows to be attached, checked before a file is uploaded. Each limit is off without a value. */
export interface AgentAttachmentLimits {
  /** At most this many files at once; the next ones are left out, and the person is told. */
  readonly maxFiles?: number;
  /** A file over this many bytes is refused as `too_large`, without being uploaded. */
  readonly maxBytes?: number;
}

/** The files of the composer as the components read them: signals over `createAttachments`, and the previews of images. */
export interface AgentAttachments {
  readonly items: Signal<readonly Attachment[]>;
  /** Every file is uploaded (true when there is none): a message may go. */
  readonly ready: Signal<boolean>;
  /** What the message carries for the files that are uploaded. */
  readonly parts: Signal<readonly FilePart[]>;
  /** The `blob:` address of the thumbnail of an image, by attachment id; it is revoked when the file goes. */
  readonly previews: Signal<ReadonlyMap<string, string>>;
  /** Set when files were left out because of the limit; cleared by the next add or removal. */
  readonly tooMany: Signal<number | null>;
  readonly limits: AgentAttachmentLimits;
  add(files: Iterable<File>): void;
  remove(id: string): void;
  /** Empties the list after a message was sent: the files now belong to the message. */
  clear(): void;
}

export const KEANU_AGENT_ATTACHMENTS = new InjectionToken<AgentAttachments>('KEANU_AGENT_ATTACHMENTS');

function bridge(adapter: AttachmentAdapter<File>, limits: AgentAttachmentLimits): AgentAttachments {
  const { maxBytes } = limits;
  // The size limit is ours; the rest of the checking is the application's.
  const checked: AttachmentAdapter<File> =
    maxBytes === undefined
      ? adapter
      : {
          ...adapter,
          validate: async (file) => {
            if (file.size > maxBytes) throw new AgentCoreError('attachment_failed', 'too_large');
            await adapter.validate?.(file);
          },
        };
  // `add` takes its id before it first waits: the one the last call made is that of the file just added.
  let lastId = '';
  const controller = createAttachments<File>({ adapter: checked, idGenerator: () => (lastId = crypto.randomUUID()) });
  const items = signal(controller.getSnapshot());
  const previews = new Map<string, string>();
  const shown = signal<ReadonlyMap<string, string>>(new Map());
  const tooMany = signal<number | null>(null);

  const release = (id: string): void => {
    const url = previews.get(id);
    if (url === undefined) return;
    previews.delete(id);
    URL.revokeObjectURL(url);
  };
  const publish = (): void => void shown.set(new Map(previews));
  const unsubscribe = controller.subscribe(() => {
    const now = controller.getSnapshot();
    items.set(now);
    // A thumbnail lives as long as its file: removed, cleared or destroyed, its address is given back.
    const gone = [...previews.keys()].filter((id) => !now.some((item) => item.id === id));
    if (gone.length > 0) {
      gone.forEach(release);
      publish();
    }
  });
  inject(DestroyRef).onDestroy(() => {
    controller.clear();
    unsubscribe();
    [...previews.keys()].forEach(release);
  });

  return {
    items: items.asReadonly(),
    ready: computed(() => attachmentsReady(items())),
    parts: computed(() => attachmentParts(items())),
    previews: shown.asReadonly(),
    tooMany: tooMany.asReadonly(),
    limits,
    add(files) {
      tooMany.set(null);
      for (const file of files) {
        if (limits.maxFiles !== undefined && controller.getSnapshot().length >= limits.maxFiles) {
          tooMany.set(limits.maxFiles);
          continue;
        }
        void controller.add(file);
        if (file.type.startsWith('image/')) {
          previews.set(lastId, URL.createObjectURL(file));
          publish();
        }
      }
    },
    remove(id) {
      tooMany.set(null);
      controller.remove(id);
    },
    clear: () => controller.clear(),
  };
}

/**
 * The files of the composer under a component and everything in it, in its `providers`: `adapter` is the
 * application's side (what may be attached, where a file goes; it runs in an injection context) and `limits` what
 * is checked before it is asked. Without it the composer draws no list of files and no picker.
 */
export function provideAgentAttachments(adapter: () => AttachmentAdapter<File>, limits: AgentAttachmentLimits = {}): Provider {
  return { provide: KEANU_AGENT_ATTACHMENTS, useFactory: () => bridge(adapter(), limits) };
}
