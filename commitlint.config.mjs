export default {
  extends: ['@commitlint/config-conventional'],
  rules: {
    'scope-enum': [1, 'always', ['domain', 'scan', 'ui', 'backend', 'e2e', 'infra', 'docs', 'ci', 'deps']],
    'subject-case': [0],
  },
};
