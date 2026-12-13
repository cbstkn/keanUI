/**
 * Writes src/i18n/messages.en.json: the gallery's own English texts, as the Angular gallery's extraction gives them
 * (`ng extract-i18n`), so that both galleries say the same words under the same ids. The texts of the components are
 * not here: they come from the catalogues of @keanui/ui-core. The Italian texts are read from the Angular gallery's
 * catalogue as they are. Run it after a text of the Angular gallery changes (it needs @keanui/ui built).
 *
 *   node scripts/texts.mjs
 */
import { execFileSync } from 'node:child_process';
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';

const angular = fileURLToPath(new URL('../../../angular/gallery/', import.meta.url));
const target = fileURLToPath(new URL('../src/i18n/messages.en.json', import.meta.url));
const folder = mkdtempSync(join(tmpdir(), 'gallery-texts-'));
try {
  execFileSync('pnpm', ['exec', 'ng', 'extract-i18n', '--output-path', folder], { cwd: angular, stdio: 'inherit' });
  const { translations } = JSON.parse(readFileSync(join(folder, 'messages.json'), 'utf8'));
  const own = Object.keys(translations)
    .filter((id) => id.startsWith('gallery.'))
    .sort();
  const texts = { locale: 'en', translations: Object.fromEntries(own.map((id) => [id, translations[id]])) };
  writeFileSync(target, JSON.stringify(texts, null, 2) + '\n');
  console.log(`${own.length} texts written to ${target}`);
} finally {
  rmSync(folder, { recursive: true, force: true });
}
