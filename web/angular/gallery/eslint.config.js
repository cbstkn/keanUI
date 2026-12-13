// The repository's lint rules, plus Angular's: the selector prefix, and the
// accessibility rules on inline templates (angular-eslint).
import angular from 'angular-eslint';
import tseslint from 'typescript-eslint';

import repository from '../../../eslint.config.js';

export default tseslint.config(
  { ignores: ['.angular/**', 'screenshots/**'] },
  ...repository,
  {
    files: ['src/**/*.ts'],
    extends: [...angular.configs.tsRecommended],
    processor: angular.processInlineTemplates,
    rules: {
      '@angular-eslint/component-selector': ['error', { type: 'element', prefix: 'gallery', style: 'kebab-case' }],
      '@angular-eslint/directive-selector': ['error', { type: 'attribute', prefix: 'gallery', style: 'camelCase' }],
    },
  },
  {
    // The guards run in Node and hand functions to the page, which run in the browser.
    files: ['test/**/*.mjs'],
    languageOptions: {
      globals: Object.fromEntries(
        ['URLSearchParams', 'requestAnimationFrame', 'getComputedStyle', 'innerHeight', 'HTMLElement', 'NodeFilter'].map((name) => [name, 'readonly']),
      ),
    },
  },
  {
    files: ['**/*.html'],
    extends: [...angular.configs.templateRecommended, ...angular.configs.templateAccessibility],
  },
);
