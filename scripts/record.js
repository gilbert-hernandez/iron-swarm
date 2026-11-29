// Record a gameplay video (IS-38): `npm run record [-- out.webm]`. Needs `npm run dev` running.
// Writes videos/<timestamp>.webm, plus an .mp4 if ffmpeg is installed.
//
// The route: Title for a few seconds of the attract loop, then Enter, then the autopilot (scripts/bot.js)
// plays with god mode on through the waves and the Hive Queen. It stops when she's destroyed or after
// MAX_MINUTES (default 4); then god mode goes off, the remaining ships are lost, and the video ends on
// Game Over. Settings: URL (default http://localhost:5180), MAX_MINUTES, WAVE (start at that wave).
import { execFileSync } from 'node:child_process';
import { mkdirSync } from 'node:fs';
import { dirname } from 'node:path';
import { chromium } from '@playwright/test';
import { ignoreWindowBlur, loseAllShips, waitForScene, waitFrames } from '../e2e/support.js';
import { installAutopilot, readSummary, requireDevServer } from './bot.js';

const url = process.env.URL ?? 'http://localhost:5180';
const maxMinutes = Number(process.env.MAX_MINUTES ?? 4);
const wave = process.env.WAVE ? `?wave=${process.env.WAVE}` : '';
const stamp = new Date().toISOString().replace(/[:.]/g, '-');
const out = process.argv.slice(2).find((a) => !a.startsWith('--')) ?? `videos/${stamp}.webm`;
const size = { width: 540, height: 960 };

await requireDevServer(url);
mkdirSync(dirname(out), { recursive: true });
const browser = await chromium.launch({
  args: [
    '--use-angle=swiftshader',
    '--enable-unsafe-swiftshader',
    '--autoplay-policy=no-user-gesture-required',
    '--mute-audio',
  ],
});
const context = await browser.newContext({
  viewport: size,
  recordVideo: { dir: 'videos/.tmp', size },
});
const page = await context.newPage();
await ignoreWindowBlur(page);
page.on('pageerror', (e) => console.error(`page error: ${e.message}`));

console.log(`Recording ${url}${wave}, cap ${maxMinutes} min`);
await page.goto(url + wave);
await waitForScene(page, 'Title', { timeout: 60_000 });
await waitFrames(page, 60); // a little of the attract loop
await page.keyboard.press('Enter');
await waitForScene(page, 'Game');
await installAutopilot(page, { god: true });
await page.evaluate(() => {
  const w = /** @type {any} */ (window);
  w.__GAME__.scene.getScene('Game').events.once('boss-defeated', () => (w.__queenDown = true));
});

await page
  .waitForFunction(() => /** @type {any} */ (window).__queenDown, null, {
    timeout: maxMinutes * 60_000,
    polling: 1000,
  })
  .then(
    () => console.log('The Hive Queen is down.'),
    () => console.log(`Stopped at the ${maxMinutes} min cap.`),
  );
// Let the defeat play out a moment, then end the run on Game Over.
await waitFrames(page, 30);
await page.evaluate(() => {
  const w = /** @type {any} */ (window);
  w.__god = false;
  w.__autopilotOff = true;
});
await loseAllShips(page);
await waitFrames(page, 30);
const summary = await readSummary(page);
console.log(`Stage ${summary.stage} (loop ${summary.loop}), score ${summary.score}`);

const video = page.video();
await page.close();
await video?.saveAs(out);
await video?.delete();
await context.close();
await browser.close();
console.log(`Saved ${out}`);

try {
  const mp4 = out.replace(/\.webm$/, '.mp4');
  execFileSync('ffmpeg', ['-y', '-loglevel', 'error', '-i', out, '-c:v', 'libx264', '-pix_fmt', 'yuv420p', mp4]);
  console.log(`Saved ${mp4}`);
} catch {
  console.log('ffmpeg not found (or failed): only the .webm was saved.');
}
