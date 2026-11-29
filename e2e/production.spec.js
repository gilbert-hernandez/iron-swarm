// Runs against the production build (project "production", port 5182). There's no game hook there by
// design, so these tests only use what the browser exposes anyway: which audio files play
// (installPageTaps), page frames, and screenshots. See design.md §4.
import { readFileSync } from 'node:fs';
import { expect, test } from '@playwright/test';
import {
  clearPlayedSounds,
  expectNoProblems,
  ignoreWindowBlur,
  installPageTaps,
  measureVersionLabel,
  playedSounds,
  waitPageFrames,
} from './support.js';

const { version } = JSON.parse(readFileSync(new URL('../package.json', import.meta.url), 'utf8'));
const GLYPH = 24; // font-score cell width in game px

/** Open the production build and wait for Title, which starts the title music. */
async function openProduction(page, path = '/') {
  /** @type {string[]} */
  const problems = [];
  page.on('pageerror', (e) => problems.push(`pageerror: ${e.message}`));
  page.on('console', (m) => m.type() === 'error' && problems.push(`console: ${m.text()}`));
  await ignoreWindowBlur(page);
  await installPageTaps(page);
  await page.goto(path);
  await expect.poll(() => playedSounds(page), { message: 'Title is up (title music)' }).toContain('music/title');
  return problems;
}

/** Press Enter on Title and wait until wave 1 has started (its jingle and music play). */
async function startWave(page) {
  await page.keyboard.press('Enter');
  await expect
    .poll(() => playedSounds(page), { message: 'a wave starts' })
    .toEqual(expect.arrayContaining(['music/waves', 'sfx/wave-start']));
}

test('no game hook, and a plain version label', async ({ page }) => {
  test.slow(); // screenshots are slow under software WebGL
  const problems = await openProduction(page);
  expect(await page.evaluate(() => '__GAME__' in window), 'window.__GAME__ is not defined').toBe(false);

  // `v<version>` in the bitmap font, with no -DEV and no commit (the dev label is about 3x as long).
  const measured = await measureVersionLabel(page);
  const expected = (1 + version.length) * GLYPH;
  expect(Math.abs(measured - expected), `label is ${measured} px wide, v${version} is ${expected}`).toBeLessThanOrEqual(
    GLYPH,
  );
  expectNoProblems(problems);
});

test('?wave=6 is ignored: the game starts at wave 1, not the Hive Queen', async ({ page }) => {
  const problems = await openProduction(page, '/?wave=6');
  await startWave(page);
  // In a dev build the boss music and alarm start a few frames after Enter (600 ms of game time).
  await waitPageFrames(page, 150);
  const played = await playedSounds(page);
  expect(played, 'no boss music').not.toContain('music/boss');
  expect(played, 'no boss alarm').not.toContain('sfx/boss-warning');
  expectNoProblems(problems);
});

test('K does not kill the ship', async ({ page }) => {
  const problems = await openProduction(page);
  await startWave(page);
  // Early in wave 1 nothing can hit the ship yet: dives start only once the whole wave has docked.
  // In a dev build K destroys the ship on the next frame, so a short window is enough, and it keeps
  // the check well clear of the first dive even at software-WebGL frame rates.
  await clearPlayedSounds(page);
  await page.keyboard.press('k');
  await waitPageFrames(page, 20);
  const played = await playedSounds(page);
  expect(played, 'no dive started during the check (it would make the result meaningless)').not.toContain('sfx/dive');
  expect(played, 'no player explosion').not.toContain('sfx/explode-m');

  // Key input does work: Space fires.
  await page.keyboard.down(' ');
  await expect.poll(() => playedSounds(page), { message: 'Space fires' }).toContain('sfx/shoot');
  await page.keyboard.up(' ');
  expectNoProblems(problems);
});
