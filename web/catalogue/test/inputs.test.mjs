import assert from 'node:assert/strict';
import { test } from 'node:test';
import { components } from '../components.mjs';
import { inventoryEntry } from '../site/inventory.mjs';
import { availability } from '../site/availability.mjs';
import { MANIFEST } from '../../core/ui-core/src/manifest.ts';

const inputs = ['select', 'combobox', 'multiselect', 'tag-input', 'number-input', 'otp-input', 'date-picker', 'date-range-picker', 'time-picker', 'slider', 'range-slider', 'toggle', 'toggle-group'];

test('each Inputs control leads to its own working example in both adapters', () => {
  for (const id of inputs) {
    const group = id.startsWith('toggle') ? 'Actions' : 'Inputs';
    const name = id === 'combobox' ? 'Combobox / autocomplete' : id === 'otp-input' ? 'OTP input' : id[0].toUpperCase() + id.slice(1).replaceAll('-', ' ');
    const entry = inventoryEntry(group, name);
    assert.equal(entry.component, id, name);
    assert.equal(availability(group, name, entry), 'shared', name);
    assert.ok(MANIFEST.some(row => row.name === id));
    const example = components.find(row => row.id === id);
    assert.ok(example?.angular.includes('<div k' + id.split('-').map(word => word[0].toUpperCase() + word.slice(1)).join('')), id);
    assert.ok(example.react.includes('onValueChange'), id);
  }
});


test('the client search is backed by all 41 records shown in the published design', async () => {
  const { inputs } = await import('../site/inputs.mjs');
  const clients = inputs.combobox.config.options;
  assert.equal(clients.length,41);
  assert.equal(new Set(clients.map(item=>item.value)).size,41);
  assert.equal(clients.filter(item=>item.label.toLowerCase().includes('har')).length,3);
  assert.ok(!clients.some(item=>item.label.includes('Hartwell')));
});
