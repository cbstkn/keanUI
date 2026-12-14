import { Component } from '@angular/core';
import { TestBed } from '@angular/core/testing';

import { injectDataTable } from './controllers';
import { KeanuDataTable } from './data-table';

@Component({
  imports:[KeanuDataTable],
  template:'<div kDataTable label="Names" [controller]="table"></div>',
})
class TableHost {
  readonly table = injectDataTable({
    rows:[{name:'Lin'},{name:'Ada'}], key: row => row.name,
    columns:[{key:'name', header:'Name', sortable:true}],
  });
}

it('connects native user sort and query updates in one binding', async () => {
  const fixture = TestBed.createComponent(TableHost);
  await fixture.whenStable();
  const root = fixture.nativeElement as HTMLElement;
  expect(root.textContent).toContain('Lin');
  root.querySelector<HTMLButtonElement>('th button')!.click();
  await fixture.whenStable();
  expect(fixture.componentInstance.table.state().sort?.direction).toBe('ascending');
  fixture.componentInstance.table.setQuery('Ad');
  await fixture.whenStable();
  expect(root.textContent).not.toContain('Lin');
  expect(root.textContent).toContain('Ada');
});
