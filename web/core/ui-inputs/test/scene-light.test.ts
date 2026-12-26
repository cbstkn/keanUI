import assert from 'node:assert/strict';
import { test } from 'node:test';

import { createSceneLight, sceneTime } from '../src/index.ts';

test('the light settles within five seconds, on the frame a still scene shows', () => {
  assert.ok(sceneTime(0) < 0);
  assert.ok(sceneTime(1000) > sceneTime(0));
  assert.equal(sceneTime(4800), 0);
  assert.equal(sceneTime(60_000), 0);
});

test('without a graphics context the canvas stays unmarked, so the drawn background of the stylesheet shows', () => {
  const dataset: Record<string, string> = {};
  const canvas = { dataset, clientWidth: 300, clientHeight: 200, getContext: () => null, parentElement: null } as unknown as HTMLCanvasElement;
  const light = createSceneLight(canvas, { seed: 1, live: true });
  light.update({ seed: 2, live: false });
  light.destroy();
  assert.equal(dataset['drawn'], undefined);
});
