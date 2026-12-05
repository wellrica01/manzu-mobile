// https://docs.expo.dev/guides/using-eslint/
const { defineConfig } = require('eslint/config');
const expoConfig = require('eslint-config-expo/flat');

// Endpoints the mobile app must never call (see PLAN.md §4). esquery regexes
// can't contain '/', so '.' stands in for it.
//
// Note: the P-09 /sales/:id/* sub-routes (void, refund, lookup, export) ARE
// real backend routes — the "no bare GET /sales/:saleId" rule lives in
// src/api/config.ts FORBIDDEN_PATHS (a runtime guard), not here. ESLint is
// for paths the app has no business calling at all.
const message = 'Forbidden endpoint for the mobile app (see PLAN.md §4).';
const FORBIDDEN = ['pharmacy.change-password', 'auth.verify'];
const forbiddenSelectors = FORBIDDEN.flatMap((re) => [
  { selector: `Literal[value=/${re}/]`, message },
  { selector: `TemplateElement[value.raw=/${re}/]`, message },
]);

module.exports = defineConfig([
  expoConfig,
  {
    ignores: ['dist/*', '.expo/*', 'node_modules/*'],
  },
  {
    files: ['src/**/*.{ts,tsx}'],
    rules: {
      'no-restricted-syntax': ['error', ...forbiddenSelectors],
    },
  },
]);