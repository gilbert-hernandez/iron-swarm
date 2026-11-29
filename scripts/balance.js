// Balance runs (IS-38): `npm run balance [-- <runs>]` plays that many runs (default 3) with the
// autopilot, one after another, and prints each run's summary plus the median / min / max stage and
// time. Each run's summary is saved to balance/<stamp>-<n>.json (git-ignored).
//
// Needs a running dev build (the game hook): `npm run dev` in another terminal.
// Settings: URL (default http://localhost:5180), MAX_MINUTES per run (default 6), WAVE (start at
// that wave, dev only, e.g. WAVE=6 for the Hive Queen).
// Don't edit src/ while it runs: Vite reloads the page and the run in progress is lost.
import { chromium } from '@playwright/test';
import { mkdirSync, writeFileSync } from 'node:fs';
import { AUDIO_ARGS, GL_ARGS } from '../e2e/launch.js';
import { ignoreWindowBlur, waitForScene } from '../e2e/support.js';
import { installAutopilot, readSummary, requireDevServer } from './bot.js';

const runs = Number(process.argv[2] ?? 3);
const url = process.env.URL ?? 'http://localhost:5180';
const maxMinutes = Number(process.env.MAX_MINUTES ?? 6);
const wave = process.env.WAVE ? `?wave=${process.env.WAVE}` : '';
const stamp = new Date().toISOString().replace(/[:.]/g, '-');

await requireDevServer(url);
mkdirSync('balance', { recursive: true });
const browser = await chromium.launch({
  args: [...GL_ARGS, ...AUDIO_ARGS],
});
console.log(`Balance: ${runs} run(s) against ${url}${wave}, cap ${maxMinutes} min`);

const results = [];
for (let n = 1; n <= runs; n++) {
  // A fresh page per run, so nothing carries over.
  const page = await browser.newPage({ viewport: { width: 540, height: 960 } });
  await ignoreWindowBlur(page);
  page.on('pageerror', (e) => console.error(`  page error: ${e.message}`));
  await page.goto(url + wave);
  await waitForScene(page, 'Title', { timeout: 60_000 });
  await page.keyboard.press('Enter');
  await waitForScene(page, 'Game');
  await installAutopilot(page);

  console.log(`Run ${n}/${runs}`);
  await page
    .waitForFunction(() => /** @type {any} */ (window).__GAME__.scene.isActive('GameOver'), null, {
      timeout: maxMinutes * 60_000,
      polling: 1000,
    })
    .catch(() => {}); // hit the cap: report where it got to
  const summary = await readSummary(page);
  await page.close();
  writeFileSync(`balance/${stamp}-${n}.json`, JSON.stringify(summary, null, 2));
  results.push(summary);
  console.log(
    `  ${fmt(summary.time)}  stage ${summary.stage} (loop ${summary.loop})  score ${summary.score}` +
      `${summary.over ? '' : '  (capped)'}`,
  );
  console.log(`  deaths by cause ${JSON.stringify(count(summary.causes))}`);
  console.log(`  stages ${JSON.stringify(summary.stages)}  boss fights ${JSON.stringify(summary.bossFights)}`);
}
await browser.close();

const times = results.map((r) => r.time);
const stages = results.map((r) => r.stage);
console.log('');
console.log('         median   min    max');
console.log(`time     ${fmt(median(times)).padEnd(8)} ${fmt(Math.min(...times)).padEnd(6)} ${fmt(Math.max(...times))}`);
console.log(
  `stage    ${String(median(stages)).padEnd(8)} ${String(Math.min(...stages)).padEnd(6)} ${Math.max(...stages)}`,
);
console.log(`Saved ${runs} run(s) to balance/${stamp}-*.json`);

/** @param {number} s seconds */
function fmt(s) {
  return `${Math.floor(s / 60)}:${String(Math.round(s % 60)).padStart(2, '0')}`;
}

/** @param {number[]} xs */
function median(xs) {
  const s = [...xs].sort((a, b) => a - b);
  const m = Math.floor(s.length / 2);
  return s.length % 2 ? s[m] : (s[m - 1] + s[m]) / 2;
}

/** @param {string[]} xs */
function count(xs) {
  /** @type {Record<string, number>} */
  const out = {};
  for (const x of xs) out[x] = (out[x] ?? 0) + 1;
  return out;
}
