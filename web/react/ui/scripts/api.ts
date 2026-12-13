/**
 * The last step of `pnpm build`: the public API of the package, read from the declarations tsc wrote
 * (`dist/index.d.ts` and `dist/testing/index.d.ts`), against the report committed in `api/public-api.txt`. A change to
 * what an application can name (an export, a prop, a type) fails the build until the report is written again on
 * purpose: `node scripts/api.ts --write`, in a commit that says why. As `web/angular/ui/scripts/api.ts`, each export is
 * written with its kind and its shape; an interface with the members it declares and what it extends, so the
 * attributes of HTML a component takes are named once, by their React type.
 */
import { readFileSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

import ts from 'typescript';

const ENTRIES = { '@keanui/ui-react': '../dist/index.d.ts', '@keanui/ui-react/testing': '../dist/testing/index.d.ts' } as const;
const reportPath = fileURLToPath(new URL('../api/public-api.txt', import.meta.url));

const FLAGS = ts.TypeFormatFlags.NoTruncation | ts.TypeFormatFlags.WriteArrayAsGenericType | ts.TypeFormatFlags.UseSingleQuotesForStringLiteralType;

/** The report of the built declarations. */
export function apiReport(): string {
  const files = Object.values(ENTRIES).map((entry) => fileURLToPath(new URL(entry, import.meta.url)));
  const program = ts.createProgram(files, { strict: true, noEmit: true, skipLibCheck: true, moduleResolution: ts.ModuleResolutionKind.NodeNext, module: ts.ModuleKind.NodeNext, jsx: ts.JsxEmit.ReactJSX });
  const checker = program.getTypeChecker();
  const text = (type: ts.Type): string => checker.typeToString(type, undefined, FLAGS);
  const expanded = (type: ts.Type): string => checker.typeToString(type, undefined, FLAGS | ts.TypeFormatFlags.InTypeAlias);

  /** A signature by the types of its parameters: the props of a component are `props`, however its code takes them apart. */
  function signatureText(signature: ts.Signature): string {
    const parameters = signature.parameters.map((parameter) => {
      const declaration = parameter.valueDeclaration;
      const named = declaration && ts.isParameter(declaration) && ts.isIdentifier(declaration.name) ? declaration.name.text : 'props';
      const optional = declaration && ts.isParameter(declaration) && (declaration.questionToken || declaration.initializer) ? '?' : '';
      return `${named}${optional}: ${declaration ? text(checker.getTypeOfSymbolAtLocation(parameter, declaration)) : 'unknown'}`;
    });
    const generics = signature.typeParameters?.length ? `<${signature.typeParameters.map((type) => text(type)).join(', ')}>` : '';
    return `${generics}(${parameters.join(', ')}): ${text(signature.getReturnType())}`;
  }

  function describe(name: string, exported: ts.Symbol): string[] {
    const symbol = exported.flags & ts.SymbolFlags.Alias ? checker.getAliasedSymbol(exported) : exported;
    const lines: string[] = [];
    if (symbol.flags & ts.SymbolFlags.Interface) {
      const declarations = (symbol.declarations ?? []).filter(ts.isInterfaceDeclaration);
      const heritage = declarations.flatMap((declaration) => declaration.heritageClauses?.flatMap((clause) => clause.types.map((type) => type.getText())) ?? []);
      const members = declarations.flatMap((declaration) =>
        declaration.members.map((member) => {
          const property = member.name ? checker.getSymbolAtLocation(member.name) : undefined;
          if (!property) return `  ${member.getText().replace(/\s+/g, ' ')}`;
          const optional = property.flags & ts.SymbolFlags.Optional ? '?' : '';
          return `  ${property.name}${optional}: ${text(checker.getTypeOfSymbolAtLocation(property, member))}`;
        }),
      );
      lines.push(`interface ${name}${heritage.length ? ` extends ${heritage.join(', ')}` : ''}`, ...members.sort());
    }
    if (symbol.flags & ts.SymbolFlags.TypeAlias) lines.push(`type ${name} = ${expanded(checker.getDeclaredTypeOfSymbol(symbol))}`);
    if (symbol.flags & ts.SymbolFlags.Function) {
      for (const declaration of (symbol.declarations ?? []).filter(ts.isFunctionDeclaration)) {
        const signature = checker.getSignatureFromDeclaration(declaration);
        if (signature) lines.push(`function ${name}${signatureText(signature)}`);
      }
    } else if (symbol.flags & ts.SymbolFlags.Variable) {
      const declaration = symbol.valueDeclaration ?? symbol.declarations?.[0];
      const type = declaration ? checker.getTypeOfSymbolAtLocation(symbol, declaration) : checker.getDeclaredTypeOfSymbol(symbol);
      lines.push(`const ${name}: ${text(type)}`);
    }
    return lines;
  }

  return Object.entries(ENTRIES)
    .map(([name, entry]) => {
      const source = program.getSourceFile(fileURLToPath(new URL(entry, import.meta.url)));
      if (!source) throw new Error(`No declarations at ${entry}: run tsc -p tsconfig.build.json first.`);
      const module = checker.getSymbolAtLocation(source);
      const exports = module ? checker.getExportsOfModule(module) : [];
      const body = exports
        .map((symbol) => describe(symbol.name, symbol).join('\n'))
        .sort((a, b) => a.localeCompare(b))
        .join('\n\n');
      return `# ${name}\n\n${body}\n`;
    })
    .join('\n');
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const report = apiReport();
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
      console.error(`The public API of @keanui/ui-react changed:\n${removed.map((line) => `- ${line}`).join('\n')}\n${added.map((line) => `+ ${line}`).join('\n')}`);
      console.error('If the change is meant, write the report again: node scripts/api.ts --write');
      process.exit(1);
    }
    console.log('The public API is the one in api/public-api.txt');
  }
}
