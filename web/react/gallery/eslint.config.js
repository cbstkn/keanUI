// The repository's lint rules, plus React's: the rules of hooks and of the React Compiler (eslint-plugin-react-hooks,
// recommended-latest), as in @keanui/ui-react, and no raw HTML.
import reactHooks from 'eslint-plugin-react-hooks';
import tseslint from 'typescript-eslint';

import repository from '../../../eslint.config.js';

export default tseslint.config(
  { ignores: ['screenshots/**'] },
  ...repository,
  {
    files: ['**/*.{ts,tsx}'],
    extends: [reactHooks.configs.flat['recommended-latest']],
    rules: {
      'no-restricted-syntax': [
        'error',
        { selector: "JSXAttribute[name.name='dangerouslySetInnerHTML']", message: 'No raw HTML: render text and elements.' },
        { selector: 'AssignmentExpression > MemberExpression.left[property.name=/^(innerHTML|outerHTML)$/]', message: 'No raw HTML: build nodes.' },
      ],
      // Every warning of the compiler's rules is an error: a component the compiler skips is a bug here.
      'react-hooks/exhaustive-deps': 'error',
      'react-hooks/incompatible-library': 'error',
      'react-hooks/unsupported-syntax': 'error',
    },
  },
);
