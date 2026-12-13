// MCP Apps 2026-01-26, inline mode. No model context, tools, downloads or
// navigation capabilities are delegated. The application supplies an isolated proxy.
const version = '2026-01-26';
const object = (v: unknown): v is Record<string, unknown> => typeof v === 'object' && v !== null && !Array.isArray(v);
const uri = (v: unknown): v is string => typeof v === 'string' && /^ui:\/\/[^/\s?#][^\s]*$/.test(v);

export function mcpAppUri(tool: unknown): string | undefined {
  if (!object(tool) || !object(tool._meta)) return;
  const meta = tool._meta;
  const value = object(meta.ui) ? meta.ui.resourceUri : meta['ui/resourceUri'];
  return uri(value) ? value : undefined;
}

export interface McpApp {
  readonly title: string;
  /** A verified resource from the application's authenticated MCP client. */
  readonly resource: { readonly uri: string; readonly mimeType?: string; readonly text: string };
  /** Only the explicitly shared tool arguments and public result enter the frame. */
  readonly arguments?: Readonly<Record<string, unknown>>;
  readonly result?: { readonly content: readonly unknown[]; readonly structuredContent?: Readonly<Record<string, unknown>>; readonly isError?: boolean };
}

export function sandboxUrl(proxyUrl: string) {
  const proxy = new URL(proxyUrl);
  const local = proxy.protocol === 'http:' && ['localhost', '127.0.0.1'].includes(proxy.hostname);
  if ((!local && proxy.protocol !== 'https:') || proxy.username || proxy.password) throw new TypeError('Invalid sandbox proxy');
  return proxy;
}

export function prepareApp(id: number, proxy: URL | undefined, input: McpApp) {
  if (!proxy) throw new TypeError('Configure a separate MCP sandbox proxy first');
  const { resource, title, result } = input;
  if (!title.trim() || !uri(resource.uri) || resource.mimeType !== 'text/html;profile=mcp-app' || typeof resource.text !== 'string' || !resource.text.trim()) {
    throw new TypeError('Expected an MCP app HTML resource');
  }
  return {
    summary: { id, title }, proxy, html: resource.text,
    args: structuredClone(input.arguments ?? {}),
    result: result && structuredClone({ content: result.content, structuredContent: result.structuredContent, isError: result.isError }),
  };
}

export function attachApp(app: ReturnType<typeof prepareApp>, container: HTMLElement, onError: () => void) {
  const view = container.ownerDocument.defaultView;
  if (!view || app.proxy.origin === view.location.origin) {
    onError();
    return () => undefined;
  }
  const frame = container.ownerDocument.createElement('iframe');
  frame.title = app.summary.title;
  frame.referrerPolicy = 'no-referrer';
  frame.setAttribute('sandbox', 'allow-scripts allow-same-origin');
  frame.setAttribute('allow', "camera 'none'; microphone 'none'; geolocation 'none'; clipboard-write 'none'");
  frame.height = '320';
  frame.src = app.proxy.href;
  let stage: 'proxy' | 'resource' | 'initializing' | 'active' | 'closed' = 'proxy';
  function send(message: object) {
    frame.contentWindow?.postMessage({ jsonrpc: '2.0', ...message }, app.proxy.origin);
  }
  function notify(name: string, params: object) {
    send({ method: 'ui/notifications/' + name, params });
  }
  function receive(event: MessageEvent<unknown>) {
    if (event.source !== frame.contentWindow || event.origin !== app.proxy.origin || !object(event.data)) return;
    const { jsonrpc, method, params, id } = event.data;
    if (jsonrpc !== '2.0' || typeof method !== 'string') return;
    if (id !== undefined) {
      if (typeof id !== 'number' && typeof id !== 'string') return;
      if (method !== 'ui/initialize' || stage !== 'resource') {
        send({ id, error: { code: -32601, message: 'Method not available' } });
        return;
      }
      if (!object(params) || params.protocolVersion !== version || !object(params.appInfo) || !object(params.appCapabilities)) {
        send({ id, error: { code: -32602, message: 'Unsupported app initialization' } });
        fail();
        return;
      }
      stage = 'initializing';
      send({ id, result: { protocolVersion: version, hostInfo: { name: 'Assistant', version: '1' },
        hostCapabilities: { sandbox: { permissions: {}, csp: {} } }, hostContext: { displayMode: 'inline', availableDisplayModes: ['inline'] } } });
    } else if (stage === 'proxy' && method === 'ui/notifications/sandbox-proxy-ready') {
      stage = 'resource';
      notify('sandbox-resource-ready', { html: app.html, sandbox: 'allow-scripts', permissions: {}, csp: {} });
    } else if (stage === 'initializing' && method === 'ui/notifications/initialized') {
      stage = 'active';
      view?.clearTimeout(timeout);
      notify('tool-input', { arguments: app.args });
      if (app.result) notify('tool-result', app.result);
    } else if (stage === 'active' && method === 'ui/notifications/size-changed' && object(params) && typeof params.height === 'number' && Number.isFinite(params.height)) {
      frame.height = String(Math.min(800, Math.max(100, Math.ceil(params.height))));
    }
  }
  function close() {
    if (stage === 'closed') return;
    stage = 'closed';
    view?.clearTimeout(timeout);
    view?.removeEventListener('message', receive);
    frame.removeEventListener('error', fail);
    frame.remove();
  }
  function fail() {
    if (stage === 'closed') return;
    close();
    onError();
  }
  const timeout = view.setTimeout(fail, 15000);
  view.addEventListener('message', receive);
  frame.addEventListener('error', fail);
  container.append(frame);
  return close;
}
