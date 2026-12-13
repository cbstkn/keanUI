// One lint configuration for every TypeScript package: a package adds rules in
// its own folder only when its framework needs them.
import js from '@eslint/js';
import tseslint from 'typescript-eslint';

export default tseslint.config(
  { ignores: ['**/dist/**', '**/dist-test/**', '**/node_modules/**', '**/target/**', '**/.venv/**'] },
  js.configs.recommended,
  ...tseslint.configs.strict,
  ...tseslint.configs.stylistic,
  {
    // Plain Node scripts, and browser tests whose callbacks run inside the page:
    // the names both worlds provide, since no type checker vouches for them here.
    files: ['**/*.mjs'],
    languageOptions: {
      globals: Object.fromEntries(
        ['process', 'console', 'URL', 'fetch', 'navigator', 'caches', 'document', 'window', 'Notification'].map((name) => [name, 'readonly']),
      ),
    },
  },
);
