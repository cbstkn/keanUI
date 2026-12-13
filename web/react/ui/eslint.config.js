// The repository's lint rules, plus React's: the rules of hooks and of the React Compiler (eslint-plugin-react-hooks,
// recommended-latest), and no way to write raw HTML into the page.
import reactHooks from 'eslint-plugin-react-hooks';
import tseslint from 'typescript-eslint';

import repository from '../../../eslint.config.js';

/** Every way a string becomes markup: React's escape hatch and the DOM's own. */
const RAW_HTML = [
  { selector: "JSXAttribute[name.name='dangerouslySetInnerHTML']", message: 'No raw HTML: render text and elements.' },
  { selector: "Property[key.name='dangerouslySetInnerHTML']", message: 'No raw HTML: render text and elements.' },
  { selector: 'AssignmentExpression > MemberExpression.left[property.name=/^(innerHTML|outerHTML)$/]', message: 'No raw HTML: build nodes, or set textContent.' },
  { selector: "CallExpression[callee.property.name='insertAdjacentHTML']", message: 'No raw HTML: build nodes.' },
];

export default tseslint.config(
  { ignores: ['coverage/**'] },
  ...repository,
  {
    files: ['**/*.{ts,tsx}'],
    extends: [reactHooks.configs.flat['recommended-latest']],
    rules: {
      'no-restricted-syntax': ['error', ...RAW_HTML],
      // Every warning of the compiler's rules is an error: a component the compiler skips is a bug here.
      'react-hooks/exhaustive-deps': 'error',
      'react-hooks/incompatible-library': 'error',
      'react-hooks/unsupported-syntax': 'error',
    },
  },
  {
    // A test reads an element and asserts on it at once: a missing one fails right there.
    files: ['test/**'],
    rules: {
      '@typescript-eslint/no-non-null-assertion': 'off',
      '@typescript-eslint/no-empty-function': 'off',
    },
  },
);
