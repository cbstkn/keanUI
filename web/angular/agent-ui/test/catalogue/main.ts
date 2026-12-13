// Not an application anyone runs: `ng extract-i18n catalogue` builds it to list every
// interface text of the package, and test/catalogue.test.ts holds that list to the
// catalogue of @keanui/agent-css. Everything the package exports stays in the build.
import * as agent from '../../src/public-api';

(globalThis as Record<string, unknown>)['keanuAgentCatalogue'] = agent;
