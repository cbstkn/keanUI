// An explicitly connected MCP client owns the server identity and transport.
// The assistant never infers prompts, URLs or renderable apps from the transcript.
import { answerElicitation, parseElicitation, type Elicitation, type ElicitationValues } from './elicitation.ts';
import { attachApp, prepareApp, sandboxUrl, type McpApp } from './app.ts';

export { parseElicitation, answerElicitation, initialElicitationValues, type Elicitation, type ElicitationField, type ElicitationValues } from './elicitation.ts';
export { mcpAppUri, type McpApp } from './app.ts';

export interface McpOptions {
  readonly threadId: string;
  readonly serverName: string;
  readonly urlOrigins?: readonly string[];
  /** Dedicated origin serving an MCP Apps sandbox proxy. Omit to disable apps. */
  readonly proxyUrl?: string;
}
export interface McpSnapshot {
  readonly prompt: (Elicitation & { readonly id: number }) | null;
  readonly app: { readonly id: number; readonly title: string } | null;
}
export type McpAnswer = { action: 'accept'; content?: Record<string, string | boolean | number | string[]> } | { action: 'cancel' | 'decline' };
export interface McpHost {
  readonly threadId: string;
  readonly serverName: string;
  readonly capabilities: {
    elicitation: { form: Record<string, never>; url?: Record<string, never> };
    extensions?: { 'io.modelcontextprotocol/ui': { mimeTypes: string[] } };
  };
  onElicit(request: { params: unknown }, extra: { signal: AbortSignal }): Promise<McpAnswer>;
  getSnapshot(): McpSnapshot;
  subscribe(listener: () => void): () => void;
  elicit(params: unknown, signal?: AbortSignal): Promise<McpAnswer>;
  respond(id: number, action: McpAnswer['action'], values?: ElicitationValues): readonly string[];
  openApp(input: McpApp): number;
  mountApp(id: number, element: HTMLElement, onError: () => void): () => void;
  closeApp(id: number): void;
  cancelAll(): void;
}

interface Pending {
  prompt: NonNullable<McpSnapshot['prompt']>;
  finish(answer: McpAnswer): void;
}

export function createMcpHost({ threadId, serverName, urlOrigins, proxyUrl }: McpOptions): McpHost {
  if (!threadId.trim() || !serverName.trim()) throw new TypeError('An MCP host needs a thread and a server name');
  const allowed = new Set(urlOrigins);
  for (const origin of allowed) {
    const url = new URL(origin);
    if (url.protocol !== 'https:' || origin !== url.origin) throw new TypeError('Use an exact HTTPS origin without a path');
  }
  const proxy = proxyUrl === undefined ? undefined : sandboxUrl(proxyUrl);
  const listeners = new Set<() => void>();
  const pending: Pending[] = [];
  let snapshot: McpSnapshot = { prompt: null, app: null };
  let next = 0;
  let app: ReturnType<typeof prepareApp> | undefined;
  let detach: (() => void) | undefined;

  function update() {
    const prompt = pending[0]?.prompt ?? null;
    const visible = app?.summary ?? null;
    if (snapshot.prompt === prompt && snapshot.app === visible) return;
    snapshot = { prompt, app: visible };
    for (const listener of listeners) listener();
  }

  function removeApp() {
    detach?.();
    detach = undefined;
    app = undefined;
  }

  const host: McpHost = {
    threadId, serverName,
    capabilities: {
      elicitation: { form: {}, ...(allowed.size ? { url: {} } : {}) },
      ...(proxy ? { extensions: { 'io.modelcontextprotocol/ui': { mimeTypes: ['text/html;profile=mcp-app'] } } } : {}),
    },
    onElicit: ({ params }, { signal }) => host.elicit(params, signal),
    getSnapshot: () => snapshot,
    subscribe(listener) {
      listeners.add(listener);
      return () => { listeners.delete(listener); };
    },
    async elicit(params, signal) {
      if (signal?.aborted) return { action: 'cancel' };
      const request = parseElicitation(params);
      if (request.mode === 'url' && !allowed.has(new URL(request.url).origin)) throw new TypeError('Untrusted elicitation origin');
      return new Promise<McpAnswer>((resolve) => {
        const entry: Pending = {
          prompt: { ...request, id: ++next },
          finish(answer) {
            signal?.removeEventListener('abort', abort);
            resolve(answer);
          },
        };
        function abort() {
          const index = pending.indexOf(entry);
          if (index < 0) return;
          pending.splice(index, 1);
          entry.finish({ action: 'cancel' });
          update();
        }
        signal?.addEventListener('abort', abort, { once: true });
        pending.push(entry);
        update();
      });
    },
    respond(id, action, values = {}) {
      const current = pending[0];
      if (!current || current.prompt.id !== id) throw new RangeError('This prompt is no longer active');
      let answer: McpAnswer;
      if (action === 'accept' && current.prompt.mode === 'form') {
        const result = answerElicitation(current.prompt, values);
        if ('invalid' in result) return result.invalid;
        answer = { action, content: result.content };
      } else {
        answer = { action };
      }
      pending.shift();
      current.finish(answer);
      update();
      return [];
    },
    openApp(input) {
      const prepared = prepareApp(++next, proxy, input);
      removeApp();
      app = prepared;
      update();
      return prepared.summary.id;
    },
    mountApp(id, element, onError) {
      if (!app || app.summary.id !== id) throw new RangeError('This app is no longer active');
      detach?.();
      const close = attachApp(app, element, onError);
      detach = close;
      return () => {
        if (detach === close) {
          close();
          detach = undefined;
        }
      };
    },
    closeApp(id) {
      if (app?.summary.id !== id) return;
      removeApp();
      update();
    },
    cancelAll() {
      removeApp();
      for (const entry of pending.splice(0)) entry.finish({ action: 'cancel' });
      update();
    },
  };
  return host;
}
