// `keanu-design build <brand.json> --out <folder>`: a project's brand file becomes its CSS, Sass and JSON,
// and a brand that fails the contrast guard writes nothing.
import assert from 'node:assert/strict';
import { existsSync, mkdtempSync, readFileSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { test } from 'node:test';

import { run } from '../src/cli.ts';

function workspace(brand: unknown): { folder: string; file: string } {
  const folder = mkdtempSync(join(tmpdir(), 'keanu-design-cli-'));
  const file = join(folder, 'brand.json');
  writeFileSync(file, typeof brand === 'string' ? brand : JSON.stringify(brand));
  return { folder, file };
}

function capture(): { lines: string[]; io: { out: (line: string) => void; err: (line: string) => void } } {
  const lines: string[] = [];
  return { lines, io: { out: (line) => lines.push(line), err: (line) => lines.push(line) } };
}

test('a brand file becomes tokens.css, _tokens.scss, tokens.json and tokens.native.json', async () => {
  const { folder, file } = workspace({ id: 'sample', name: 'Sample', colours: { light: { accent: '#1d5b3f' } }, density: 'compact' });
  const out = join(folder, 'out');
  const { lines, io } = capture();
  assert.equal(await run(['build', file, '--out', out], io), 0);
  const css = readFileSync(join(out, 'tokens.css'), 'utf8');
  assert.match(css, /--keanu-color-accent: light-dark\(#1d5b3f, /);
  assert.match(readFileSync(join(out, '_tokens.scss'), 'utf8'), /@mixin tokens\(\$selector: ':root'\)/);
  const json = JSON.parse(readFileSync(join(out, 'tokens.json'), 'utf8'));
  assert.equal(json.light['color-accent'], '#1d5b3f');
  assert.equal(json.dark['row-height'], '44px');
  assert.equal(JSON.parse(readFileSync(join(out, 'tokens.native.json'), 'utf8')).brand, 'sample');
  assert.deepEqual(lines, [`sample: 4 files written to ${out}`]);
});

test('a brand that fails the contrast guard writes nothing and says why', async () => {
  const { folder, file } = workspace({ id: 'pale', name: 'Pale', colours: { dark: { text: '#555555' } } });
  const out = join(folder, 'out');
  const { lines, io } = capture();
  assert.equal(await run(['build', file, '--out', out], io), 1);
  assert.ok(!existsSync(out));
  assert.ok(lines.some((line) => /^dark: text on surface is \d\.\d\d:1, needs 4\.5:1$/.test(line)), lines.join('\n'));
});

test('a brand file with mistakes, or a wrong command, is a usage error', async () => {
  const { folder, file } = workspace({ id: 'Bad', name: 'Bad' });
  const { lines, io } = capture();
  assert.equal(await run(['build', file, '--out', join(folder, 'out')], io), 2);
  assert.ok(lines.some((line) => line.includes('id must be lower-case')));
  assert.equal(await run(['build', join(folder, 'missing.json'), '--out', folder], io), 2);
  assert.equal(await run(['build', workspace('{ not json').file, '--out', folder], io), 2);
  assert.equal(await run(['draw'], io), 2);
});
