import js from '@eslint/js';
import globals from 'globals';
import prettier from 'eslint-config-prettier';

const INPUT_RULE = {
  selector:
    'MemberExpression[property.name=/^(keyboard|gamepad|mouse|activePointer|mousePointer|pointer[1-9]|addPointer|on|once)$/]:matches([object.property.name="input"], [object.name="input"])',
  message: 'Read input through Controls (src/systems/Controls.js), not the scene input plugin.',
};

const RANDOM_MESSAGE = 'Draw random numbers through src/util/rng.js (injectable, seedable), not directly.';
const RANDOM_RULES = [
  { selector: 'CallExpression[callee.object.name="Math"][callee.property.name="random"]', message: RANDOM_MESSAGE },
  {
    selector:
      'MemberExpression[object.property.name="Math"][property.name=/^(Between|FloatBetween|RND|RandomXY|RandomXYZ)$/]',
    message: RANDOM_MESSAGE,
  },
  {
    selector: 'MemberExpression[object.property.name="Array"][property.name=/^(Shuffle|GetRandom)$/]',
    message: RANDOM_MESSAGE,
  },
];

export default [
  {
    // public/ is exported art and data.
    ignores: [
      'dist/',
      'coverage/',
      'test-results/',
      'playwright-report/',
      'videos/',
      'release/',
      'openspec/',
      'public/',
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
  // All randomness goes through src/util/rng.js (IS-45), so it can be injected and seeded.
  // ESLint keeps one no-restricted-syntax list per file, so each block below repeats the rules that apply to it.
  {
    files: ['src/**/*.js'],
    ignores: ['src/systems/Controls.js', 'src/util/rng.js', 'src/util/arcadeScores.js'],
    rules: { 'no-restricted-syntax': ['error', INPUT_RULE, ...RANDOM_RULES] },
  },
  {
    files: ['src/systems/Controls.js'],
    rules: { 'no-restricted-syntax': ['error', ...RANDOM_RULES] },
  },
  {
    files: ['src/util/rng.js'],
    rules: { 'no-restricted-syntax': ['error', INPUT_RULE] },
  },
  // The Arcade Scores v1 client (IS-46) is a verbatim copy from the Arcade repo and is never edited.
  // Its Math.random() is only an id fallback where crypto.randomUUID is missing, not gameplay randomness.
  {
    files: ['src/util/arcadeScores.js'],
    rules: { 'no-restricted-syntax': ['error', INPUT_RULE] },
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
