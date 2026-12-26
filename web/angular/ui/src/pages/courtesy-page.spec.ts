import { TestBed } from '@angular/core/testing';

import { KeanuCourtesyPage } from './courtesy-page';

it('presents HTTP and offline statuses with host-owned recovery actions', () => {
  const copy = { brand: 'Atlas', heading: 'Help' };
  const fixture = TestBed.createComponent(KeanuCourtesyPage);
  const root = fixture.nativeElement as HTMLElement;
  const events: string[] = [];
  fixture.componentRef.setInput('copy', { ...copy, offline: 'Disconnected', action: 'Retry', secondaryAction: 'Support' });
  fixture.componentInstance.action.subscribe(() => events.push('retry'));
  fixture.componentInstance.secondaryAction.subscribe(() => events.push('support'));
  for (const status of [403, 404, 500, 503, 'offline']) {
    fixture.componentRef.setInput('status', status);
    fixture.detectChanges();
    expect(root.querySelector('.keanu-page-header h1')?.textContent).toBe(copy.heading);
    expect(root.querySelector('.keanu-card .keanu-status-chip')?.textContent).toContain(status === 'offline' ? 'Disconnected' : String(status));
  }
  for (const button of root.querySelectorAll('button')) button.click();
  expect(events).toEqual(['retry', 'support']);
});
