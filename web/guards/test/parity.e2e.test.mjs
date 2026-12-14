/**
 * The parity guard, end to end: the Angular gallery beside the React one, across the screens and states in both gallery definitions.
 * It needs both galleries built, so the `parity` script runs it (scripts/parity.mjs, `./check parity`), which builds
 * what is missing or stale first and sets KEANU_PARITY; the package's own `test` script finds this file too and
 * registers nothing from it.
 */
import { fileURLToPath } from 'node:url';

if (process.env.KEANU_PARITY) {
  const { MANIFEST, partClass } = await import('@keanui/ui-core/manifest');
  const { parity } = await import('../src/parity/run.mjs');
  // Read-only: each gallery's own definition, as its guards use it.
  const { default: angular, hostAliases } = await import('../../angular/gallery/test/gallery.config.mjs');
  const { default: react } = await import('../../react/gallery/test/gallery.config.mjs');
  const here = (path) => fileURLToPath(new URL(path, import.meta.url));

  parity({
    angular,
    react,
    hosts: hostAliases,
    parts: MANIFEST.flatMap((entry) => entry.parts.map((part) => partClass(entry, part))),
    differences: here('../parity/differences.json'),
    report: process.env.PARITY_REPORT ?? here('../screenshots/parity'),
  });
}
