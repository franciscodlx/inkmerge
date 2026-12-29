// @ts-check
import eslint from '@eslint/js';
import prettier from 'eslint-config-prettier';
import reactHooks from 'eslint-plugin-react-hooks';
import tseslint from 'typescript-eslint';

/** Layers only point inwards: app → ui → infrastructure → application → domain. */
const forbid = (/** @type {string[]} */ layers, /** @type {string} */ message) => ({
  'no-restricted-imports': [
    'error',
    { patterns: [{ group: layers.map((layer) => `@/${layer}/*`), message }] },
  ],
});

export default tseslint.config(
  {
    ignores: [
      '.next/**',
      '.amplify/**',
      'node_modules/**',
      'next-env.d.ts',
      'src/infrastructure/database.types.ts',
      'playwright-report/**',
      'test-results/**',
    ],
  },
  eslint.configs.recommended,
  ...tseslint.configs.strictTypeChecked,
  {
    languageOptions: { parserOptions: { projectService: true, tsconfigRootDir: import.meta.dirname } },
    rules: {
      '@typescript-eslint/consistent-type-imports': ['error', { fixStyle: 'inline-type-imports' }],
      '@typescript-eslint/no-confusing-void-expression': ['error', { ignoreArrowShorthand: true }],
      '@typescript-eslint/restrict-template-expressions': ['error', { allowNumber: true }],
      '@typescript-eslint/switch-exhaustiveness-check': 'error',
      'no-console': 'error',
      eqeqeq: ['error', 'always'],
    },
  },
  {
    files: ['src/domain/**/*.ts'],
    rules: {
      'no-restricted-imports': [
        'error',
        { patterns: [{ regex: '^[^.]', message: 'The domain has no dependencies.' }] },
      ],
    },
  },
  {
    files: ['src/application/**/*.ts'],
    rules: forbid(['infrastructure', 'ui', 'app'], 'The application layer talks to ports.'),
  },
  {
    files: ['src/infrastructure/**/*.ts'],
    rules: forbid(['ui', 'app'], 'Infrastructure implements ports.'),
  },
  { files: ['src/{ui,app}/**/*.tsx'], ...reactHooks.configs.flat.recommended },
  {
    files: ['test/**/*.ts', 'e2e/**/*.ts'],
    rules: { '@typescript-eslint/no-non-null-assertion': 'off' },
  },
  { files: ['**/*.mjs'], ...tseslint.configs.disableTypeChecked },
  prettier,
);
