// The React gallery shows every screen and every state of the playground that the guards name, with no guard test
// skipped: the filters it had while @keanui/ui-react was built are gone.
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';

import { PLAYGROUND as ALL_PLAYGROUND, SCREENS as ALL_SCREENS } from '@keanui/ui-guards';
import ts from 'typescript';

import * as config from './gallery.config.mjs';

test('every screen and every state of the playground is in the gallery', () => {
  assert.deepEqual(
    config.SCREENS.map((screen) => screen.name),
    ALL_SCREENS.map((screen) => screen.name),
  );
  assert.deepEqual(
    config.PLAYGROUND.map((state) => state.name),
    ALL_PLAYGROUND.map((state) => state.name),
  );
  for (const screen of config.SCREENS) assert.equal(screen.states, ALL_SCREENS.find((item) => item.name === screen.name).states, screen.name);
});

test('no guard test and no guard file is left out', () => {
  assert.equal('PENDING' in config, false);
  assert.equal('PENDING_FILES' in config, false);
});

test('every guard screen with its own address has a route in the app', () => {
  const app = readFileSync(new URL('../src/app.tsx', import.meta.url), 'utf8');
  const source = ts.createSourceFile('app.tsx', app, ts.ScriptTarget.Latest);
  const routes = source.statements.filter(ts.isVariableStatement)
    .flatMap((statement) => [...statement.declarationList.declarations])
    .find((declaration) => ts.isIdentifier(declaration.name) && declaration.name.text === 'SHOWN')
    ?.initializer;
  assert.ok(routes && ts.isObjectLiteralExpression(routes), 'the app must declare its route table');
  const actual = routes.properties.filter(ts.isPropertyAssignment).map(({ name }) => {
    assert.ok(ts.isIdentifier(name) || ts.isStringLiteral(name), 'a route must have a literal slug');
    return name.text;
  });
  // The overview is served by the default route.
  const expected = ALL_SCREENS.map(({ slug }) => slug).filter(Boolean);
  assert.deepEqual(actual.sort(), expected.sort());
});

test('the playground has a code sample in JSX for every component', () => {
  const components = [...new Set(ALL_PLAYGROUND.map((state) => state.query.component))];
  assert.deepEqual(Object.keys(config.REACT_CODE).sort(), components.sort());
});
