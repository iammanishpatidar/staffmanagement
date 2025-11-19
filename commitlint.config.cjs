// commitlint.config.cjs
module.exports = {
    extends: ['@commitlint/config-conventional'],
  
    // Skip merges, etc.
    defaultIgnores: true,
    ignores: [(msg) => msg.startsWith('Merge ') || msg.startsWith('WIP')],
  
    rules: {
      // Conventional types
      'type-enum': [
        2,
        'always',
        [
          'feat',
          'fix',
          'refactor',
          'perf',
          'docs',
          'test',
          'build',
          'ci',
          'chore',
          'style',
          'revert'
        ]
      ],
  
      // 🔒 Require a scope and restrict it to your workspaces
      'scope-empty': [2, 'never'],
      'scope-enum': [
        2,
        'always',
        [
          'web',            // apps/web
          'api',            // apps/api
          'db',             // packages/db
          'shared',         // packages/shared
          'eslint-config',  // packages/eslint-config
          'tsconfig',       // packages/tsconfig
          'repo',           // repo-wide changes
          'deps'            // dependency-only changes
        ]
      ],
  
      // Subject hygiene
      'subject-empty': [2, 'never'],
      'subject-full-stop': [2, 'never'],     // no trailing period
      'subject-case': [2, 'never', ['start-case', 'pascal-case', 'upper-case']], // allow sentence/kebab/lower
      'header-max-length': [2, 'always', 100],
  
      // Spacing before body/footer if present
      'body-leading-blank': [2, 'always'],
      'footer-leading-blank': [2, 'always']
    }
  };
  