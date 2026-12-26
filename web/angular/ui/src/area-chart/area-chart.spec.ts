import { TestBed } from '@angular/core/testing';

import { KeanuAreaChart } from './area-chart';

describe('KeanuAreaChart', () => {
  it('says in words what the shape shows, or takes the words of the application', async () => {
    const fixture = TestBed.createComponent(KeanuAreaChart);
    fixture.componentRef.setInput('label', 'Received');
    fixture.componentRef.setInput('points', [{ label: '1 Dec', value: 40 }, { label: '24 Dec', value: 2916 }]);
    await fixture.whenStable();
    const root = fixture.nativeElement as HTMLElement;
    expect(root.getAttribute('role')).toBe('group');
    expect(root.querySelector('svg')?.getAttribute('aria-hidden')).toBe('true');
    expect(root.querySelector('.keanu-area-chart-summary')?.textContent).toBe('Lowest 40, highest 2,916, last 2,916');
    expect(root.querySelector('.keanu-area-chart-axis')?.textContent).toBe('1 Dec24 Dec');
    fixture.componentRef.setInput('summary', 'From €40 to €2,916');
    await fixture.whenStable();
    expect(root.querySelector('.keanu-area-chart-summary')?.textContent).toBe('From €40 to €2,916');
  });
});
