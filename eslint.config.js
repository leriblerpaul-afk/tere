// https://docs.expo.dev/guides/using-eslint/
const { defineConfig } = require('eslint/config');
const expoConfig = require('eslint-config-expo/flat');

module.exports = defineConfig([
  expoConfig,
  { ignores: ['dist/*', 'public/*', 'android/*', 'ios/*', 'scripts/*', 'docs/*', 'plugins/*', 'jest.global-setup.js'] },
  { files: ['e2e/*.mjs'], languageOptions: { globals: { Buffer: 'readonly', process: 'readonly' } } },
  // Textes en français : les apostrophes dans le JSX sont voulues.
  { rules: { 'react/no-unescaped-entities': 'off' } },
]);
