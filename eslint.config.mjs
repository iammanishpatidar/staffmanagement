// eslint.config.mjs (root)
import js from '@eslint/js';
import { FlatCompat } from '@eslint/eslintrc';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));

const compat = new FlatCompat({
  baseDirectory: __dirname,
  resolvePluginsRelativeTo: __dirname,
  recommendedConfig: js.configs.recommended,
  allConfig: js.configs.all,
});

// Resolve config files directly from packages directory
const eslintConfigPath = path.resolve(__dirname, 'packages/eslint-config');

export default [
  // Ignores
  {
    ignores: [
      '**/node_modules/**',
      '**/.turbo/**',
      '**/.cache/**',
      '**/coverage/**',
      '**/.vitest/**',
      '**/.nyc_output/**',
      '**/dist/**',
      '**/build/**',
      '**/.next/**',
      '**/out/**',
    ],
  },

  // Base repo-wide config - use direct path
  ...compat.extends(path.resolve(eslintConfigPath, 'index.js')),

  // Scoped configs + targeted fixes
  ...compat.config({
    overrides: [
      // Next.js app (App Router)
      {
        files: ['apps/web/**/*.{js,jsx,ts,tsx}'],
        extends: [path.resolve(eslintConfigPath, 'next.js')],
        // Make the Next plugin look in the right place and
        // turn off the pages-only rule.
        settings: {
          next: {
            rootDir: ['apps/web'],
          },
        },
        rules: {
          '@next/next/no-html-link-for-pages': 'off',
        },
      },

      // Silence triple-slash in the file Next generates
      {
        files: ['apps/web/next-env.d.ts'],
        rules: {
          '@typescript-eslint/triple-slash-reference': 'off',
        },
      },

      // NestJS app
      {
        files: ['apps/backend/**/*.ts'],
        extends: [path.resolve(eslintConfigPath, 'nest.js')],
      },

      // Jest globals for Nest tests (if used)
      {
        files: ['apps/backend/**/*.{spec,test}.ts'],
        env: { jest: true },
      },

      // Node.js scripts
      {
        files: ['apps/backend/scripts/**/*.js'],
        env: { node: true },
      },

      // Your shareable eslint-config package (CommonJS)
      {
        files: ['packages/eslint-config/**/*.js'],
        env: { node: true },              // add Node globals (module, require, __dirname)
        rules: { 'no-undef': 'off' },     // and be extra-safe
      },
    ],
  }),
];
