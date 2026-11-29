import { expect, test } from '@playwright/test';
import { clearWave, expectNoProblems, godMode, inGame, openGame, startGame, waitForWaveStart } from './support.js';

test('boots to Title, starts a game and clears wave 1', async ({ page }) => {
  const problems = await openGame(page);
  await startGame(page);
  await godMode(page);
  await waitForWaveStart(page, 1);
  await clearWave(page);
  await waitForWaveStart(page, 2);
  expect(await inGame(page, (g) => g.registry.get('stage'))).toBe(2);
  expectNoProblems(problems);
});
