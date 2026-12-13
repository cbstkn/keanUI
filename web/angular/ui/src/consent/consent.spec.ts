import { TestBed } from '@angular/core/testing';

import { createConsent, KeanuConsent } from './consent';

const labels = {
  title: 'Privacy', description: 'Choose optional services.', necessary: 'Necessary services are always on.',
  analytics: 'Analytics', media: 'Media', reject: 'Reject all', accept: 'Accept all', save: 'Save choices', manage: 'Manage choices',
};
const settings = { version: '1', purposes: ['analytics', 'media'] } as const;
async function render() {
  const controller = createConsent(settings);
  const fixture = TestBed.createComponent(KeanuConsent);
  fixture.componentRef.setInput('controller', controller);
  fixture.componentRef.setInput('labels', labels);
  await fixture.whenStable();
  const root = fixture.nativeElement as HTMLElement;
  const button = (name: string) => [...root.querySelectorAll('button')].find(item => item.textContent?.trim() === name)!;
  const press = async (name: string) => { button(name).click(); await fixture.whenStable(); };
  return { controller, fixture, root, button, press };
}

describe('KeanuConsent', () => {
  it('only enables saved choices and keeps accepting and rejecting equally accessible', async () => {
    const { controller, root, button, press } = await render();
    expect(root.querySelector('section.keanu-card[aria-label="Privacy"]')).not.toBeNull();
    expect(button(labels.reject).className).toBe(button(labels.accept).className);
    const media = () => root.querySelectorAll<HTMLInputElement>('input:not(:disabled)')[1]!;
    expect(media().checked).toBe(false);
    media().click();
    expect(controller.get()).toBeNull();
    await press(labels.save);
    expect(controller.get()?.granted).toEqual(['media']);
    expect(document.activeElement).toBe(button(labels.manage));
    await press(labels.manage);
    expect(document.activeElement).toBe(root.querySelector('section'));
    expect(media().checked).toBe(true);
    await press(labels.reject);
    expect(controller.get()?.granted).toEqual([]);
    await press(labels.manage);
    await press(labels.accept);
    expect(controller.get()?.granted).toEqual(settings.purposes);
  });

  it('resets drafts between controllers and hides itself when no choice is needed', async () => {
    const { root, fixture, button } = await render();
    root.querySelector<HTMLInputElement>('input:not(:disabled)')!.click();
    const next = createConsent(settings);
    fixture.componentRef.setInput('controller', next);
    await fixture.whenStable();
    expect(root.querySelector<HTMLInputElement>('input:not(:disabled)')!.checked).toBe(false);
    next.rejectAll();
    await fixture.whenStable();
    expect(button(labels.manage)).toBeDefined();
    fixture.componentRef.setInput('controller', createConsent({ version: '1' }));
    await fixture.whenStable();
    expect(root.textContent?.trim()).toBe('');
  });
});
