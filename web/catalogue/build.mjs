import { createHash } from 'node:crypto';
import { execFileSync } from 'node:child_process';
import { cpSync, mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { join } from 'node:path';
import { buildGuide } from './guide.mjs';

const here = fileURLToPath(new URL('.', import.meta.url));
const root = join(here, '../..');
const output = join(here, 'dist');
const studies = join(root, 'docs/research/2026-12/ui-2026');
const adapters = ['angular', 'react'];
const locales = ['it', 'en'];

function run(cwd, command, ...args) {
  execFileSync(command, args, { cwd, stdio: 'inherit' });
}

if (!process.argv.includes('--assemble-only')) {
  // The integration snippets also compile against the two connected assistant packages.
  run(root, 'pnpm', '--filter', '{./web/angular/gallery}^...', '--filter', '{./web/react/gallery}^...',
    '--filter', '@keanui/agent-ui...', '--filter', '@keanui/agent-ui-react...', 'run', '--if-present', 'build');
  // Own output folders keep this independent of the gallery guards and running demo servers.
  run(join(root, 'web/angular/gallery'), 'node_modules/.bin/ng', 'build', 'gallery', '--output-path', 'dist/pages');
  run(join(root, 'web/react/gallery'), 'node', 'scripts/build.mjs', 'dist/pages');
}

run(root, 'node', 'web/elements/build.mjs');
rmSync(output, { recursive: true, force: true });
mkdirSync(output);
const copy = (from, to) => cpSync(from, join(output, to), { recursive: true, filter: path => !/\.(test\.mjs|d\.mts)$/.test(path) });
copy(join(here, 'site'), '.');
copy(join(root, 'web/elements/dist'), 'elements');
writeFileSync(join(output, 'components.mjs'), readFileSync(join(here, 'components.mjs'), 'utf8')
  .replace("'./site/inputs.mjs'", "'./inputs.mjs'"));
copy(join(here, 'desktop'), 'desktop');
copy(join(root, 'skills/keanu-ui/SKILL.md'), 'SKILL.md');
copy(join(root, 'skills/keanu-refactor/SKILL.md'), 'skills/keanu-refactor/SKILL.md');
copy(join(root, 'design/dist/icons/sprite.svg'), 'sprite.svg');
copy(join(root, 'LICENSE'), 'LICENSE.txt');
copy(join(root, 'web/angular/gallery/dist/pages/3rdpartylicenses.txt'), 'examples/angular/3rdpartylicenses.txt');
const notices = ['design', 'web/angular/ui', 'web/react/ui', 'web/core/agent-markdown'];
writeFileSync(join(output, 'NOTICE.md'), notices.map(folder =>
  readFileSync(join(root, folder, 'THIRD_PARTY_NOTICES.md'), 'utf8')).join('\n\n'));
copy(join(studies, 'mockups/fonts'), 'fonts');

// Keep this historical design inventory distinct from the versioned API.
const inventory = [];
let group;
for (const line of readFileSync(join(studies, 'inventory.md'), 'utf8').split('\n')) {
  if (line === '## Totals') break;
  if (line.startsWith('## ')) group = line.slice(3);
  if (line.startsWith('| ') && !line.startsWith('| Component |')) {
    inventory.push([group, line.split('|')[1].trim()]);
  }
}
const { STYLES, ICON_NAMES } = await import('../../design/dist/index.js');
const { MANIFEST } = await import('../core/ui-core/dist/src/manifest.js');
writeFileSync(join(output, 'guide.json'), JSON.stringify(buildGuide(MANIFEST), null, 2) + '\n');
const metadata = { inventory, styles: STYLES, icons: ICON_NAMES, manifest: MANIFEST };
writeFileSync(join(output, 'data.mjs'), 'export default ' + JSON.stringify(metadata) + ';\n');

// A preview iframe is a separate document. Restrict its own requests even when opened outside
// the catalogue. Angular's build emits an inline stylesheet loader, authorized by its exact hash.
function protectExample(html) {
  const hashes = [...html.matchAll(/<script>([^<]+)<\/script>/g)].map(([,source]) =>
    "'sha256-" + createHash('sha256').update(source).digest('base64') + "'");
  const policy = [
    "default-src 'self'", "script-src 'self' " + hashes.join(' '), "style-src 'self' 'unsafe-inline'",
    "img-src 'self' data:", "font-src 'self'", "connect-src 'self'", "object-src 'none'",
    "base-uri 'self'", "form-action 'none'", "frame-src 'self'",
  ].join('; ');
  return html.replace('<head>', '<head><meta name="referrer" content="no-referrer">' +
    '<meta http-equiv="Content-Security-Policy" content="' + policy + '">');
}

for (const adapter of adapters) {
  for (const locale of locales) {
    const destination = join('examples', adapter, locale);
    copy(join(root, 'web', adapter, 'gallery/dist/pages/browser', locale), destination);
    // Each localized entry lives in its own directory, including on project Pages and custom domains.
    const index = join(output, destination, 'index.html');
    const page = readFileSync(index, 'utf8')
      .replaceAll('href="/' + locale + '/', 'href="./')
      .replaceAll('src="/' + locale + '/', 'src="./')
      .replace('</head>', '<link rel="stylesheet" href="../../../fonts.css"></head>');
    writeFileSync(index, protectExample(page));
  }
}
console.log('Catalogue built in web/catalogue/dist');
