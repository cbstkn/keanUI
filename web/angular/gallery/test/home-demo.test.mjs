import assert from 'node:assert/strict';
import { test } from 'node:test';

import { demoSource } from '../src/screens/home-ui/demo.ts';

test('the synthetic house starts with known rooms and an open kitchen window', async () => {
  const source = demoSource('ready', false);
  const house = await source.overview();
  assert.deepEqual(house.areas.map((area) => area.areaId), ['kitchen', 'living_room']);
  assert.equal(house.attention[0].entityId, 'binary_sensor.kitchen_window');
  assert.equal(house.peopleHome, null);
});

test('the gallery fake simulates light or blind actions without changing its house', async () => {
  const source = demoSource('ready', false);
  const before = globalThis.structuredClone(await source.overview());
  const readings = globalThis.structuredClone(await source.readings());
  assert.equal((await source.act({ domain: 'light', action: 'turn_on', target: { areaIds: ['kitchen'] } })).status, 'dry_run');
  assert.deepEqual(await source.overview(), before);
  assert.equal((await source.act({
    domain: 'cover', action: 'set_cover_position', target: { entityIds: ['cover.kitchen_blind'] },
    data: { position: 0 },
  })).status, 'dry_run');
  assert.deepEqual(await source.overview(), before);
  assert.deepEqual(await source.readings(), readings);
});
