#!/usr/bin/env node
/**
 * `keanu-design build <brand.json> --out <folder>`: turns a project's brand file
 * into the files its application loads.
 *
 *   tokens.css           the custom properties `--keanu-*` for the page
 *   _tokens.scss         the same as a Sass mixin, `tokens($selector)`
 *   tokens.json          every token per theme (the TypeScript and JSON form)
 *   tokens.native.json   the export for native platforms (prepared, unused)
 *
 * A brand that fails the contrast guard writes nothing.
 * Exit codes: 0 written, 1 contrast failures, 2 a wrong command or brand file.
 */
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

import { BrandError, defineBrand, type BrandInput } from './brand.ts';
import { contrastFailures } from './contrast.ts';
import { brandCss, brandScss } from './css.ts';
import { nativeTokens } from './native.ts';
import { resolveTheme } from './theme.ts';

export interface Output {
  out(line: string): void;
  err(line: string): void;
}

const USAGE = 'Usage: keanu-design build <brand.json> --out <folder>';

export async function run(argv: readonly string[], io: Output = { out: console.log, err: console.error }): Promise<number> {
  const [command, file, flag, out, ...rest] = argv;
  if (command !== 'build' || file === undefined || flag !== '--out' || out === undefined || rest.length > 0) {
    io.err(USAGE);
    return 2;
  }
  let input: BrandInput;
  try {
    input = JSON.parse(readFileSync(file, 'utf8')) as BrandInput;
  } catch (error) {
    io.err(`${file}: ${error instanceof Error ? error.message : String(error)}`);
    return 2;
  }
  let brand;
  try {
    brand = defineBrand(input);
  } catch (error) {
    if (!(error instanceof BrandError)) throw error;
    for (const problem of error.problems) io.err(`${file}: ${problem}`);
    return 2;
  }
  const failures = contrastFailures(brand);
  if (failures.length > 0) {
    io.err(`${brand.id}: ${failures.length} pair(s) of colours fail WCAG AA; nothing was written.`);
    for (const failure of failures) io.err(failure.message);
    return 1;
  }
  const files: Record<string, string> = {
    'tokens.css': brandCss(brand),
    '_tokens.scss': brandScss(brand),
    'tokens.json': `${JSON.stringify({ light: resolveTheme(brand, 'light'), dark: resolveTheme(brand, 'dark') }, null, 2)}\n`,
    'tokens.native.json': `${JSON.stringify(nativeTokens(brand), null, 2)}\n`,
  };
  mkdirSync(out, { recursive: true });
  for (const [name, content] of Object.entries(files)) writeFileSync(join(out, name), content);
  io.out(`${brand.id}: ${Object.keys(files).length} files written to ${out}`);
  return 0;
}

if (process.argv[1] !== undefined && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  process.exitCode = await run(process.argv.slice(2));
}
