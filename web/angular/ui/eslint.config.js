// The repository's lint rules, plus Angular's: the selector prefix, and the
// accessibility rules on component templates (angular-eslint).
import angular from 'angular-eslint';
import tseslint from 'typescript-eslint';

import repository from '../../../eslint.config.js';

export default tseslint.config(
  { ignores: ['.angular/**'] },
  ...repository,
  {
    files: ['src/**/*.ts'],
    extends: [...angular.configs.tsRecommended],
    processor: angular.processInlineTemplates,
    rules: {
      '@angular-eslint/component-selector': ['error', [
        { type: 'attribute', prefix: ['k', 'keanu'], style: 'camelCase' },
        { type: 'element', prefix: 'keanu', style: 'kebab-case' },
      ]],
      '@angular-eslint/directive-selector': ['error', { type: 'attribute', prefix: ['k', 'keanu'], style: 'camelCase' }],
      // A component or a directive is a class its decorator gives a meaning to, even with no members.
      '@typescript-eslint/no-extraneous-class': ['error', { allowWithDecorator: true }],
    },
  },
  {
    files: ['**/*.html'],
    extends: [...angular.configs.templateRecommended, ...angular.configs.templateAccessibility],
  },
  {
    // A spec reads an element and asserts on it at once: a missing one fails right there.
    files: ['src/**/*.spec.ts', 'src/testing/**', 'src/test-setup.ts', 'test/**'],
    rules: {
      '@typescript-eslint/no-non-null-assertion': 'off',
      '@typescript-eslint/no-empty-function': 'off',
    },
  },
);
