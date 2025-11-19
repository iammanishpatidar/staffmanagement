/**
 * @type {import('prettier').Config}
 */
module.exports = {
  // Core formatting
  semi: true,
  singleQuote: true,
  trailingComma: 'all',

  // Indentation & spacing
  tabWidth: 2,
  useTabs: false,
  printWidth: 80,

  // Brackets & parentheses
  bracketSpacing: true,
  bracketSameLine: false,
  arrowParens: 'always',

  // JSX specific (for Next.js React components)
  jsxSingleQuote: true,

  // Line endings
  endOfLine: 'lf',

  // Quote properties
  quoteProps: 'as-needed',

  // Embedded language formatting
  embeddedLanguageFormatting: 'auto',

  // HTML whitespace sensitivity
  htmlWhitespaceSensitivity: 'css',

  // Vue & Angular (future-proofing)
  vueIndentScriptAndStyle: false,

  // File-specific overrides
  overrides: [
    {
      files: ['*.json', '.prettierrc'],
      options: {
        printWidth: 120,
        tabWidth: 2,
      },
    },
    {
      files: ['*.md', '*.mdx'],
      options: {
        printWidth: 100,
        proseWrap: 'always',
        tabWidth: 2,
      },
    },
    {
      files: ['*.yaml', '*.yml'],
      options: {
        tabWidth: 2,
        singleQuote: false,
      },
    },
    {
      files: ['*.tsx', '*.jsx'],
      options: {
        printWidth: 90,
        jsxSingleQuote: true,
        bracketSameLine: false,
      },
    },
    {
      files: ['*.css', '*.scss', '*.less'],
      options: {
        singleQuote: false,
        printWidth: 100,
      },
    },
    {
      files: ['*.test.ts', '*.test.tsx', '*.spec.ts', '*.spec.tsx'],
      options: {
        printWidth: 120,
      },
    },
  ],
};
