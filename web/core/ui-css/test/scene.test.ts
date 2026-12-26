import assert from 'node:assert/strict';
import { test } from 'node:test';
import { fileURLToPath } from 'node:url';

import { compileString } from 'sass';

const compile = (name: string): string => compileString(`@use 'scss/components/${name}'; @include ${name}.${name}();`, {
  loadPaths: [fileURLToPath(new URL('..', import.meta.url))],
}).css;

test('a scene takes the one colour a brand or an application sets', () => {
  assert.match(compile('scene'), /\.keanu-scene \{[^}]*background-color: var\(--keanu-scene-color\)/);
});

test('without the drawn light a scene is still a lit field, and forced colours keep its words readable', () => {
  const css = compile('scene');
  assert.match(css, /\.keanu-scene \{[^}]*background-image: radial-gradient/);
  assert.match(css, /forced-colors: active/);
});

test('controls take the light of the scene, never inside a card that lies on it', () => {
  const css = compile('scene');
  assert.match(css, /@scope \(\.keanu-scene\) to \(\.keanu-card, \.keanu-workspace-body\)/);
});

test('large words wrap at any width', () => {
  const css = compile('headline');
  assert.match(css, /text-wrap: balance/);
  assert.match(css, /overflow-wrap: break-word/);
});

test('a card can float over a scene', () => {
  assert.match(compile('card'), /\[data-surface=floating\] \{[^}]*box-shadow/);
});
