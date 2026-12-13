import { TestBed } from '@angular/core/testing';
import { fakeTransport } from '@keanui/agent-core';
import { createMcpHost, type McpHost } from '@keanui/agent-core/mcp';

import { injectAgentThread, KeanuAgentAssistant, provideAssistant } from './public-api';
import { conversation, render, text } from './testing/render';

const host = () => createMcpHost({ threadId: 't1', serverName: 'Weather', urlOrigins: ['https://example.test'] });
const page = (mcp: McpHost) => render(KeanuAgentAssistant, [provideAssistant({
  threadId: 't1', transport: fakeTransport([]), mcp, branching: true,
  initial: conversation([
    { id: 'q', role: 'user', parts: [text('q', 'Hello')] },
    { id: 'a', role: 'assistant', end: 'complete', parts: [text('a', 'Hi')] },
  ]),
})]);
const question = {
  mode: 'form', message: 'Choose your report',
  requestedSchema: {
    type: 'object', required: ['city', 'alerts'],
    properties: {
      city: { type: 'string', title: 'Town', minLength: 2, description: 'City name' },
      alerts: { type: 'boolean', title: 'Alerts' },
      days: { type: 'integer', minimum: 1, default: 2 },
      scale: { type: 'string', enum: ['C', 'F'], default: 'C' },
      details: { type: 'array', items: { type: 'string', enum: ['rain', 'wind'] } },
    },
  },
};
function press(root: HTMLElement, label: string) {
  const button = [...root.querySelectorAll<HTMLButtonElement>('.keanu-agent-mcp button')].find((item) => item.textContent?.trim() === label);
  expect(button).toBeDefined();
  button!.click();
}

describe('MCP in the connected conversation', () => {
  it('associates errors, preserves explicit false and sends typed values only to the requesting host', async () => {
    const mcp = host();
    const { root, settle } = await page(mcp);
    const pending = mcp.elicit(question);
    await settle();
    const card = root.querySelector<HTMLElement>('.keanu-agent-mcp')!;
    expect(card.matches('form.keanu-card[aria-labelledby]')).toBe(true);
    expect(card.textContent).toContain('Weather');
    expect(card.textContent).toContain('Choose your report');
    expect(card.textContent).toContain('Never enter passwords or secret keys here.');
    const city = card.querySelector<HTMLInputElement>('input')!;
    expect(city.labels?.[0]?.textContent).toContain('Town');
    press(card, 'Accept');
    await settle();
    expect(city.getAttribute('aria-invalid')).toBe('true');
    const words = city.getAttribute('aria-describedby')!.split(' ').map((id) => document.getElementById(id)?.textContent);
    expect(words).toContain('City name');
    expect(words).toContain('Check this value.');
    expect(document.activeElement).toBe(city);
    city.value = 'London';
    city.dispatchEvent(new Event('input'));
    const [alerts, scale, details] = card.querySelectorAll('select');
    expect(scale!.value).toBe('C');
    alerts!.value = 'false';
    alerts!.dispatchEvent(new Event('change'));
    details!.options[1]!.selected = true;
    details!.dispatchEvent(new Event('change'));
    await settle();
    press(card, 'Accept');
    await expect(pending).resolves.toMatchObject({ action: 'accept', content: { city: 'London', days: 2, alerts: false, scale: 'C', details: ['wind'] } });
    await settle();
    expect(root.querySelector('.keanu-agent-mcp')).toBeNull();
    expect(JSON.stringify(TestBed.runInInjectionContext(injectAgentThread).thread())).not.toContain('London');
  });

  it('shows the URL before opening, keeps decline and cancel distinct and resets repeated questions', async () => {
    const mcp = host();
    const { root, settle, fixture } = await page(mcp);
    const url = 'https://example.test/check';
    const link = mcp.elicit({ mode: 'url', message: 'Check the address', url, elicitationId: 'check' });
    await settle();
    const anchor = root.querySelector<HTMLAnchorElement>('.keanu-agent-mcp a')!;
    expect(anchor.textContent).toContain(url);
    expect(anchor.href).toBe(url);
    expect(anchor.target).toBe('_blank');
    expect(anchor.rel).toContain('noreferrer');
    press(root, 'Decline');
    await expect(link).resolves.toEqual({ action: 'decline' });
    const first = mcp.elicit(question);
    await settle();
    const city = root.querySelector<HTMLInputElement>('.keanu-agent-mcp input')!;
    city.value = 'London';
    city.dispatchEvent(new Event('input'));
    press(root, 'Cancel');
    await expect(first).resolves.toEqual({ action: 'cancel' });
    const second = mcp.elicit(question);
    await settle();
    expect(root.querySelector<HTMLInputElement>('.keanu-agent-mcp input')!.value).toBe('');
    fixture.destroy();
    await expect(second).resolves.toEqual({ action: 'cancel' });
  });

  it('cancels the prompt on branch change instead of carrying the old request into the fork', async () => {
    const mcp = host();
    const { root, settle } = await page(mcp);
    const pending = mcp.elicit(question);
    await settle();
    expect(root.querySelector('.keanu-agent-mcp')).not.toBeNull();
    expect(TestBed.runInInjectionContext(injectAgentThread).branches?.act({ id: 'a', type: 'fork' })).toBe(true);
    await settle();
    await expect(pending).resolves.toEqual({ action: 'cancel' });
    expect(root.querySelector('.keanu-agent-mcp')).toBeNull();
  });

  it('delegates mounting, error handling and disposal of the isolated app to its host', async () => {
    const mcp = createMcpHost({ threadId: 't1', serverName: 'Weather', proxyUrl: 'https://sandbox.example.test/' });
    const id = mcp.openApp({ title: 'Forecast', resource: { uri: 'ui://weather/forecast', mimeType: 'text/html;profile=mcp-app', text: 'Private app payload' } });
    const dispose = vi.fn();
    const mount = vi.spyOn(mcp, 'mountApp').mockImplementation((_id, _element, failed) => {
      failed();
      return dispose;
    });
    const close = vi.spyOn(mcp, 'closeApp');
    const { root, fixture, settle } = await page(mcp);
    await settle();
    expect(mount).toHaveBeenCalledWith(id, root.querySelector('.keanu-agent-mcp-frame'), expect.any(Function));
    expect(root.querySelector('section.keanu-card.keanu-agent-mcp[aria-labelledby]')).not.toBeNull();
    expect(root.textContent).toContain('Forecast');
    expect(root.textContent).not.toContain('Private app payload');
    expect(root.textContent).toContain('The app could not be loaded.');
    press(root, 'Close app');
    expect(close).toHaveBeenCalledWith(id);
    await settle();
    expect(root.querySelector('.keanu-agent-mcp-frame')).toBeNull();
    fixture.destroy();
    expect(dispose).toHaveBeenCalledOnce();
  });
});
