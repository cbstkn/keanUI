import { act, fireEvent, render, renderHook, screen } from '@testing-library/react';
import { StrictMode } from 'react';
import { expect, test, vi } from 'vitest';
import { useAutocomplete, useDataTable, useDragDrop, useFilters, useHotkeys, usePreferences, useTheme, useUpload } from '../src/bindings/controllers.ts';
import { UiProvider, Table } from '../src/index.ts';

test('strict mode handles storage, host appearance, keyboard, filters and pointer reordering', () => {
  localStorage.setItem('test-layout', '2');
  const save = vi.fn();
  const {result, unmount} = renderHook(() => {
    useHotkeys({'mod+s': save});
    return {
      theme: useTheme({style: 'ink'}),
      size: usePreferences('test-layout', 1, (v): v is number => typeof v === 'number'),
      filters: useFilters({active:false}),
      list: useDragDrop(['a','b']),
    };
  }, {wrapper: StrictMode});
  expect(result.current.size.state).toBe(2);
  expect(document.documentElement.dataset.keanuStyle).toBe('ink');
  const input = document.createElement('input');
  document.body.append(input);
  fireEvent.keyDown(input,{key:'s',ctrlKey:true});
  input.remove();
  fireEvent.keyDown(document,{key:'s',metaKey:true});
  expect(save).toHaveBeenCalledTimes(1);
  act(() => {
    result.current.filters.patch({active:true});
    result.current.size.set(3);
    result.current.list.start(0);
    result.current.list.drop(1);
    result.current.theme.patch({style:'quiet'});
  });
  expect(result.current.list.state.items).toEqual(['b','a']);
  expect(result.current.filters.state.active).toBe(true);
  expect(localStorage.getItem('test-layout')).toBe('3');
  expect(document.documentElement.dataset.keanuStyle).toBe('quiet');
  unmount();
  expect(document.documentElement.dataset.keanuStyle).toBeUndefined();
  fireEvent.keyDown(document,{key:'s',ctrlKey:true});
  expect(save).toHaveBeenCalledTimes(1);
  localStorage.removeItem('test-layout');
});

test('native table is wired in one spread and responds to query and row replacement', () => {
  function Example() {
    const table = useDataTable({rows:[{name:'Ada'},{name:'Lin'}],key:row=>row.name,columns:[{key:'name',header:'Name',sortable:true}]});
    return <><button onClick={()=>table.setQuery('lin')}>Find</button>
    <button onClick={()=>table.setRows([{name:'Linda'}])}>Replace</button>
    <Table label="Names" {...table.props}/><output>{table.state.sort?.direction}</output></>;
  }
  render(<UiProvider><Example/></UiProvider>);
  fireEvent.click(screen.getAllByRole('button',{name:/Name/})[0]!);
  expect(screen.getByText('ascending')).toBeDefined();
  fireEvent.click(screen.getByText('Find'));
  expect(screen.queryAllByText('Ada')).toHaveLength(0);
  fireEvent.click(screen.getByText('Replace'));
  expect(screen.getAllByText('Linda').length).toBeGreaterThan(0);
});

test('callbacks see fresh props, requests are cancelled when the owner leaves', async () => {
  const signals: AbortSignal[] = [];
  const {result,rerender,unmount} = renderHook((prefix:string) => ({
    city: useAutocomplete({debounceMs:0,load: async (q,signal) => {signals.push(signal); return q==='wait' ? new Promise<string[]>(()=>{}) : [prefix+q];}}),
    upload: useUpload({send: (_,signal)=>{signals.push(signal);return new Promise<string>(()=>{});}}),
  }), {initialProps:'a',wrapper: StrictMode});
  rerender('b');
  await act(async () => {result.current.city.search('city');});
  expect(result.current.city.state.items).toEqual(['bcity']);
  act(() => {
    result.current.city.search('wait');
    void result.current.upload.upload(new File(['x'],'x.txt'));
  });
  expect(result.current.upload.state.status).toBe('uploading');
  unmount();
  expect(signals.map(signal=>signal.aborted)).toEqual([false,true,true]);
});

test('changing the storage key isolates the new preference without reusing the previous choice', () => {
  const {result,rerender} = renderHook((key:string) => usePreferences(key, 'grid', (v): v is string => typeof v === 'string'), {initialProps:'view:a'});
  act(()=>result.current.set('list'));
  rerender('view:b');
  expect(result.current.state).toBe('grid');
  expect(localStorage.getItem('view:a')).toBe(JSON.stringify('list'));
  localStorage.removeItem('view:a');
});

test('rejects invalid files and uses current callbacks without recreating the upload store', async () => {
  const {result,rerender} = renderHook((allowed:boolean) => useUpload({
    validate: () => allowed ? null : 'invalid', send: async file => file.name,
  }), {initialProps:false});
  await act(async () => result.current.upload(new File(['x'],'x.txt')));
  expect(result.current.state.error).toBe('invalid');
  rerender(true);
  await act(async () => result.current.retry());
  expect(result.current.state.result).toBe('x.txt');
});
