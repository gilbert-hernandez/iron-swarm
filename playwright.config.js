import { defineConfig, devices } from '@playwright/test';

// Browser tests (IS-38). Each run starts its own servers on strict ports and never reuses a running
// one, so it can't test another game or a stale build by mistake (our dev server is 5180; Gun Hands
// 5173, Splat Attack 5174-5176, Saddle Shot 5177-5179). Every test records test-results/<test>/video.webm.
const DEV = 'http://localhost:5181';
const PROD = 'http://localhost:5182';
// Portrait, like the game (720x1280 shown at x0.75).
const viewport = { width: 540, height: 960 };
const chrome = { ...devices['Desktop Chrome'], viewport, deviceScaleFactor: 1 };

export default defineConfig({
  testDir: './e2e',
  outputDir: './test-results',
  // A full wave or boss fight at real speed takes tens of seconds under software WebGL.
  timeout: 90_000,
  expect: { timeout: 15_000 },
  // Tests in one file run in parallel too: each opens its own page and sets up its own state.
  fullyParallel: true,
  // Software WebGL is CPU-bound: one game runs at about 8-15 fps here, and more than 2 at once
  // drop to 2 fps, where game time falls behind and waves miss their timeouts.
  workers: 2,
  // On CI: a stray test.only fails the run, and one retry absorbs a software-WebGL hiccup.
  forbidOnly: !!process.env.CI,
  retries: process.env.CI ? 1 : 0,
  reporter: [['list'], ['html', { open: 'never', outputFolder: 'playwright-report' }]],
  use: {
    viewport,
    video: { mode: 'on', size: viewport },
    screenshot: 'only-on-failure',
    trace: 'retain-on-failure',
    launchOptions: {
      args: [
        // WebGL in headless Chromium without a GPU.
        '--use-angle=swiftshader',
        '--enable-unsafe-swiftshader',
        // Title music starts without a click, and nothing is heard while tests run.
        '--autoplay-policy=no-user-gesture-required',
        '--mute-audio',
      ],
    },
  },
  projects: [
    { name: 'dev', testIgnore: /production\.spec/, use: { ...chrome, baseURL: DEV } },
    { name: 'production', testMatch: /production\.spec/, use: { ...chrome, baseURL: PROD } },
  ],
  webServer: [
    { command: 'npx vite --port 5181 --strictPort', url: DEV, reuseExistingServer: false },
    {
      command: 'npm run build && npx vite preview --port 5182 --strictPort',
      url: PROD,
      reuseExistingServer: false,
      timeout: 120_000,
    },
  ],
});
