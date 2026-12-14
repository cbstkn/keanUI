import { TestBed } from '@angular/core/testing';
import { injectAutocomplete, injectDataTable, injectDragDrop, injectFilters, injectHotkeys, injectPreferences, injectTheme, injectUpload } from './controllers';

describe('native frontend controllers', () => {
  it('updates signals and releases document resources with the injector', () => {
    let calls = 0;
    const signals: AbortSignal[] = [];
    localStorage.setItem('test-layout', '2');
    const before = document.documentElement.dataset['keanuStyle'];
    const bindings = TestBed.runInInjectionContext(() => {
      injectHotkeys({'mod+s':()=>calls++});
      return {
        theme: injectTheme({style:'quiet'}),
        pref: injectPreferences('test-layout', 1, (n): n is number => typeof n==='number'),
        filters: injectFilters({active:false}),
        list: injectDragDrop([1,2]),
        table: injectDataTable({rows:[{name:'Lin'},{name:'Ada'}],columns:[{key:'name',header:'Name'}],key: row=>row.name}),
        cities: injectAutocomplete({debounceMs:0,load:(_,signal)=>{signals.push(signal);return new Promise<string[]>(()=>{});}}),
        files: injectUpload({send:(_,signal)=>{signals.push(signal);return new Promise<string>(()=>{});}}),
      };
    });
    const shortcut = () => document.dispatchEvent(new KeyboardEvent('keydown',{key:'s',ctrlKey:true}));
    shortcut();
    expect(calls).toBe(1);
    expect(bindings.pref.state()).toBe(2);
    bindings.pref.reset();
    expect(localStorage.getItem('test-layout')).toBeNull();
    bindings.filters.patch({active:true});
    expect(bindings.filters.state().active).toBe(true);
    bindings.table.setQuery('Ad');
    expect(bindings.table.state().filtered).toEqual([{name:'Ada'}]);
    bindings.list.move(0,1);
    expect(bindings.list.state().items).toEqual([2,1]);
    expect(document.documentElement.dataset['keanuStyle']).toBe('quiet');
    bindings.cities.search('Ro');
    void bindings.files.upload(new File(['x'],'x.txt'));
    expect(bindings.cities.state().status).toBe('loading');
    TestBed.resetTestingModule();
    expect(signals.map(signal=>signal.aborted)).toEqual([true,true]);
    shortcut();
    expect(calls).toBe(1);
    expect(document.documentElement.dataset['keanuStyle']).toBe(before);
  });
});
