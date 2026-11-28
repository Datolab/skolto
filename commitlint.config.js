// Commit titles feed CHANGELOG.md, which drops untyped titles.
// The 72-character limit matches the repository's commit title rule.
export default {
  extends: ['@commitlint/config-conventional'],
  rules: {
    'header-max-length': [2, 'always', 72],
  },
};
