/* eslint-disable @typescript-eslint/no-var-requires */
module.exports = {
  root: true,
  env: {
    node: true,
    es2022: true,
    jest: true,
  },
  parser: '@typescript-eslint/parser',
  parserOptions: {
    ecmaVersion: 2022,
    sourceType: 'module',
    project: [
      './tsconfig.build.json',
      './packages/core/tsconfig.json',
      './packages/cli/tsconfig.json',
      './tsconfig.jest.json',
    ],
    tsconfigRootDir: __dirname,
  },
  plugins: ['@typescript-eslint', 'import'],
  extends: [
    'airbnb-base',
    'airbnb-typescript/base',
    'plugin:@typescript-eslint/recommended',
    'plugin:@typescript-eslint/recommended-requiring-type-checking',
    'prettier',
  ],
  rules: {
    // Airbnb’s default forbids for..of and sequential await; discovery/installers use both on purpose.
    'no-restricted-syntax': [
      'error',
      {
        selector: 'ForInStatement',
        message:
          'for..in loops iterate over the entire prototype chain, which is virtually never what you want.',
      },
      {
        selector: 'LabeledStatement',
        message: 'Labels are a form of GOTO; using them makes code confusing and hard to maintain.',
      },
      {
        selector: 'WithStatement',
        message: '`with` is disallowed. In strict mode, `with` is banned.',
      },
    ],
    'no-await-in-loop': 'off',
    'no-continue': 'off',
    'no-promise-executor-return': 'off',
    'no-cond-assign': ['error', 'except-parens'],
    'max-classes-per-file': 'off',
    '@typescript-eslint/require-await': 'off',
    'import/extensions': ['error', 'ignorePackages', { ts: 'never', js: 'never' }],
    'import/no-extraneous-dependencies': [
      'error',
      {
        devDependencies: [
          '**/*.test.ts',
          'packages/core/src/**/__tests__/**',
          '**/jest.config.ts',
          '**/e2e/**',
          '**/playwright.config.ts',
        ],
      },
    ],
    'import/prefer-default-export': 'off',
    'class-methods-use-this': 'off',
    'no-console': ['warn', { allow: ['warn', 'error'] }],
    '@typescript-eslint/explicit-function-return-type': ['warn', { allowExpressions: true }],
    '@typescript-eslint/no-unused-vars': [
      'error',
      { argsIgnorePattern: '^_', varsIgnorePattern: '^_' },
    ],
    '@typescript-eslint/no-floating-promises': 'error',
    '@typescript-eslint/no-misused-promises': [
      'error',
      { checksVoidReturn: { attributes: false } },
    ],
    '@typescript-eslint/consistent-type-imports': ['error', { prefer: 'type-imports' }],
  },
  ignorePatterns: ['dist', 'coverage', 'site', 'node_modules', '*.cjs', 'e2e/**/*.ts'],
  overrides: [
    {
      files: [
        'packages/core/**/*.test.ts',
        'packages/core/src/**/__tests__/**/*.ts',
        'packages/core/src/test/**/*.ts',
      ],
      parserOptions: {
        project: ['./packages/core/tsconfig.lint.json'],
        tsconfigRootDir: __dirname,
      },
      rules: {
        '@typescript-eslint/require-await': 'off',
        'no-promise-executor-return': 'off',
        '@typescript-eslint/explicit-function-return-type': 'off',
        'global-require': 'off',
        '@typescript-eslint/no-var-requires': 'off',
        '@typescript-eslint/no-unsafe-return': 'off',
      },
    },
  ],
};
