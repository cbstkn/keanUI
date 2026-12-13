/**
 * The third step of `pnpm build`: the public API of the package, read from the declarations ng-packagr wrote
 * (`dist/types/keanui-ui.d.ts`), against the report committed in `api/public-api.txt`. A change to what an application
 * can name (an export, a public or protected member, an input or an output of a component, a type) fails the build
 * until the report is written again on purpose: `node scripts/api.ts --write`, in a commit that says why.
 *
 * Each export is written with its kind and its shape: the members of a class or an interface with their types, the
 * expanded type of an alias, the type of a function or a constant. Private members and Angular's factory are left out;
 * a component's declaration (its selector, inputs and outputs) is kept.
 */
import { readFileSync, writeFileSync } from 'node:fs';

import ts from 'typescript';

const entry = new URL('../dist/types/keanui-ui.d.ts', import.meta.url).pathname;
const reportPath = new URL('../api/public-api.txt', import.meta.url).pathname;

const program = ts.createProgram([entry], { strict: true, noEmit: true, skipLibCheck: true, moduleResolution: ts.ModuleResolutionKind.Bundler, module: ts.ModuleKind.Preserve });
const checker = program.getTypeChecker();
const source = program.getSourceFile(entry);
if (!source) throw new Error(`No declarations at ${entry}: run ng build first.`);
const module = checker.getSymbolAtLocation(source);
if (!module) throw new Error(`${entry} has no exports.`);

const FLAGS = ts.TypeFormatFlags.NoTruncation | ts.TypeFormatFlags.WriteArrayAsGenericType | ts.TypeFormatFlags.UseSingleQuotesForStringLiteralType;
const text = (type: ts.Type): string => checker.typeToString(type, undefined, FLAGS);
const expanded = (type: ts.Type): string => checker.typeToString(type, undefined, FLAGS | ts.TypeFormatFlags.InTypeAlias);

/** The members an application can name: public and protected, without Angular's factory. */
function members(symbol: ts.Symbol, statics: boolean): string[] {
  const table = statics ? symbol.exports : symbol.members;
  const lines: string[] = [];
  table?.forEach((member, name) => {
    const key = String(name);
    if (key === 'ɵfac' || key === '__constructor' || key === 'prototype') return;
    const declaration = member.declarations?.[0];
    const modifiers = declaration && ts.canHaveModifiers(declaration) ? (ts.getModifiers(declaration) ?? []) : [];
    if (modifiers.some((modifier) => modifier.kind === ts.SyntaxKind.PrivateKeyword) || key.startsWith('#')) return;
    const access = modifiers.some((modifier) => modifier.kind === ts.SyntaxKind.ProtectedKeyword) ? 'protected ' : '';
    const optional = member.flags & ts.SymbolFlags.Optional ? '?' : '';
    // Angular's declarations (ɵcmp, ɵdir, ɵpipe, ɵprov) are aliases of `unknown` that carry the selector, the inputs
    // and the outputs in their type arguments: their text is the API.
    const node = declaration && ts.isPropertyDeclaration(declaration) ? declaration.type : undefined;
    const shown = key.startsWith('ɵ') && node ? node.getText().replace(/\s+/g, ' ') : text(declaration ? checker.getTypeOfSymbolAtLocation(member, declaration) : checker.getDeclaredTypeOfSymbol(member));
    lines.push(`  ${statics ? 'static ' : ''}${access}${key}${optional}: ${shown}`);
  });
  return lines.sort();
}

function describe(name: string, exported: ts.Symbol): string[] {
  const symbol = exported.flags & ts.SymbolFlags.Alias ? checker.getAliasedSymbol(exported) : exported;
  if (symbol.flags & ts.SymbolFlags.Class) return [`class ${name}`, ...members(symbol, true), ...members(symbol, false)];
  if (symbol.flags & ts.SymbolFlags.Interface) {
    const type = checker.getDeclaredTypeOfSymbol(symbol);
    const properties = checker.getPropertiesOfType(type).map((property) => {
      const optional = property.flags & ts.SymbolFlags.Optional ? '?' : '';
      return `  ${property.name}${optional}: ${text(checker.getTypeOfSymbol(property))}`;
    });
    const calls = type.getCallSignatures().map((signature) => `  call: ${checker.signatureToString(signature)}`);
    return [`interface ${name}`, ...properties.sort(), ...calls];
  }
  if (symbol.flags & ts.SymbolFlags.TypeAlias) return [`type ${name} = ${expanded(checker.getDeclaredTypeOfSymbol(symbol))}`];
  const declaration = symbol.valueDeclaration ?? symbol.declarations?.[0];
  const type = declaration ? checker.getTypeOfSymbolAtLocation(symbol, declaration) : checker.getDeclaredTypeOfSymbol(symbol);
  const kind = symbol.flags & ts.SymbolFlags.Function ? 'function' : 'const';
  return [`${kind} ${name}: ${text(type)}`];
}

const report =
  checker
    .getExportsOfModule(module)
    .map((symbol) => ({ name: symbol.name, lines: describe(symbol.name, symbol) }))
    .sort((a, b) => a.name.localeCompare(b.name))
    .map(({ lines }) => lines.join('\n'))
    .join('\n\n') + '\n';

if (process.argv.includes('--write')) {
  writeFileSync(reportPath, report);
  console.log(`The public API written to ${reportPath}`);
} else {
  const committed = readFileSync(reportPath, 'utf8');
  if (committed !== report) {
    const was = committed.split('\n');
    const is = report.split('\n');
    const removed = was.filter((line) => !is.includes(line));
    const added = is.filter((line) => !was.includes(line));
    console.error(`The public API of @keanui/ui changed:\n${removed.map((line) => `- ${line}`).join('\n')}\n${added.map((line) => `+ ${line}`).join('\n')}`);
    console.error('If the change is meant, write the report again: node scripts/api.ts --write');
    process.exit(1);
  }
  console.log('The public API is the one in api/public-api.txt');
}
