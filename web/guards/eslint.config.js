// The repository's lint rules. The guards run in Node and hand functions to the page, which run in the browser:
// the names both worlds provide, since no type checker vouches for them here.
import tseslint from 'typescript-eslint';

import repository from '../../eslint.config.js';

export default tseslint.config(...repository, {
  files: ['**/*.mjs'],
  languageOptions: {
    globals: Object.fromEntries(
      ['URLSearchParams', 'requestAnimationFrame', 'getComputedStyle', 'innerHeight', 'HTMLElement', 'NodeFilter'].map((name) => [name, 'readonly']),
    ),
  },
});
