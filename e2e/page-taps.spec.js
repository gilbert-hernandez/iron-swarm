// Checks the page-level taps that production.spec.js relies on, against the dev build where the
// game can be read directly.
import { expect, test } from '@playwright/test';
import { expectNoProblems, measureVersionLabel, openGame, playedSounds, startGame, waitFor } from './support.js';

const GLYPH = 24; // font-score cell width in game px (FONT.cellW)

test('the sound tap records the files that play', async ({ page }) => {
  const problems = await openGame(page);
  await expect.poll(() => playedSounds(page)).toContain('music/title');
  await startGame(page);
  await waitFor(page, (g) => g.waves.running);
  await expect.poll(() => playedSounds(page)).toEqual(expect.arrayContaining(['music/waves', 'sfx/wave-start']));
  expectNoProblems(problems);
});

test('the version label measure matches the label the game drew', async ({ page }) => {
  test.slow(); // screenshots are slow under software WebGL
  const problems = await openGame(page);
  const label = await page.evaluate(() => {
    const t = /** @type {any} */ (window).__GAME__.scene
      .getScene('Title')
      .children.list.find((o) => o.type === 'BitmapText' && /^V\d/.test(o.text));
    return { text: t.text, width: t.width };
  });
  expect(label.text, 'dev label carries -DEV').toMatch(/-DEV/);
  const measured = await measureVersionLabel(page);
  expect(Math.abs(measured - label.width), `measured ${measured} vs drawn ${label.width}`).toBeLessThanOrEqual(GLYPH);
  expectNoProblems(problems);
});
