// Not an application anyone runs: `ng extract-i18n catalogue` builds it to list every
// interface text of the package, and test/catalogue.test.ts holds the shipped
// catalogues to that list. Everything the package exports stays in the build.
import * as ui from '../../src/public-api';

(globalThis as Record<string, unknown>)['keanuCatalogue'] = ui;
