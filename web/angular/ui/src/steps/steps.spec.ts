import { Component, signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';

import { KeanuSteps } from './steps';

@Component({ imports: [KeanuSteps], template: `<div kSteps label="How it works" [items]="items" [(value)]="value"><p>Scene</p></div>` })
class Host {
  readonly value = signal<string | undefined>(undefined);
  readonly items = [{ id: 'gather', title: 'Gather', description: 'From everywhere' }, { id: 'queue', title: 'Queue' }, { id: 'follow', title: 'Follow' }];
}

describe('KeanuSteps', () => {
  it('chooses with a press or the arrows, moves the focus and names the panel', async () => {
    const fixture = TestBed.createComponent(Host);
    await fixture.whenStable();
    const root = fixture.nativeElement as HTMLElement;
    const tabs = [...root.querySelectorAll<HTMLElement>('[role=tab]')];
    const panel = root.querySelector('[role=tabpanel]')!;
    expect(tabs.map((tab) => tab.tabIndex)).toEqual([0, -1, -1]);
    expect(panel.textContent).toBe('Scene');
    tabs[1]!.click();
    await fixture.whenStable();
    expect(fixture.componentInstance.value()).toBe('queue');
    expect(root.querySelector('#' + panel.getAttribute('aria-labelledby')!)?.textContent).toBe('Queue');
    tabs[1]!.dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowUp', bubbles: true }));
    await fixture.whenStable();
    expect(document.activeElement).toBe(tabs[0]);
    expect(tabs[0]!.getAttribute('aria-selected')).toBe('true');
  });
});
