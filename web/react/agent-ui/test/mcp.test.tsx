import { fakeTransport } from '@keanui/agent-core';
import { createMcpHost, type McpHost } from '@keanui/agent-core/mcp';
import { UiProvider } from '@keanui/ui-react';
import { act, cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { StrictMode } from 'react';
import { afterEach, expect, it, vi } from 'vitest';

import { Assistant, useAssistant } from '../src/index.ts';

afterEach(cleanup);

const transport = fakeTransport([]);
function Chat({ host, threadId = 't1' }: { host: McpHost; threadId?: string }) {
  const assistant = useAssistant({ transport, threadId, mcp: host });
  return <UiProvider><Assistant controller={assistant} /></UiProvider>;
}

it('mounts a tool in its own region, reports failure without leaking its input and disconnects on cleanup', async () => {
  const release = vi.fn();
  const closeApp = vi.fn();
  const mountApp = vi.fn((_id: number, _parent: HTMLElement, onError: () => void) => {
    onError();
    return release;
  });
  const state = { prompt: null, app: { id: 8, title: 'Forecast' } };
  const host = {
    ...makeHost(), serverName: 'Weather', getSnapshot: () => state,
    mountApp, closeApp, cancelAll: vi.fn(),
  } satisfies McpHost;
  const page = render(<Chat host={host} />);
  const region = screen.getByRole('region', { name: /Forecast/ });
  expect(region.matches('section.keanu-card.keanu-agent-mcp')).toBe(true);
  expect(region.contains(mountApp.mock.calls[0]?.[1] ?? null)).toBe(true);
  expect(screen.getByRole('alert').textContent).toBe('The app could not be loaded.');
  fireEvent.click(screen.getByRole('button', { name: 'Close app' }));
  expect(closeApp).toHaveBeenCalledWith(8);
  page.unmount();
  expect(release).toHaveBeenCalledOnce();
  await waitFor(() => expect(host.cancelAll).toHaveBeenCalledOnce());
});

const question = {
  message: 'Where next?',
  requestedSchema: {
    type: 'object',
    properties: {
      city: { type: 'string', title: 'Town', minLength: 3, description: 'Destination' },
      count: { type: 'integer', minimum: 1, default: 1 },
      direct: { type: 'boolean' },
      seat: { type: 'string', oneOf: [{ const: 'w', title: 'Window' }], default: 'w' },
      days: { type: 'array', items: { type: 'string', enum: ['Fri', 'Sat'] } },
    },
    required: ['city', 'direct'],
  },
};

function makeHost() {
  return createMcpHost({ threadId: 't1', serverName: 'Travel', urlOrigins: ['https://example.test'] });
}

it('accepts only validated fields, announces errors and keeps MCP answers out of the model stream', async () => {
  const host = makeHost();
  const response = host.elicit(question);
  render(<StrictMode><Chat host={host} /></StrictMode>);
  await act(async () => { await Promise.resolve(); });
  expect(screen.getByText('Travel')).toBeTruthy();
  const city = screen.getByRole('textbox', { name: 'Town' });
  expect(city.closest('form.keanu-card.keanu-agent-mcp')?.getAttribute('aria-labelledby')).toBeTruthy();
  expect(screen.getByText('Destination').id).toBe(city.getAttribute('aria-describedby'));
  fireEvent.change(city, { target: { value: 'R' } });
  fireEvent.click(screen.getByRole('button', { name: 'Accept' }));
  expect(city.getAttribute('aria-invalid')).toBe('true');
  expect(document.activeElement).toBe(city);
  expect(screen.getAllByText('Check this value.')).toHaveLength(2);
  expect(city.getAttribute('aria-describedby')?.split(' ')).toContain(screen.getByText('Destination').id);
  fireEvent.change(city, { target: { value: 'Roma' } });
  expect(city.hasAttribute('aria-invalid')).toBe(false);
  fireEvent.change(screen.getByRole('combobox', { name: 'direct' }), { target: { value: 'false' } });
  fireEvent.change(screen.getByLabelText('days'), { target: { value: 'Fri' } });
  fireEvent.click(screen.getByRole('button', { name: 'Accept' }));
  await expect(response).resolves.toEqual({
    action: 'accept', content: { city: 'Roma', count: 1, direct: false, seat: 'w', days: ['Fri'] },
  });
  expect(screen.queryByText('Where next?')).toBeNull();
  expect(transport.calls).toEqual([]);
});

it('offers a visible URL, never opens automatically and keeps decline distinct from cancel', async () => {
  const host = makeHost();
  const url = 'https://example.test/continue';
  const first = host.elicit({ mode: 'url', message: 'Connect account', url, elicitationId: 'opaque-id' });
  const second = host.elicit(question);
  const page = render(<Chat host={host} />);
  const link = screen.getByRole('link', { name: name => name.startsWith(url) });
  expect(link.getAttribute('target')).toBe('_blank');
  expect(link.getAttribute('rel')).toContain('noreferrer');
  expect(link.getAttribute('href')).toBe(url);
  expect(page.container.textContent).not.toContain('opaque-id');
  fireEvent.click(screen.getByRole('button', { name: 'Decline' }));
  await expect(first).resolves.toEqual({ action: 'decline' });
  fireEvent.click(screen.getByRole('button', { name: 'Cancel' }));
  await expect(second).resolves.toEqual({ action: 'cancel' });
});

it('clears drafts even when a replacement host reuses the same request ID and scopes each host to its thread', async () => {
  const a = makeHost();
  const b = makeHost();
  const first = a.elicit(question);
  const second = b.elicit(question);
  const page = render(<Chat host={a} />);
  fireEvent.change(screen.getByRole('textbox', { name: 'Town' }), { target: { value: 'Private draft' } });
  page.rerender(<Chat host={b} />);
  await expect(first).resolves.toEqual({ action: 'cancel' });
  expect(screen.queryByDisplayValue('Private draft')).toBeNull();
  page.rerender(<Chat host={b} threadId="other" />);
  expect(screen.queryByText('Where next?')).toBeNull();
  await expect(second).resolves.toEqual({ action: 'cancel' });
});

it('reports a misconfigured proxy locally and keeps the conversation usable', () => {
  const host = createMcpHost({ threadId: 't1', serverName: 'Travel', proxyUrl: location.origin + '/proxy' });
  host.openApp({
    title: 'Search', resource: { uri: 'ui://travel/search', mimeType: 'text/html;profile=mcp-app', text: 'Private app' },
  });
  const page = render(<Chat host={host} />);
  expect(screen.getByRole('alert').textContent).toBe('The app could not be loaded.');
  expect(page.container.textContent).not.toContain('Private app');
  expect(page.container.querySelector('iframe')).toBeNull();
  fireEvent.click(screen.getByRole('button', { name: 'Close app' }));
  expect(screen.queryByRole('alert')).toBeNull();
  expect(screen.getByRole('textbox')).toBeTruthy();
});
