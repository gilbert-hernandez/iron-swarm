import js from '@eslint/js';
import globals from 'globals';
import prettier from 'eslint-config-prettier';

export default [
  {
    // public/ is exported art and data; tools/ is the Windows-only test scripts IS-38 replaces.
    ignores: [
      'dist/',
      'coverage/',
      'test-results/',
      'playwright-report/',
      'videos/',
      'release/',
      'openspec/',
      'public/',
      'tools/',
    ],
  },
  js.configs.recommended,
  {
    rules: {
      // Allow intentionally unused args/vars like Phaser's update(_time, delta).
      'no-unused-vars': [
        'error',
        { argsIgnorePattern: '^_', varsIgnorePattern: '^_', caughtErrorsIgnorePattern: '^_' },
      ],
    },
  },
  // Game code runs in the browser.
  { files: ['src/**/*.js'], languageOptions: { globals: globals.browser } },
  // All input goes through Controls (CLAUDE.md, Input): no other file reads keys, pointers or pads from
  // a scene's input plugin. Listeners on a game object made interactive (a button's pointerdown) are fine.
  {
    files: ['src/**/*.js'],
    ignores: ['src/systems/Controls.js'],
    rules: {
      'no-restricted-syntax': [
        'error',
        {
          selector:
            'MemberExpression[property.name=/^(keyboard|gamepad|mouse|activePointer|mousePointer|pointer[1-9]|addPointer|on|once)$/]:matches([object.property.name="input"], [object.name="input"])',
          message: 'Read input through Controls (src/systems/Controls.js), not the scene input plugin.',
        },
      ],
    },
  },
  // Unit tests run in Node (Vitest).
  { files: ['tests/**/*.js'], languageOptions: { globals: globals.node } },
  // Playwright specs run in Node but pass callbacks into the page.
  { files: ['e2e/**/*.js'], languageOptions: { globals: { ...globals.node, ...globals.browser } } },
  // Scripts and root config files run in Node.
  { files: ['scripts/**/*.js', '*.config.js'], languageOptions: { globals: { ...globals.node, ...globals.browser } } },
  // Build-time constants injected by vite.config.js `define` (declared in src/types/globals.d.ts).
  {
    files: ['src/**/*.js', 'tests/**/*.js'],
    languageOptions: { globals: { __APP_VERSION__: 'readonly', __APP_COMMIT__: 'readonly' } },
  },
  prettier,
];
